// Doppelte Progression: erst Wiederholungen bis zum oberen Ende, dann mehr Last. Nur ein Vorschlag, nie eine Änderung.
import { lies, zahl } from './helfer.js';
import { fuelle, seitenVon, SEITEN } from './logik.js';
import { regionen, werteAm } from './schmerz.js';

/** RPE 9 = höchstens eine Wiederholung in Reserve. Schmerz 4 = Beginn des mittleren Bereichs, 1–3 gilt als leicht. */
export const STANDARD = { rpe: 9, schmerz: 4 };
/** Kleinste übliche Steigerung mit zwei 1,25-kg-Scheiben. */
export const SCHRITT = 2.5;
export const EINSTELLUNGEN = 'einstellungen';
export const grenzen = (sp) => ({ ...STANDARD, ...sp.hole(EINSTELLUNGEN) });

/** Schmerz nach einem Training, soweit er diese Übung betrifft: { hoch: [Texte], fehlt: '' oder Text }.
    Mit zugeordneten Regionen zählen nur diese, sonst jeder Wert. */
function schmerzNach(sp, u, datum, grenze) {
  const werte = werteAm(sp, datum), eigene = (u.regionen ?? []).filter((r) => sp.hole(r));
  const zaehlt = eigene.length ? werte.filter((w) => eigene.includes(w.region)) : werte;
  const aktive = regionen(sp).map((r) => r.id), noetig = eigene.filter((r) => aktive.includes(r));
  let fehlt = '';
  if (!zaehlt.length) fehlt = aktive.length ? 'Schmerz nicht erfasst' : '';
  else if (noetig.some((r) => !zaehlt.some((w) => w.region === r))) fehlt = 'Schmerz nicht vollständig erfasst';
  return { hoch: zaehlt.filter((w) => w.wert >= grenze).map((w) => `Schmerz ${w.name} ${w.wert}`), fehlt };
}

/** Haben alle geplanten Sätze, bei einseitigen Übungen auf beiden Seiten, das obere Ende erreicht? */
export function amOberenEnde(saetze, zeile, u) {
  const da = u.einseitig && !saetze.some((s) => s.seite === 'b') ? ['l', 'r'] : ['b', 'l', 'r'].filter((x) => saetze.some((s) => s.seite === x));
  return da.length > 0 && da.every((x) => { const l = saetze.filter((s) => s.seite === x); return l.length >= zeile.saetze && l.every((s) => s.wert >= zeile.max); });
}

/** null oder { art: 'mehr', schritt, zusatz } | { art: 'gleich', zusatz } | { art: 'hinweis', gruende } */
export function vorschlag(sp, u, zeile, letzte) {
  if (!letzte?.p.saetze.length) return null;
  const g = grenzen(sp), { rpe, saetze } = letzte.p, s = schmerzNach(sp, u, letzte.t.datum, g.schmerz);
  const gruende = [...(rpe !== null && rpe !== undefined && rpe >= g.rpe ? [`RPE ${zahl(rpe)}`] : []), ...s.hoch];
  if (gruende.length) return { art: 'hinweis', gruende };
  if (!amOberenEnde(saetze, zeile, u)) return { art: 'gleich' };
  const schritt = u.schritt ?? SCHRITT;
  return schritt > 0 ? { art: 'mehr', schritt, zusatz: [...(rpe === null || rpe === undefined ? ['RPE nicht erfasst'] : []), ...(s.fehlt ? [s.fehlt] : [])] } : null;
}

/** Lasten vom letzten Mal plus Schrittweite, als Felder: { je, last } */
export function gesteigert(letzte, anzahl, u, schritt) {
  const f = fuelle(letzte.p.saetze, anzahl, u);
  return { je: f.je, last: Object.fromEntries(seitenVon(u).map((s) => [s, f.last[s].map((x) => zahl(+((lies(x) ?? 0) + schritt).toFixed(3)))])) };
}
export const lastText = (g, u) => seitenVon(u).map((s) => `${SEITEN[s] ? `${SEITEN[s]} ` : ''}${g.je ? g.last[s].join('/') : g.last[s][0]} kg`).join(', ');
