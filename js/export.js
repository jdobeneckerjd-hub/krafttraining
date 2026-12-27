// CSV für Excel und Numbers: eine Zeile je Satz, deutsch (Semikolon, Dezimalkomma).
import { finde } from './uebungen.js';
import { posOrdnung, protokoll } from './logik.js';
import { werteAm } from './schmerz.js';

const zahl = (x) => (x === null || x === undefined ? '' : String(x).replace('.', ','));
/** Texte, die eine Tabelle als Formel lesen würde, bekommen ein Hochkomma davor. */
const text = (x) => { const t = String(x ?? '').replace(/\s+/g, ' ').trim(), s = /^[=+\-@]/.test(t) ? `'${t}` : t; return /[";]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
const SEITE = { b: '', l: 'links', r: 'rechts' }, STATUS = { offen: 'offen', erledigt: 'erledigt', ausgelassen: 'ausgelassen' };

/** Bestätigte Sätze, ausgelassene Übungen und Kommentare. Noch nicht Übernommenes fehlt. */
export function csv(sp) {
  const regionen = [...sp.alle('region')].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const zeilen = [['Datum', 'Block', 'Einheit', 'Position', 'Übung', 'Geplant war', 'Status', 'Satz', 'Seite', 'Last (kg)', 'Wiederholungen', 'Sekunden', 'RPE', 'Ziel Sätze', 'Ziel von', 'Ziel bis', 'Kommentar Übung', 'Kommentar Einheit', ...regionen.map((r) => `Schmerz am Folgetag: ${r.name}`)].map(text)];
  for (const t of [...sp.alle('training')].sort((a, b) => a.datum.localeCompare(b.datum) || a.beginn - b.beginn)) {
    const schmerz = new Map(werteAm(sp, t.datum).map((w) => [w.region, w.wert])), block = sp.hole(sp.hole(t.einheit)?.block)?.name ?? '';
    for (const z of [...t.zeilen].sort(posOrdnung)) {
      const p = protokoll(sp, t, z), u = p.uebung ? finde(sp, p.uebung) : null, plan = p.getauscht ? finde(sp, p.getauscht) : null;
      if (p.status === 'offen' && !p.kommentar.trim()) continue;
      const nummer = {};
      for (const s of p.saetze.length ? p.saetze : [null]) {
        if (s) nummer[s.seite] = (nummer[s.seite] ?? 0) + 1;
        zeilen.push([t.datum.split('-').reverse().join('.'), text(block), text(t.name), z.pos, text(z.uebung ? u?.name ?? 'Unbekannte Übung' : z.text), text(plan?.name), STATUS[p.status], s ? nummer[s.seite] : '', s ? SEITE[s.seite] : '', zahl(s?.last),
          s && u?.mess !== 'zeit' ? s.wert : '', s && u?.mess === 'zeit' ? s.wert : '', zahl(p.rpe), zahl(z.saetze), zahl(z.min), zahl(z.max), text(p.kommentar), text(t.kommentar), ...regionen.map((r) => zahl(schmerz.get(r.id)))]);
      }
    }
  }
  return `\uFEFF${zeilen.map((z) => z.join(';')).join('\r\n')}\r\n`;
}
