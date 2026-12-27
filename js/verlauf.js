// Verlauf: Kurven je Übung und die Liste der Trainings.
import { heuteIso, plusTage, zeige } from './datum.js';
import { $, esc, zahl, wahl } from './helfer.js';
import { posOrdnung, protokoll, alsText } from './logik.js';
import { MESS } from './modell.js';
import { finde } from './uebungen.js';
import { punkte, mitDaten, diagramme, SICHER_BIS } from './kurven.js';
import { diagramm, xWerte, naechster, FARBE } from './diagramm.js';
import * as Schmerz from './schmerz.js';

const ZEIT = [['', 'Alles'], ['365', '12 Monate'], ['90', '3 Monate']];
const SEITE = { b: 'Ohne Seitenangabe', l: 'Links', r: 'Rechts' };
let app, sp, gewaehlt = null, stand = null;
export const start = (a) => {
  app = a; sp = a.speicher;
  // Mit der Maus reicht Überfahren, am Handy Antippen
  $('#inhalt').addEventListener('pointermove', (e) => { const s = e.pointerType === 'mouse' && e.target.closest('svg.diagramm'); if (s) waehle(ort(s, e)); });
};
const ansicht = () => app.ui.verlauf ?? {};
const merke = (neu) => { app.ui.verlauf = { ...ansicht(), ...neu }; app.merkeUi(); };
const lang = { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' };

export function seite() {
  const liste = ansicht().liste === true;
  if (!sp.alle('training').length) return '<h1>Verlauf</h1><p class="karte">Hier erscheinen deine Trainings und Kurven, sobald du eins gestartet hast.</p>';
  return `<h1>Verlauf</h1><div class="umschalter" role="group" aria-label="Ansicht"><button data-act="ansicht" data-liste=""${liste ? '' : ' aria-pressed="true"'}>Kurven</button><button data-act="ansicht" data-liste="1"${liste ? ' aria-pressed="true"' : ''}>Trainings</button></div>${liste ? trainings() : kurven()}`;
}

/* ---------- Kurven ---------- */
function kurven() {
  const { uebungen, letzte } = mitDaten(sp); stand = null;
  if (!uebungen.length) return '<p class="karte">Kurven erscheinen, sobald du die erste Übung übernommen hast.</p>';
  const v = ansicht(), ziel = v.uebung && finde(sp, v.uebung)?.id, id = uebungen.some((u) => u.id === ziel) ? ziel : letzte;
  const alle = punkte(sp, id), pkt = v.zeit ? alle.filter((p) => p.datum >= plusTage(heuteIso(), -v.zeit)) : alle;
  const kopf = `<section class="karte"><div class="filter"><label>Übung <select data-v="uebung" data-k="v-uebung">${wahl(uebungen.map((u) => [u.id, u.name]), id)}</select></label><label>Zeitraum <select data-v="zeit" data-k="v-zeit">${wahl(ZEIT, v.zeit ?? '')}</select></label></div>`;
  if (!pkt.length) return `${kopf}<p>In diesem Zeitraum gibt es keine Werte.</p></section>`;
  const u = finde(sp, id); stand = { pkt, u, dia: diagramme(pkt, u.mess) };
  return `${kopf}<div id="kurven" class="kurven">${zeichne()}</div></section>`;
}
const breite = () => Math.min(innerWidth, 704) - 64;
const aktiv = () => { const i = stand.pkt.findIndex((p) => p.id === gewaehlt); return i < 0 ? stand.pkt.length - 1 : i; };
const wert = (d, w) => `${w.unsicher ? '≈ ' : ''}${zahl(w.wert, 1)}${d.einheit ? ` ${d.einheit}` : ''}`;
const werte = (d, i) => d.reihen.map((r) => r.werte[i] && `${d.reihen.length > 1 && r.seite !== 'b' ? `${r.seite.toUpperCase()} ` : ''}${wert(d, r.werte[i])}`).filter(Boolean).join(' · ') || '–';

function zeichne() {
  const { pkt, dia, u } = stand, i = aktiv(), p = pkt[i], b = breite(), reihen = dia[0].reihen;
  const unsicher = dia.some((d) => d.reihen.some((r) => r.werte.some((w) => w?.unsicher)));
  const legende = `${reihen.length > 1 ? reihen.map((r) => `<span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="${FARBE[r.seite]}"/></svg>${SEITE[r.seite]}</span>`).join('') : ''}${unsicher ? `<span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="none" stroke="var(--leise)" stroke-width="2"/></svg>über ${SICHER_BIS} Wdh., Schätzung unsicher</span>` : ''}`;
  const schmerz = Schmerz.alsText(sp, p.datum), morgen = p.datum < heuteIso();
  return `${dia.map((d) => `<div><div class="dia-kopf"><h2>${d.titel}</h2><span class="zahlen">${werte(d, i)}</span></div>${diagramm(d, pkt, b, i)}</div>`).join('')}
    ${legende ? `<div class="legende">${legende}</div>` : ''}
    <div class="punkt"><div class="reihe"><button data-act="schritt" data-d="-1" aria-label="Vorheriges Training"${i ? '' : ' disabled'}>‹</button><div class="mitte"><strong>${zeige(p.datum, lang)}</strong><br><span class="klein leise">${esc(p.name)}</span></div><button data-act="schritt" data-d="1" aria-label="Nächstes Training"${i < pkt.length - 1 ? '' : ' disabled'}>›</button></div>
      <p class="ergebnis zahlen">${alsText(p.saetze, u.mess).replaceAll(' · ', '<br>')}</p>
      <dl><dt>RPE</dt><dd>${p.rpe === null ? 'nicht erfasst' : zahl(p.rpe)}</dd>
        ${p.kommentare.length ? `<dt>Kommentar</dt><dd>${p.kommentare.map(esc).join('<br>')}</dd>` : ''}${p.einheitKommentar.trim() ? `<dt>Zur Einheit</dt><dd>${esc(p.einheitKommentar)}</dd>` : ''}
        <dt>Schmerz am Folgetag</dt><dd>${schmerz ? esc(schmerz) : morgen ? 'nicht erfasst' : 'folgt morgen'}</dd></dl>
      <div class="reihe"><button data-act="oeffne" data-id="${p.id}">Training öffnen</button>${morgen ? `<button data-act="schmerzTag" data-datum="${p.datum}">Schmerz ${schmerz ? 'ändern' : 'nachtragen'}</button>` : ''}</div></div>
    <details><summary>Alle Werte als Tabelle</summary><div class="tabelle"><table class="zahlen"><thead><tr><th>Datum</th><th>Sätze</th>${dia.map((d) => `<th>${d.titel}</th>`).join('')}<th>RPE</th><th>Schmerz</th></tr></thead><tbody>${pkt.map((x, j) => `<tr><td>${zeige(x.datum, { day: '2-digit', month: '2-digit', year: '2-digit' })}</td><td>${alsText(x.saetze, u.mess).replaceAll(' · ', '<br>')}</td>${dia.map((d) => `<td>${werte(d, j).replaceAll(' · ', '<br>')}</td>`).join('')}<td>${zahl(x.rpe)}</td><td>${esc(Schmerz.alsText(sp, x.datum) || '–')}</td></tr>`).reverse().join('')}</tbody></table></div></details>
    <p class="klein leise">${dia[0].art === 'rm' ? '1RM nach Epley aus dem besten Satz des Trainings. Volumen ist Last × Wiederholungen über alle Sätze.' : MESS[u.mess]}</p>`;
}
const ort = (svg, e) => { const r = svg.getBoundingClientRect(); return stand && naechster(xWerte(stand.pkt, breite()), ((e.clientX - r.left) / r.width) * breite()); };
function waehle(i) {
  if (!stand?.pkt[i] || i === aktiv()) return;
  gewaehlt = stand.pkt[i].id;
  const k = $('#kurven'), offen = $('details', k)?.open, fokus = document.activeElement?.dataset?.d;
  k.innerHTML = zeichne(); if (offen) $('details', k).open = true;
  if (fokus) k.querySelector(`[data-d="${fokus}"]`)?.focus({ preventScroll: true });
}
export function auswahlGeaendert(el) { if (el.dataset.v) { merke({ [el.dataset.v]: el.value }); if (el.dataset.v === 'uebung') gewaehlt = null; app.zeige(); } }

/* ---------- Trainings ---------- */
function trainings() {
  const heute = heuteIso(), l = [...sp.alle('training')].sort((a, b) => b.datum.localeCompare(a.datum) || b.beginn - a.beginn);
  return l.map((t) => { const s = Schmerz.alsText(sp, t.datum); return `<section class="karte"><div class="reihe"><div><h2>${esc(t.name)}</h2><p class="klein leise">${zeige(t.datum, lang)}${t.fertig ? '' : ', nicht abgeschlossen'}</p></div><button class="rechts" data-act="oeffne" data-id="${t.id}">Öffnen</button></div>
    <ul class="plan">${[...t.zeilen].sort(posOrdnung).filter((z) => z.uebung).map((z) => { const p = protokoll(sp, t, z), u = p.uebung ? finde(sp, p.uebung) : null;
      return `<li><b>${esc(z.pos)}</b><span>${esc(u?.name ?? 'Unbekannte Übung')}${p.kommentar ? `<br><span class="leise klein">„${esc(p.kommentar)}“</span>` : ''}</span><span class="ziel zahlen">${p.status === 'erledigt' ? alsText(p.saetze, u?.mess).replace(' · ', '<br>') : p.status === 'ausgelassen' ? 'ausgelassen' : 'offen'}${p.rpe === null ? '' : `<br>RPE ${zahl(p.rpe)}`}</span></li>`; }).join('')}</ul>
    ${t.kommentar ? `<p>„${esc(t.kommentar)}“</p>` : ''}
    ${t.datum < heute ? `<div class="reihe"><span class="klein">Schmerz am Folgetag: ${s ? esc(s) : 'nicht erfasst'}</span><button class="text rechts" data-act="schmerzTag" data-datum="${t.datum}">${s ? 'Ändern' : 'Nachtragen'}</button></div>` : ''}</section>`; }).join('');
}

export const aktionen = {
  ansicht: ({ liste }) => { merke({ liste: !!liste }); app.zeige(); },
  punkt: (d, svg, e) => waehle(ort(svg, e)),
  schritt: ({ d }) => waehle(aktiv() + +d),
};
