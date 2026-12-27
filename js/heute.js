// Startseite: laufendes Training und die Einheiten, die gerade dran sind.
import { heuteIso, zeige, spanne } from './datum.js';
import { esc } from './helfer.js';
import { neueId } from './modell.js';
import { posOrdnung, zielText } from './logik.js';
import { finde } from './uebungen.js';
import * as Schmerz from './schmerz.js';

let app;
export const start = (a) => { app = a; };

export const planListe = (sp, zeilen) => `<ul class="plan">${[...zeilen].sort(posOrdnung).map((z) => {
  const u = z.uebung ? finde(sp, z.uebung) : null;
  return `<li><b>${esc(z.pos)}</b><span>${esc(u ? u.name : z.text ?? 'Unbekannte Übung')}${u?.einseitig ? ' <span class="leise klein">je Seite</span>' : ''}</span><span class="ziel zahlen">${z.uebung ? zielText(z, u?.mess) : ''}</span></li>`;
}).join('')}</ul>`;

export function seite() {
  const sp = app.speicher, heute = heuteIso(), einheiten = sp.alle('einheit').filter((e) => sp.hole(e.block));
  const laufend = sp.alle('training').filter((t) => !t.fertig).sort((a, b) => b.beginn - a.beginn);
  const aktuell = einheiten.filter((e) => e.von <= heute && e.bis >= heute).sort((a, b) => a.von.localeCompare(b.von) || a.rang - b.rang);
  const kommend = einheiten.filter((e) => e.von > heute).sort((a, b) => a.von.localeCompare(b.von) || a.rang - b.rang);
  const zuletzt = (id) => sp.alle('training').filter((t) => t.einheit === id && t.datum <= heute).map((t) => t.datum).sort().at(-1);
  const karte = (e, haupt) => { const z = zuletzt(e.id); return `<section class="karte"><div><h2>${esc(e.name)}</h2><p class="klein leise">${esc(sp.hole(e.block).name)}, ${spanne(e.von, e.bis)}<br>${z ? `Zuletzt am ${zeige(z)}` : 'Noch nicht trainiert'}</p></div>
    <details><summary>Übungen ansehen</summary>${planListe(sp, e.zeilen)}</details>
    <button class="${haupt ? 'haupt ' : ''}breit" data-act="starte" data-id="${e.id}">${haupt ? 'Training starten' : 'Schon jetzt starten'}</button></section>`; };
  return `<h1>${zeige(heute, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
  ${Schmerz.karte()}
  ${laufend.map((t) => `<section class="karte"><div><h2>${esc(t.name)}</h2><p class="klein leise">Angefangen, Training vom ${zeige(t.datum)}</p></div><button class="haupt breit" data-act="oeffne" data-id="${t.id}">Weiter erfassen</button></section>`).join('')}
  ${aktuell.map((e) => karte(e, !laufend.length)).join('')}
  ${!einheiten.length ? '<section class="karte"><h2>Noch kein Trainingsblock</h2><p>Füge deinen Plan als Text ein. Die App liest Übungen, Sätze und Bereiche heraus, und du prüfst alles vor dem Speichern.</p><button class="haupt breit" data-act="neuerBlock">Block anlegen</button></section>' : ''}
  ${einheiten.length && !aktuell.length && !laufend.length ? '<p class="karte">Heute läuft kein Block.</p>' : ''}
  ${kommend.length ? `<h2 class="titel">Demnächst</h2>${kommend.map((e) => karte(e, false)).join('')}` : ''}`;
}

export const auswahlGeaendert = Schmerz.geaendert;
export const aktionen = {
  starte({ id }) {
    const sp = app.speicher, e = sp.hole(id), datum = heuteIso();
    const da = sp.alle('training').find((t) => t.einheit === id && t.datum === datum);
    if (da && confirm(`${e.name} hast du heute schon angelegt. Dieses Training öffnen? „Abbrechen“ startet ein zweites.`)) return app.oeffneTraining(da.id);
    const t = neueId('t');
    app.aendere([{ id: t, typ: 'training', daten: { einheit: id, name: e.name, datum, beginn: Date.now(), fertig: false, kommentar: '', zeilen: e.zeilen } }]);
    app.oeffneTraining(t);
  },
  oeffne: ({ id }) => app.oeffneTraining(id),
};
