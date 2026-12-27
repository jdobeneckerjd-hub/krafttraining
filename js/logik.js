// Erfassen eines Trainings: Werte vom letzten Mal, Prüfen, Anzeigen.
import { lies, zahl } from './helfer.js';
import { zeige } from './datum.js';
import { finde } from './uebungen.js';
import { protokollId } from './modell.js';

export const SEITEN = { b: '', l: 'Links', r: 'Rechts' };
export const seitenVon = (u) => (u.einseitig ? ['l', 'r'] : ['b']);
const LEER = { status: 'offen', getauscht: null, felder: null, saetze: [], rpe: null, kommentar: '' };

export const protokoll = (sp, training, zeile) =>
  sp.hole(protokollId(training.id, zeile.id)) ?? { ...LEER, training: training.id, zeile: zeile.id, uebung: zeile.uebung };

/** Reihenfolge im Plan: Warm-up zuerst, dann A1, A2, B1 … */
export const posOrdnung = (a, b) => {
  const k = (p) => [p[0] === 'W' ? '' : p[0], +p.slice(1) || 0];
  const [x, y] = [k(a.pos), k(b.pos)];
  return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1];
};
/** Gleicher Buchstabe = Supersatz. */
export function gruppen(zeilen) {
  const g = new Map();
  for (const z of [...zeilen].sort(posOrdnung)) { const k = z.pos[0]; g.has(k) ? g.get(k).push(z) : g.set(k, [z]); }
  return [...g].map(([buchstabe, l]) => ({ buchstabe, zeilen: l }));
}

/** Letzte bestätigte Ausführung einer Übung vor diesem Training, auch aus anderen Blöcken. */
export function letztesMal(sp, uebungId, training) {
  let best = null;
  for (const p of sp.alle('protokoll')) {
    if (p.status !== 'erledigt' || !p.uebung || p.training === training.id || finde(sp, p.uebung)?.id !== uebungId) continue;
    const t = sp.hole(p.training);
    if (!t || t.datum > training.datum || (t.datum === training.datum && t.beginn > training.beginn)) continue;
    if (!best || t.datum > best.t.datum || (t.datum === best.t.datum && t.beginn > best.t.beginn)) best = { p, t };
  }
  return best;
}

/** Eingabefelder aus gespeicherten Sätzen vorausfüllen. */
export function fuelle(saetze, anzahl, u) {
  const f = { n: anzahl, je: false, last: {}, wert: {} };
  for (const s of seitenVon(u)) {
    let l = saetze.filter((x) => x.seite === s);
    if (!l.length) l = saetze.filter((x) => x.seite === (s === 'b' ? 'l' : 'b'));
    const lasten = Array.from({ length: anzahl }, (_, i) => (l[i] ?? l.at(-1))?.last ?? null);
    if (new Set(lasten).size > 1) f.je = true;
    f.last[s] = lasten.map((x) => (x === null ? '' : zahl(x)));
    f.wert[s] = Array.from({ length: anzahl }, (_, i) => (l[i] ? String(l[i].wert) : ''));
  }
  return f;
}
/** Was in den Feldern steht: eigene Eingabe, sonst der bestätigte Stand, sonst die Werte vom letzten Mal. */
export function felderFuer(p, zeile, letzte, u) {
  if (p.felder) return { felder: p.felder, art: 'eingabe' };
  if (p.status === 'erledigt') return { felder: fuelle(p.saetze, Math.max(1, ...seitenVon(u).map((s) => p.saetze.filter((x) => x.seite === s).length)), u), art: 'gespeichert' };
  return { felder: fuelle(letzte?.p.saetze ?? [], zeile.saetze, u), art: letzte ? 'letztes' : 'leer' };
}

/** Prüft die Felder. Gibt { saetze, frage? } oder { fehler } zurück. */
export function werteAus(f, u) {
  const saetze = [], ohne = [], fragen = [], was = u.mess === 'zeit' ? 'Sekunden' : 'Wiederholungen';
  for (const s of seitenVon(u)) {
    const wo = SEITEN[s] ? `${SEITEN[s]}: ` : '';
    const w = Array.from({ length: f.n }, (_, i) => lies(f.wert[s]?.[i]));
    while (w.length && w.at(-1) === null) w.pop();
    if (!w.length) { ohne.push(s); continue; }
    if (w.length < f.n) fragen.push(`${wo}Nur ${w.length} von ${f.n} Sätzen ausgefüllt.`);
    for (let i = 0; i < w.length; i++) {
      if (w[i] === null) return { fehler: `${wo}Satz ${i + 1} fehlt. Trag 0 ein, wenn du ihn nicht geschafft hast.` };
      if (!Number.isInteger(w[i]) || w[i] > (u.mess === 'zeit' ? 3600 : 500)) return { fehler: `${wo}Satz ${i + 1}: Bitte eine ganze Zahl bei ${was}.` };
      const last = lies(f.last[s]?.[f.je ? i : 0]);
      if (Number.isNaN(last) || last > 2000) return { fehler: `${wo}Die Last ist keine gültige Zahl.` };
      if (last === null && u.mess === 'last') return { fehler: `${wo}Die Last fehlt. Trag 0 ein, wenn du ohne Gewicht trainiert hast.` };
      saetze.push({ seite: s, last, wert: w[i] });
    }
  }
  if (!saetze.length) return { fehler: `Trag zuerst deine ${was} ein.` };
  if (ohne.length) fragen.push(`${SEITEN[ohne[0]]} ist leer.`);
  return fragen.length ? { saetze, frage: `${fragen.join("\n")}\n\nSo übernehmen?` } : { saetze };
}

/** „80 kg: 5/5/4“, bei einseitigen Übungen mit L und R. */
export function alsText(saetze, mess) {
  return ['b', 'l', 'r'].map((s) => {
    const l = saetze.filter((x) => x.seite === s);
    if (!l.length) return '';
    const lasten = l.map((x) => x.last), gleich = new Set(lasten).size === 1;
    const last = gleich ? (lasten[0] === null ? '' : `${zahl(lasten[0])} kg: `) : `${lasten.map((x) => zahl(x ?? 0)).join('/')} kg: `;
    return `${s === 'b' ? '' : `${s.toUpperCase()} `}${last}${l.map((x) => x.wert).join('/')}${mess === 'zeit' ? ' s' : ''}`;
  }).filter(Boolean).join(' · ');
}
export const zielText = (z, mess) => `${z.saetze} × ${z.min === z.max ? z.min : `${z.min}–${z.max}`}${mess === 'zeit' ? ' s' : ''}`;
export const letztesText = (l, mess) => `${zeige(l.t.datum, { day: '2-digit', month: '2-digit' })}: ${alsText(l.p.saetze, mess)}${l.p.rpe === null ? '' : ` · RPE ${zahl(l.p.rpe)}`}`;
