// Kleine Helfer für die Oberfläche.
export const $ = (sel, el = document) => el.querySelector(sel);
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const zahl = (x, stellen = 2) => (x === null || x === undefined ? '–' : x.toLocaleString('de-DE', { maximumFractionDigits: stellen, useGrouping: false }));
/** Liest eine deutsch oder englisch geschriebene Zahl; leer → null, Unsinn → NaN. */
export function lies(t) {
  const s = String(t ?? '').trim().replace(',', '.');
  return s === '' ? null : /^\d+(\.\d+)?$/.test(s) ? +s : NaN;
}
/** Datei speichern. Am Handy über „Teilen“, weil Downloads in Apps auf dem Home-Bildschirm unzuverlässig sind. Gibt false zurück, wenn abgebrochen. */
export async function gibDatei(name, inhalt, typ) {
  const datei = new File([inhalt], name, { type: typ });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(datei); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
/** Fehlerzeile und Knöpfe am Ende eines Dialogs. */
export const fuss = (text) => `<p class="fehler" role="alert" hidden></p><div class="reihe"><button type="button" class="rechts" data-dialog="zu">Abbrechen</button><button class="haupt">${text}</button></div>`;
export const wahl = (liste, aktiv) => liste.map(([wert, text]) => `<option value="${esc(wert)}"${wert === aktiv ? ' selected' : ''}>${esc(text)}</option>`).join('');
