// Schmerz am Morgen nach einem Training, je Region 0–10. Gespeichert beim Trainingstag. Fehlt ein Wert, ist er unbekannt, nicht 0.
import { esc, fuss } from './helfer.js';
import { heuteIso, plusTage, zeige } from './datum.js';
import { neueId, schmerzId } from './modell.js';
import { gleicherName } from './uebungen.js';

/** So viele Tage lang bietet die Startseite das Nachtragen an; später geht es über den Verlauf. */
const TAGE = 7;
const LEER = 'Wähle mindestens einen Wert. 0 heißt: kein Schmerz.';
let app, sp, auswahl = new Map();
export const start = (a) => { app = a; sp = a.speicher; };
export const vergiss = () => { auswahl = new Map(); };

/* ---------- Daten ---------- */
const abc = (l) => [...l].sort((a, b) => a.name.localeCompare(b.name, 'de'));
export const regionen = (s) => abc(s.alle('region')).filter((r) => !r.archiv);
/** Erfasste Werte eines Trainingstags: [{ region, name, wert }] */
export const werteAm = (s, datum) => abc(s.alle('schmerz').filter((x) => x.datum === datum).map((x) => ({ region: x.region, name: s.hole(x.region)?.name ?? 'Unbekannte Region', wert: x.wert })));
export const alsText = (s, datum) => werteAm(s, datum).map((x) => `${x.name} ${x.wert}`).join(', ');
/** Trainingstage vor heute ohne Schmerzwert, neuester zuerst. */
export function offeneTage(s, heute, weg = []) {
  const ab = plusTage(heute, -TAGE), da = new Set(s.alle('schmerz').map((x) => x.datum)), tage = new Set();
  for (const p of s.alle('protokoll')) { const t = p.saetze.length ? s.hole(p.training) : null; if (t && t.datum < heute && t.datum >= ab && !da.has(t.datum) && !weg.includes(t.datum)) tage.add(t.datum); }
  return [...tage].sort().reverse();
}
/** Änderungen für einen Tag. werte: { Region: '' (nicht erfasst) oder '0'…'10' } */
export const zuDatensaetzen = (s, datum, werte) => Object.entries(werte).flatMap(([region, w]) => {
  const id = schmerzId(datum, region);
  return w === '' ? (s.hole(id) ? [{ id, loesche: true }] : []) : [{ id, typ: 'schmerz', daten: { datum, region, wert: +w } }];
});

/* ---------- Eingabe ---------- */
const feld = (datum, region) => `schmerz ${datum} ${region}`;
const stufen = (datum, r, wert) => `<fieldset class="skala"><legend>${esc(r.name)}</legend>${[...Array(11).keys(), ''].map((v) => `<label><input type="radio" name="${feld(datum, r.id)}" value="${v}"${String(v) === wert ? ' checked' : ''}${v === '' ? ' aria-label="nicht erfasst"' : ''}><span>${v === '' ? '–' : v}</span></label>`).join('')}</fieldset>`;
const erklaerung = '<p class="klein leise">0 = kein Schmerz, 10 = stärkster vorstellbarer Schmerz, – = nicht erfasst</p>';
const tagText = (datum) => zeige(datum, { weekday: 'short', day: '2-digit', month: '2-digit' });
const frage = (datum) => (plusTage(datum, 1) === heuteIso() ? `Wie stark sind die Schmerzen heute Morgen, nach dem Training gestern?` : `Wie stark waren die Schmerzen am Morgen nach dem Training vom ${tagText(datum)}?`);

/** Karte oben auf der Startseite, leer wenn nichts offen ist. */
export function karte() {
  if (app.ui.ohneSchmerz) return '';
  const [neu, ...alt] = offeneTage(sp, heuteIso(), app.ui.schmerzWeg), r = regionen(sp);
  if (!neu) return '';
  if (!r.length) return `<section class="karte"><h2>Schmerz nach dem Training</h2><p>Lege an, welche Körperregionen du beobachten willst. Die App fragt dann am Morgen nach jedem Training danach.</p><button class="haupt breit" data-act="region">Region anlegen</button><button class="text" data-act="ohneSchmerz">Nicht abfragen</button></section>`;
  return `<section class="karte"><div><h2>Schmerz nach dem Training</h2><p>${frage(neu)}</p></div>
    ${r.map((x) => stufen(neu, x, auswahl.get(feld(neu, x.id)) ?? '')).join('')}${erklaerung}
    <p class="fehler" role="alert" hidden></p><button class="haupt breit" data-act="schmerzSpeichern" data-datum="${neu}">Speichern</button>
    <button class="text" data-act="schmerzWeg" data-datum="${neu}">Für diesen Tag überspringen</button>
    ${alt.length ? `<div class="reihe"><span class="klein leise">Noch offen:</span>${alt.map((d) => `<button data-act="schmerzTag" data-datum="${d}">${tagText(d)}</button>`).join('')}</div>` : ''}</section>`;
}
/** Merkt die Auswahl, damit ein Neuzeichnen (etwa durch den Abgleich) sie nicht löscht. */
export function geaendert(el) { if (el.name?.startsWith('schmerz ')) auswahl.set(el.name, el.value); }

function dialog({ datum }) {
  const da = new Map(werteAm(sp, datum).map((x) => [x.region, String(x.wert)]));
  const r = abc(sp.alle('region')).filter((x) => !x.archiv || da.has(x.id));
  if (!r.length) return regionDialog({});
  app.dialog(`<h2>Schmerz am Folgetag</h2><p>${frage(datum)}</p>${r.map((x) => stufen(datum, x, da.get(x.id) ?? '')).join('')}${erklaerung}${fuss('Speichern')}`, {
    speichern(d) {
      const werte = Object.fromEntries(r.map((x) => [x.id, d[feld(datum, x.id)] ?? '']));
      if (!da.size && Object.values(werte).every((w) => w === '')) return LEER;
      sichere(datum, werte);
    },
  });
}
function sichere(datum, werte) {
  for (const k of [...auswahl.keys()]) if (k.startsWith(`schmerz ${datum} `)) auswahl.delete(k);
  const l = zuDatensaetzen(sp, datum, werte);
  l.length ? app.aendere(l, 'Schmerz gespeichert') : app.zeige();
}

/* ---------- Regionen verwalten (unter Mehr) ---------- */
export function regionenKarte() {
  const l = abc(sp.alle('region'));
  return `<section class="karte"><h2>Schmerzregionen</h2><p class="klein leise">Danach fragt die App am Morgen nach jedem Training.</p>
    ${l.length ? `<ul class="liste">${l.map((r) => `<li><span class="text-zeile">${esc(r.name)}${r.archiv ? '<br><small class="leise">wird nicht mehr abgefragt</small>' : ''}</span><button data-act="region" data-id="${r.id}">Ändern</button></li>`).join('')}</ul>` : ''}
    <div class="reihe"><button data-act="region">Region anlegen</button>${app.ui.ohneSchmerz ? '<button data-act="mitSchmerz">Abfrage wieder einschalten</button>' : ''}</div></section>`;
}
function regionDialog({ id }) {
  const x = id ? sp.hole(id) : { name: '', archiv: false }, benutzt = id && sp.alle('schmerz').some((s) => s.region === id);
  app.dialog(`<h2>${id ? 'Region ändern' : 'Region anlegen'}</h2><label>Name <input name="name" maxlength="120" value="${esc(x.name)}" placeholder="z. B. Knie links"></label>
    ${id ? `<label class="haken"><input type="checkbox" name="archiv"${x.archiv ? ' checked' : ''}>Nicht mehr abfragen</label>${benutzt ? '<p class="klein leise">Bisherige Werte bleiben erhalten.</p>' : '<div><button type="button" class="gefahr" data-dialog="loesche">Region löschen</button></div>'}` : ''}${fuss('Speichern')}`, {
    speichern(d) {
      const name = d.name.trim().replace(/\s+/g, ' ');
      if (!name) return 'Bitte einen Namen eingeben.';
      if (sp.alle('region').some((r) => r.id !== id && gleicherName(r.name, name))) return `„${name}“ gibt es schon.`;
      if (!id && app.ui.ohneSchmerz) { app.ui.ohneSchmerz = false; app.merkeUi(); }
      app.aendere([{ id: id ?? neueId('r'), typ: 'region', daten: { name, archiv: d.archiv === 'on' } }], id ? 'Region geändert' : 'Region angelegt');
    },
    loesche() { app.aendere([{ id, loesche: true }], 'Region gelöscht'); },
  });
}

export const aktionen = {
  region: regionDialog, schmerzTag: dialog,
  schmerzSpeichern({ datum }, el) {
    const werte = Object.fromEntries(regionen(sp).map((r) => [r.id, auswahl.get(feld(datum, r.id)) ?? '']));
    if (Object.values(werte).every((w) => w === '')) { const f = el.closest('.karte').querySelector('.fehler'); f.textContent = LEER; f.hidden = false; return; }
    sichere(datum, werte);
  },
  schmerzWeg({ datum }) { app.ui.schmerzWeg = [...(app.ui.schmerzWeg ?? []), datum].slice(-30); app.merkeUi(); app.zeige(); app.melde('Übersprungen. Nachtragen geht unter Verlauf.'); },
  ohneSchmerz() { app.ui.ohneSchmerz = true; app.merkeUi(); app.zeige(); app.melde('Abfrage aus. Einschalten geht unter Mehr.'); },
  mitSchmerz() { app.ui.ohneSchmerz = false; app.merkeUi(); app.zeige(); app.melde('Abfrage eingeschaltet'); },
};
