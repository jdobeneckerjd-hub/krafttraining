// Zahlen für die Kurven je Übung. Nur bestätigte Sätze zählen.
import { finde } from './uebungen.js';

/** Bis zu dieser Wiederholungszahl gilt die Schätzung nach Epley als brauchbar. */
export const SICHER_BIS = 10;
/** Geschätztes 1RM nach Epley. Eine einzelne Wiederholung ist schon das 1RM. */
export const epley = (last, wdh) => (!last || wdh < 1 ? null : wdh === 1 ? last : last * (1 + wdh / 30));

/** Alle Übungen mit bestätigten Sätzen: Map Übung → Protokolle. Zusammengeführte zählen gemeinsam. */
function nachUebung(sp) {
  const m = new Map();
  for (const p of sp.alle('protokoll')) {
    if (p.status !== 'erledigt' || !p.uebung || !p.saetze.length || !sp.hole(p.training)) continue;
    const u = finde(sp, p.uebung);
    if (u) m.has(u.id) ? m.get(u.id).push(p) : m.set(u.id, [p]);
  }
  return m;
}
/** Ein Punkt je Training: [{ id, datum, name, saetze, rpe, kommentare, einheitKommentar }], ältestes zuerst. */
function zuPunkten(sp, protokolle) {
  const m = new Map();
  for (const p of protokolle) {
    const t = sp.hole(p.training);
    if (!m.has(p.training)) m.set(p.training, { id: p.training, datum: t.datum, beginn: t.beginn, name: t.name, saetze: [], rpe: null, kommentare: [], einheitKommentar: t.kommentar });
    const x = m.get(p.training);
    x.saetze.push(...p.saetze);
    if (p.rpe !== null && p.rpe !== undefined) x.rpe = Math.max(x.rpe ?? 0, p.rpe);
    if (p.kommentar.trim()) x.kommentare.push(p.kommentar.trim());
  }
  return [...m.values()].sort((a, b) => a.datum.localeCompare(b.datum) || a.beginn - b.beginn);
}
export const punkte = (sp, uebungId) => zuPunkten(sp, nachUebung(sp).get(uebungId) ?? []);

/** Übungen mit Daten nach Name; `letzte` ist die zuletzt trainierte. */
export function mitDaten(sp) {
  const l = [...nachUebung(sp)].map(([id, ps]) => ({ id, name: finde(sp, id).name, zuletzt: ps.map((p) => sp.hole(p.training)).reduce((a, t) => (`${t.datum}|${String(t.beginn).padStart(15, '0')}` > a ? `${t.datum}|${String(t.beginn).padStart(15, '0')}` : a), '') }));
  return { uebungen: l.sort((a, b) => a.name.localeCompare(b.name, 'de')), letzte: [...l].sort((a, b) => b.zuletzt.localeCompare(a.zuletzt))[0]?.id ?? null };
}

const summe = (l, f) => l.reduce((s, x) => s + f(x), 0);
const RECHNE = {
  rm(l) {
    let best = null;
    for (const s of l) { const wert = epley(s.last, s.wert); if (wert !== null && (!best || wert > best.wert)) best = { wert, unsicher: s.wert > SICHER_BIS, satz: s }; }
    return best;
  },
  volumen: (l) => ({ wert: summe(l, (s) => (s.last ?? 0) * s.wert) }),
  summe: (l) => ({ wert: summe(l, (s) => s.wert) }),
  last: (l) => ({ wert: Math.max(...l.map((s) => s.last ?? 0)) }),
};
/** Welche Diagramme eine Übung bekommt: [{ art, titel, einheit, reihen: [{ seite, werte: [{ wert, unsicher } | null] }] }] */
export function diagramme(pkt, mess) {
  const belastet = pkt.some((p) => p.saetze.some((s) => s.last > 0));
  const arten = mess === 'last' && belastet ? [['rm', 'Geschätztes 1RM', 'kg'], ['volumen', 'Volumen', 'kg']]
    : [mess === 'zeit' ? ['summe', 'Haltezeit, alle Sätze', 's'] : ['summe', 'Wiederholungen, alle Sätze', ''], ...(belastet ? [['last', mess === 'zeit' ? 'Last' : 'Zusatzlast', 'kg']] : [])];
  const seiten = ['b', 'l', 'r'].filter((s) => pkt.some((p) => p.saetze.some((x) => x.seite === s)));
  return arten.map(([art, titel, einheit]) => ({
    art, titel, einheit,
    reihen: seiten.map((seite) => ({ seite, werte: pkt.map((p) => { const l = p.saetze.filter((s) => s.seite === seite); return l.length ? RECHNE[art](l) : null; }) })),
  }));
}
