// Ein Training erfassen. Jede Eingabe liegt sofort auf dem Gerät, gilt aber erst nach „Übernehmen“.
import { $, esc, zahl, wahl } from './helfer.js';
import { gueltig, zeige } from './datum.js';
import { MESS, neueId, protokollId } from './modell.js';
import * as L from './logik.js';
import * as P from './progression.js';
import { gleich } from './speicher.js';
import { finde, alleUebungen, suche } from './uebungen.js';

let app, sp, offenGeklappt = new Set();
export const start = (a) => { app = a; sp = a.speicher; };
export const wechsel = () => { offenGeklappt = new Set(); };

const training = () => { const t = sp.hole(app.ui.training); return t && { ...t, id: app.ui.training }; };
const RPE = [['', '–'], ...Array.from({ length: 21 }, (_, i) => [String(i / 2), zahl(i / 2)])];
/** Speichert eine Änderung am Protokoll; `still` ohne neu zu zeichnen (beim Tippen). */
function setze(zeileId, neu, { still = false, text } = {}) {
  const t = training(), z = t.zeilen.find((x) => x.id === zeileId);
  const eintrag = [{ id: protokollId(t.id, zeileId), typ: 'protokoll', daten: { ...L.protokoll(sp, t, z), ...neu } }];
  still ? app.still(eintrag) : app.aendere(eintrag, text);
}
function lage(zeileId) {
  const t = training(), z = t.zeilen.find((x) => x.id === zeileId), p = L.protokoll(sp, t, z), u = p.uebung ? finde(sp, p.uebung) : null;
  const letzte = u && L.letztesMal(sp, u.id, t);
  return { t, z, p, u, letzte };
}

export function seite() {
  const t = training();
  if (!t) return '<h1>Training nicht gefunden</h1><p class="karte">Es wurde wahrscheinlich auf einem anderen Gerät gelöscht.</p><button data-act="zurueck">Zurück</button>';
  const offen = offene(t).length;
  return `<button class="text" data-act="zurueck">‹ Zurück</button>
  <h1>${esc(t.name)}</h1>
  <div class="reihe" style="margin-top:.5rem"><label>Datum <input type="date" data-t="datum" data-k="datum" value="${t.datum}"></label><span class="leise klein rechts">${offen ? `${offen} von ${t.zeilen.length} offen` : 'Alles erfasst'}</span></div>
  ${L.gruppen(t.zeilen).map((g) => `<section class="gruppe">${g.buchstabe !== 'W' && g.zeilen.length > 1 ? `<h2>Supersatz ${g.buchstabe}</h2>` : ''}${g.zeilen.map((z) => uebung(z)).join('')}</section>`).join('')}
  <section class="karte"><label>Kommentar zur Einheit <textarea rows="3" maxlength="4000" data-t="kommentar" data-k="kommentar">${esc(t.kommentar)}</textarea></label>
  ${t.fertig ? '<p class="leise klein">Abgeschlossen. Änderungen werden trotzdem gespeichert.</p>' : '<button class="haupt breit" data-act="fertig">Training abschließen</button>'}
  <button class="gefahr" data-act="loescheTraining">Training löschen</button></section>`;
}
const offene = (t) => t.zeilen.filter((z) => { const p = L.protokoll(sp, t, z); return p.status === 'offen' || p.felder; });

function uebung(z) {
  if (!z.uebung) {
    const p = L.protokoll(sp, training(), z);
    return `<div class="uebung"><label class="haken"><input type="checkbox" data-warm="${z.id}"${p.status === 'erledigt' ? ' checked' : ''}><span><span class="leise klein">Warm-up</span><br>${esc(z.text)}</span></label></div>`;
  }
  const { p, u, letzte } = lage(z.id);
  const urspr = p.getauscht ? finde(sp, p.getauscht) : null;
  const kopf = `<div class="kopf"><span class="pos">${esc(z.pos)}</span><h3>${esc(u?.name ?? 'Unbekannte Übung')}${urspr ? `<br><span class="leise klein">statt ${esc(urspr.name)}</span>` : ''}</h3></div>`;
  const kommentar = `<label>Kommentar <input data-p="kommentar" data-z="${z.id}" data-k="k${z.id}" maxlength="4000" value="${esc(p.kommentar)}"></label>`;
  if (!u) return `<div class="uebung">${kopf}</div>`;
  if (p.status === 'ausgelassen') return `<div class="uebung">${kopf}<p class="leise">Ausgelassen</p>${kommentar}<div><button data-act="doch" data-z="${z.id}">Doch machen</button></div></div>`;
  if (p.status === 'erledigt' && !p.felder && !offenGeklappt.has(z.id)) return `<div class="uebung">${kopf}
    <div class="reihe"><span class="ergebnis zahlen">✓ ${L.alsText(p.saetze, u.mess)}</span><button class="rechts" data-act="aendern" data-z="${z.id}">Ändern</button></div>
    ${rpe(z, p)}</div>`;
  const { felder: f, art } = L.felderFuer(p, z, letzte, u);
  const vor = art === 'letztes';
  return `<div class="uebung${vor ? ' vorausgefuellt' : ''}" data-uebung="${z.id}">${kopf}
    <p class="klein leise zahlen">${urspr ? 'Plan' : 'Ziel'} ${L.zielText(z, urspr ? urspr.mess : u.mess)}${letzte ? `<br>Zuletzt ${L.letztesText(letzte, u.mess)}${letzte.p.kommentar ? `<br>„${esc(letzte.p.kommentar)}“` : ''}` : '<br>Noch keine Werte vorhanden'}</p>
    ${urspr || p.status === 'erledigt' ? '' : vorschlag(z, u, letzte, f)}
    ${L.seitenVon(u).map((s) => eingabe(z, f, s, u)).join('')}
    <div class="reihe"><button data-act="satzWeg" data-z="${z.id}" aria-label="Ein Satz weniger"${f.n < 2 ? ' disabled' : ''}>−</button><button data-act="satzMehr" data-z="${z.id}" aria-label="Ein Satz mehr"${f.n > 9 ? ' disabled' : ''}>+</button><span class="klein leise">${f.n} ${f.n === 1 ? 'Satz' : 'Sätze'}</span>
      <label class="haken klein rechts"><input type="checkbox" data-je="${z.id}"${f.je ? ' checked' : ''}>Last je Satz</label></div>
    ${u.einseitig ? `<div><button class="text" data-act="gleicheSeiten" data-z="${z.id}">Rechts wie links ausfüllen</button></div>` : ''}
    ${rpe(z, p)}
    <p class="fehler" role="alert" hidden></p>
    <button class="haupt breit" data-act="uebernimm" data-z="${z.id}">${p.status === 'erledigt' ? 'Änderung übernehmen' : 'Übernehmen'}</button>
    <div class="reihe">${p.status === 'erledigt' ? `<button class="text" data-act="verwirf" data-z="${z.id}">Änderung verwerfen</button>` : ''}
    <button class="text" data-act="tausche" data-z="${z.id}">Tauschen</button><button class="text" data-act="lasseAus" data-z="${z.id}">Auslassen</button></div></div>`;

  function rpe(zz, pp) { return `<div class="rpe"><label>RPE <select data-p="rpe" data-z="${zz.id}" data-k="r${zz.id}">${wahl(RPE, pp.rpe === null ? '' : String(pp.rpe))}</select></label>${kommentar}</div>`; }
}
/** Vorschlag oder Hinweis für heute. Eingetragen wird erst auf Knopfdruck. */
function vorschlag(z, u, letzte, f) {
  const v = P.vorschlag(sp, u, z, letzte), oben = `${zahl(z.max)} ${u.mess === 'zeit' ? 's' : 'Wdh.'}`;
  if (!v) return '';
  if (v.art === 'hinweis') return `<div class="hinweis"><span><strong>Nicht steigern:</strong> ${v.gruende.map(esc).join(', ')} beim letzten Mal.</span></div>`;
  if (v.art === 'gleich') return `<p class="klein leise">Vorschlag: gleiche Last, bis alle Sätze ${oben} erreichen.</p>`;
  const g = P.gesteigert(letzte, f.n, u, v.schritt), drin = f.je === g.je && gleich(f.last, g.last);
  return `<div class="vorschlag"><span><strong>${drin ? 'Eingetragen' : 'Vorschlag'}: ${P.lastText(g, u)}</strong> <span class="klein">(+${zahl(v.schritt)} kg)<br>Alle Sätze haben das obere Ende (${oben}) erreicht.${v.zusatz.length ? ` ${v.zusatz.map(esc).join(', ')}.` : ''}</span></span>${drin ? '' : `<button data-act="nimmVorschlag" data-z="${z.id}">Eintragen</button>`}</div>`;
}
function eingabe(z, f, s, u) {
  const wo = L.SEITEN[s], feld = (art, i, name) => `<input inputmode="${art === 'last' ? 'decimal' : 'numeric'}" autocomplete="off" maxlength="6" class="${art === 'last' && !f.je ? 'last' : ''}" data-f="${art}" data-s="${s}" data-i="${i}" data-z="${z.id}" data-k="${art}${s}${i}${z.id}" value="${esc(f[art][s]?.[i])}" aria-label="${wo ? `${wo}, ` : ''}${name}">`;
  const reihe = Array.from({ length: f.n }, (_, i) => i), was = u.mess === 'zeit' ? 'Sekunden' : 'Wiederholungen', einheit = `<span class="einheit">${u.mess === 'zeit' ? 's' : 'Wdh.'}</span>`;
  return `<div class="seite">${wo ? `<strong class="klein">${wo}</strong>` : ''}${f.je
    ? `<div class="eingabe"><span class="vorspann">Last (kg)</span>${reihe.map((i) => feld('last', i, `Last Satz ${i + 1} in kg`)).join('')}</div><div class="eingabe"><span class="vorspann">${was === 'Sekunden' ? 'Sekunden' : 'Wdh.'}</span>${reihe.map((i) => feld('wert', i, `Satz ${i + 1}, ${was}`)).join('')}</div>`
    : `<div class="eingabe">${feld('last', 0, u.mess === 'last' ? 'Last in kg' : 'Zusatzlast in kg, darf leer bleiben')}<span class="einheit">kg:</span>${reihe.map((i) => feld('wert', i, `Satz ${i + 1}, ${was}`)).join('')}${einheit}</div>`}</div>`;
}

/** Aktueller Stand der Felder einer Übung, kopiert zum Ändern. */
const felder = (zid) => { const { z, p, u, letzte } = lage(zid); return structuredClone(L.felderFuer(p, z, letzte, u).felder); };

/** Tippen: sofort sichern, ohne neu zu zeichnen. */
export function eingabeGeaendert(el) {
  const d = el.dataset;
  if (d.f) {
    const f = felder(d.z); (f[d.f][d.s] ??= [])[+d.i] = el.value.trim();
    for (const s of [f.last, f.wert]) for (const k in s) s[k] = Array.from({ length: f.n }, (_, i) => s[k][i] ?? '');
    // Eine Last für alle Sätze gilt auch, wenn danach auf „Last je Satz“ umgestellt wird
    if (!f.je && d.f === 'last') f.last[d.s] = f.last[d.s].map(() => el.value.trim());
    el.classList.add('neu'); setze(d.z, { felder: f }, { still: true });
  } else if (d.p === 'kommentar') setze(d.z, { kommentar: el.value }, { still: true });
  else if (d.t === 'kommentar') { const { id, ...t } = training(); app.still([{ id, typ: 'training', daten: { ...t, kommentar: el.value } }]); }
}
export function auswahlGeaendert(el) {
  const d = el.dataset;
  if (d.p === 'rpe') setze(d.z, { rpe: el.value === '' ? null : +el.value }, { still: true });
  else if (d.warm) setze(d.warm, { status: el.checked ? 'erledigt' : 'offen' });
  else if (d.je) { const f = felder(d.je); f.je = el.checked; setze(d.je, { felder: f }); }
  else if (d.t === 'datum') { const { id, ...t } = training(); if (gueltig(el.value)) app.aendere([{ id, typ: 'training', daten: { ...t, datum: el.value } }]); else app.zeige(); }
}

function tauschDialog({ z: zid }) {
  const { z, p, u } = lage(zid), db = alleUebungen(sp).filter((x) => x.id !== u.id);
  app.dialog(`<h2>${esc(u.name)} tauschen</h2><p class="klein leise">Gilt nur für dieses Training. Die Werte zählen bei der Ersatzübung.</p>
    ${p.getauscht ? '<button type="button" data-dialog="zurueck">Zurück zur geplanten Übung</button>' : ''}
    <label>Ersatzübung <select name="uebung">${wahl([['', 'Neue Übung anlegen'], ...db.map((x) => [x.id, x.name])], '')}</select></label>
    <div data-neu style="display:grid;gap:.8rem"><label>Name <input name="name" maxlength="120"></label>
    <label>Erfassung <select name="mess">${wahl(Object.entries(MESS), u.mess)}</select></label>
    <label class="haken"><input type="checkbox" name="einseitig"${u.einseitig ? ' checked' : ''}>Links und rechts getrennt</label></div>
    <p class="fehler" role="alert" hidden></p><div class="reihe"><button type="button" class="rechts" data-dialog="zu">Abbrechen</button><button class="haupt">Tauschen</button></div>`, {
    aendern(d) { $('#dialog [data-neu]').hidden = !!d.uebung; $('#dialog [data-neu]').style.display = d.uebung ? 'none' : 'grid'; },
    speichern(d) {
      let id = d.uebung; const neu = [];
      if (!id) {
        const name = d.name.trim(); if (!name) return 'Wähle eine Übung oder gib einen Namen ein.';
        const { genau } = suche(alleUebungen(sp), name);
        if (genau) { if (genau.id === u.id) return 'Das ist die geplante Übung.'; id = genau.id; } else { id = neueId('u'); neu.push({ id, typ: 'uebung', daten: { name, mess: d.mess, einseitig: d.einseitig === 'on' } }); }
      }
      if (p.saetze.length && !confirm('Die schon übernommenen Sätze dieser Übung werden entfernt. Tauschen?')) return 'offen';
      const plan = finde(sp, z.uebung)?.id;
      wechsle(id, id === plan ? null : z.uebung, neu);
    },
    zurueck() { if (p.saetze.length && !confirm('Die übernommenen Sätze der Ersatzübung werden entfernt. Zurücktauschen?')) return 'offen'; wechsle(z.uebung, null, []); },
  });
  function wechsle(id, getauscht, neu) {
    const t = training(); offenGeklappt.delete(zid);
    app.aendere([...neu, { id: protokollId(t.id, zid), typ: 'protokoll', daten: { ...p, uebung: id, getauscht, status: 'offen', felder: null, saetze: [], rpe: null } }], getauscht ? 'Übung getauscht' : 'Wieder wie geplant');
  }
}

export const aktionen = {
  zurueck: () => app.schliesseTraining(),
  aendern: ({ z }) => { offenGeklappt.add(z); app.zeige(); },
  verwirf: ({ z }) => { offenGeklappt.delete(z); setze(z, { felder: null }); app.zeige(); },
  satzMehr: ({ z }) => satz(z, 1), satzWeg: ({ z }) => satz(z, -1),
  gleicheSeiten: ({ z }) => { const f = felder(z); f.last.r = [...(f.last.l ?? [])]; f.wert.r = [...(f.wert.l ?? [])]; setze(z, { felder: f }); },
  nimmVorschlag({ z: zid }) {
    const { z, p, u, letzte } = lage(zid), v = P.vorschlag(sp, u, z, letzte);
    if (v?.art !== 'mehr') return;
    const { felder: alt, art } = L.felderFuer(p, z, letzte, u), g = P.gesteigert(letzte, alt.n, u, v.schritt);
    // Die Wiederholungen vom letzten Mal passen nicht zur neuen Last, eigene Eingaben bleiben
    const wert = art === 'eingabe' ? alt.wert : Object.fromEntries(L.seitenVon(u).map((s) => [s, Array(alt.n).fill('')]));
    setze(zid, { felder: { ...structuredClone(alt), ...g, wert } });
  },
  uebernimm({ z }, el) {
    const { u } = lage(z), r = L.werteAus(felder(z), u), f = $('.fehler', el.closest('.uebung'));
    if (r.fehler) { f.textContent = r.fehler; f.hidden = false; return; }
    if (r.frage && !confirm(r.frage)) return;
    offenGeklappt.delete(z);
    setze(z, { status: 'erledigt', saetze: r.saetze, felder: null }, { text: 'Übernommen' });
  },
  lasseAus({ z }) {
    const { p } = lage(z);
    if (p.saetze.length && !confirm('Die übernommenen Sätze werden entfernt. Trotzdem auslassen?')) return;
    offenGeklappt.delete(z); setze(z, { status: 'ausgelassen', felder: null, saetze: [], rpe: null }, { text: 'Übung ausgelassen' });
  },
  doch: ({ z }) => setze(z, { status: 'offen' }),
  tausche: tauschDialog,
  fertig() {
    const { id, ...t } = training(), n = offene({ ...t, id }).length;
    if (n && !confirm(`${n} ${n === 1 ? 'Übung ist' : 'Übungen sind'} noch nicht übernommen und ${n === 1 ? 'zählt' : 'zählen'} nicht als erledigt. Trotzdem abschließen?`)) return;
    app.aendere([{ id, typ: 'training', daten: { ...t, fertig: true } }]);
    app.schliesseTraining(); app.melde('Training gespeichert');
  },
  loescheTraining() {
    const t = training();
    if (!confirm(`${t.name} vom ${zeige(t.datum)} mit allen Eingaben löschen?`)) return;
    const l = sp.alle('protokoll').filter((p) => p.training === t.id);
    app.schliesseTraining();
    app.aendere([t, ...l].map((x) => ({ id: x.id, loesche: true })), 'Training gelöscht');
  },
};
function satz(z, d) {
  const f = felder(z); f.n = Math.min(10, Math.max(1, f.n + d));
  for (const s of [f.last, f.wert]) for (const k in s) s[k] = Array.from({ length: f.n }, (_, i) => s[k][i] ?? (s === f.last ? s[k].at(-1) ?? '' : ''));
  setze(z, { felder: f });
}
