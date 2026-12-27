// Datenmodell: welche Datensätze es gibt und was gültig ist.
// Jeder Datensatz: { id, typ, daten, geaendert (ms), geloescht }.
import { gueltig } from './datum.js';

/** Erhöhen, sobald es neue Typen oder Felder gibt: Dann holt jedes Gerät den ganzen Stand noch einmal vom Server. */
export const MODELL = 3;

/** Wie eine Übung erfasst wird. */
export const MESS = {
  last: 'Last × Wiederholungen',
  wdh: 'Wiederholungen (Zusatzlast möglich)',
  zeit: 'Haltezeit (Last möglich)',
};

const ID = /^[A-Za-z0-9|+._-]{1,120}$/;
const zahl = (x, min, max) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const ganz = (x, min, max) => Number.isInteger(x) && zahl(x, min, max);
const text = (x, n) => typeof x === 'string' && x.length <= n;
const name = (x) => text(x, 120) && x.trim() !== '';
const oder = (x, pruefung) => x === null || x === undefined || pruefung(x);
const ref = (x) => typeof x === 'string' && ID.test(x);
const objekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const liste = (x, n, p) => Array.isArray(x) && x.length <= n && x.every(p);
const bereich = (d) => gueltig(d.von) && gueltig(d.bis) && d.von <= d.bis;

/** Planzeile. Ohne `uebung` ist es ein Warm-up, das nur abgehakt wird. */
const zeile = (z) => objekt(z) && ref(z.id) && /^[A-Z]\d{0,2}$/.test(z.pos)
  && (z.uebung === null ? name(z.text) : ref(z.uebung) && ganz(z.saetze, 1, 20) && ganz(z.min, 1, 3600) && ganz(z.max, z.min, 3600));
const satz = (s) => objekt(s) && ['b', 'l', 'r'].includes(s.seite) && oder(s.last, (x) => zahl(x, 0, 2000)) && ganz(s.wert, 0, 3600);
const texte = (o) => objekt(o) && Object.entries(o).every(([k, l]) => ['b', 'l', 'r'].includes(k) && liste(l, 20, (x) => text(x, 12)));
const felder = (f) => objekt(f) && ganz(f.n, 1, 20) && typeof f.je === 'boolean' && texte(f.last) && texte(f.wert);

export const TYPEN = {
  // ziel: mit dieser Übung zusammengeführt. nichtGleich: Vorschläge, die der Nutzer abgelehnt hat.
  uebung: (d) => name(d.name) && Object.hasOwn(MESS, d.mess) && typeof d.einseitig === 'boolean' && oder(d.ziel, ref) && oder(d.nichtGleich, (x) => liste(x, 500, ref))
    // schritt: Steigerung in kg, 0 = keine Vorschläge. regionen: deren Schmerz diese Übung bremst.
    && oder(d.schritt, (x) => zahl(x, 0, 100)) && oder(d.regionen, (x) => liste(x, 100, ref)),
  block: (d) => name(d.name) && bereich(d),
  einheit: (d) => ref(d.block) && name(d.name) && bereich(d) && ganz(d.rang, 0, 100) && liste(d.zeilen, 60, zeile),
  // zeilen ist eine Kopie des Plans, damit spätere Planänderungen den Verlauf nicht verfälschen.
  training: (d) => ref(d.einheit) && name(d.name) && gueltig(d.datum) && zahl(d.beginn, 0, 1e14) && typeof d.fertig === 'boolean' && text(d.kommentar, 4000) && liste(d.zeilen, 60, zeile),
  // felder: eingetippt, aber noch nicht bestätigt. saetze: bestätigt.
  protokoll: (d) => ref(d.training) && ref(d.zeile) && oder(d.uebung, ref) && oder(d.getauscht, ref) && ['offen', 'erledigt', 'ausgelassen'].includes(d.status)
    && oder(d.felder, felder) && liste(d.saetze, 40, satz) && oder(d.rpe, (x) => zahl(x, 0, 10)) && text(d.kommentar, 4000),
  // archiv: wird nicht mehr abgefragt, alte Werte bleiben.
  region: (d) => name(d.name) && typeof d.archiv === 'boolean',
  einstellung: (d) => zahl(d.rpe, 1, 10) && ganz(d.schmerz, 1, 10),
  // datum ist der Trainingstag, der Wert stammt vom Morgen danach.
  schmerz: (d) => gueltig(d.datum) && ref(d.region) && ganz(d.wert, 0, 10),
};

/** Gibt den Datensatz bereinigt zurück oder null, wenn er nicht gültig ist. */
export function pruefe(r) {
  if (!objekt(r) || typeof r.id !== 'string' || !ID.test(r.id) || !Object.hasOwn(TYPEN, r.typ)) return null;
  const geaendert = zahl(r.geaendert, 0, 1e14) ? Math.round(r.geaendert) : 0;
  if (r.geloescht) return { id: r.id, typ: r.typ, daten: {}, geaendert, geloescht: true };
  if (!objekt(r.daten) || JSON.stringify(r.daten).length > 50000 || !TYPEN[r.typ](r.daten)) return null;
  return { id: r.id, typ: r.typ, daten: structuredClone(r.daten), geaendert, geloescht: false };
}

export const neueId = (vorsilbe) => `${vorsilbe}-${crypto.randomUUID()}`;
/** Feste Kennung: Zwei Geräte, die dieselbe Übung ausfüllen, treffen denselben Datensatz. */
export const protokollId = (training, zeile) => `p|${training}|${zeile}`;
export const schmerzId = (datum, region) => `s|${datum}|${region}`;
