// Kleine Helfer für die Oberfläche.
export const $ = (sel, el = document) => el.querySelector(sel);
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const zahl = (x, stellen = 2) => (x === null || x === undefined ? '–' : x.toLocaleString('de-DE', { maximumFractionDigits: stellen, useGrouping: false }));
/** Liest eine deutsch oder englisch geschriebene Zahl; leer → null, Unsinn → NaN. */
export function lies(t) {
  const s = String(t ?? '').trim().replace(',', '.');
  return s === '' ? null : /^\d+(\.\d+)?$/.test(s) ? +s : NaN;
}
/** Fehlerzeile und Knöpfe am Ende eines Dialogs. */
export const fuss = (text) => `<p class="fehler" role="alert" hidden></p><div class="reihe"><button type="button" class="rechts" data-dialog="zu">Abbrechen</button><button class="haupt">${text}</button></div>`;
export const wahl = (liste, aktiv) => liste.map(([wert, text]) => `<option value="${esc(wert)}"${wert === aktiv ? ' selected' : ''}>${esc(text)}</option>`).join('');
