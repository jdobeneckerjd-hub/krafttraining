// Verlauf: bisherige Trainings zum Ansehen und Korrigieren. Kurven folgen in Etappe 2.
import { zeige } from './datum.js';
import { esc, zahl } from './helfer.js';
import { posOrdnung, protokoll, alsText } from './logik.js';
import { finde } from './uebungen.js';

let app;
export const start = (a) => { app = a; };
export function seite() {
  const sp = app.speicher, l = [...sp.alle('training')].sort((a, b) => b.datum.localeCompare(a.datum) || b.beginn - a.beginn);
  if (!l.length) return '<h1>Verlauf</h1><p class="karte">Hier erscheinen deine Trainings, sobald du eins gestartet hast.</p>';
  return `<h1>Verlauf</h1>${l.map((t) => `<section class="karte"><div class="reihe"><div><h2>${esc(t.name)}</h2><p class="klein leise">${zeige(t.datum, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}${t.fertig ? '' : ', nicht abgeschlossen'}</p></div><button class="rechts" data-act="oeffne" data-id="${t.id}">Öffnen</button></div>
    <ul class="plan">${[...t.zeilen].sort(posOrdnung).filter((z) => z.uebung).map((z) => { const p = protokoll(sp, t, z), u = p.uebung ? finde(sp, p.uebung) : null;
      return `<li><b>${esc(z.pos)}</b><span>${esc(u?.name ?? 'Unbekannte Übung')}${p.kommentar ? `<br><span class="leise klein">„${esc(p.kommentar)}“</span>` : ''}</span><span class="ziel zahlen">${p.status === 'erledigt' ? alsText(p.saetze, u?.mess).replace(' · ', '<br>') : p.status === 'ausgelassen' ? 'ausgelassen' : 'offen'}${p.rpe === null ? '' : `<br>RPE ${zahl(p.rpe)}`}</span></li>`; }).join('')}</ul>
    ${t.kommentar ? `<p>„${esc(t.kommentar)}“</p>` : ''}</section>`).join('')}`;
}
export const aktionen = {};
