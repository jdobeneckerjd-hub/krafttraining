// Kalenderrechnung. Ein Datum ist immer ein Text 'JJJJ-MM-TT'.
const zuTag = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5);
const zuIso = (tag) => new Date(tag * 864e5).toISOString().slice(0, 10);
const z2 = (n) => String(n).padStart(2, '0');

export const gueltig = (d) =>
  typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && zuIso(zuTag(d)) === d;
export const plusTage = (iso, n) => zuIso(zuTag(iso) + n);
export const tageZwischen = (a, b) => zuTag(b) - zuTag(a);
/** Datum aus Zahlen, null wenn es den Tag nicht gibt. */
export function ausTeilen(jahr, monat, tag) { const d = `${jahr}-${z2(monat)}-${z2(tag)}`; return gueltig(d) ? d : null; }

/** Heutiger Tag. Nur beim lokalen Testen lässt er sich mit ?heute=JJJJ-MM-TT vorgeben. */
export function heuteIso(d = new Date()) {
  if (globalThis.location && ['localhost', '127.0.0.1'].includes(location.hostname)) {
    const t = new URLSearchParams(location.search).get('heute');
    if (gueltig(t)) return t;
  }
  return `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`;
}
export const zeige = (iso, opt = { day: '2-digit', month: '2-digit', year: 'numeric' }) =>
  new Intl.DateTimeFormat('de-DE', { ...opt, timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));
export const spanne = (von, bis) =>
  `${zeige(von, von.slice(0, 4) === bis.slice(0, 4) ? { day: '2-digit', month: '2-digit' } : undefined)}–${zeige(bis)}`;
