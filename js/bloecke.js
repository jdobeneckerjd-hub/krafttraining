// Trainingsblöcke: Übersicht, Text einfügen, Vorschau bearbeiten.
import { $, esc, wahl } from './helfer.js';
import { heuteIso, spanne } from './datum.js';
import { MESS } from './modell.js';
import { alleUebungen, finde } from './uebungen.js';
import { planListe } from './heute.js';
import * as E from './entwurf.js';

let app, sp, en = null, eingefuegt = null, fehler = [];
const ABLAGE = 'kt-entwurf';
export function start(a) {
  app = a; sp = a.speicher;
  try { ({ en, eingefuegt } = JSON.parse(localStorage.getItem(ABLAGE)) ?? { en: null, eingefuegt: null }); } catch { /* kein brauchbarer Entwurf */ }
}
export const vergiss = () => { en = null; eingefuegt = null; fehler = []; merke(); };
/** Der Entwurf bleibt auch beim Schließen der App erhalten. */
function merke() { try { en || eingefuegt !== null ? localStorage.setItem(ABLAGE, JSON.stringify({ en, eingefuegt })) : localStorage.removeItem(ABLAGE); } catch { app.melde('Der Entwurf lässt sich auf diesem Gerät nicht zwischenspeichern.'); } }

export function seite() {
  if (en) return vorschau();
  if (eingefuegt !== null) return textseite();
  const heute = heuteIso(), l = [...sp.alle('block')].sort((a, b) => a.von.localeCompare(b.von));
  const teil = (titel, x) => (x.length ? `<h2 class="titel">${titel}</h2>${x.map(karte).join('')}` : '');
  return `<h1>Blöcke</h1><button class="haupt breit" style="margin-top:1rem" data-act="neuerBlock">Neuer Block</button>
    ${teil('Aktuell', l.filter((b) => b.von <= heute && b.bis >= heute))}${teil('Geplant', l.filter((b) => b.von > heute))}${teil('Vergangen', l.filter((b) => b.bis < heute).reverse())}`;
}
const karte = (b) => `<section class="karte"><div><h2>${esc(b.name)}</h2><p class="klein leise">${spanne(b.von, b.bis)}</p></div>
  ${E.einheitenVon(sp, b.id).map((e) => `<details><summary><strong>${esc(e.name)}</strong> <span class="klein leise">${spanne(e.von, e.bis)}</span></summary>${planListe(sp, e.zeilen)}</details>`).join('')}
  <div class="reihe"><button data-act="bearbeite" data-id="${b.id}">Bearbeiten</button><button data-act="kopiere" data-id="${b.id}">Kopieren</button><button class="gefahr rechts" data-act="loescheBlock" data-id="${b.id}">Löschen</button></div></section>`;

const textseite = () => `<button class="text" data-act="abbrechen">‹ Abbrechen</button><h1>Neuer Block</h1>
  <section class="karte"><label>Plan als Text einfügen <textarea rows="14" id="plantext" data-k="plantext" placeholder="Unterkörper&#10;1.1 - 15.2&#10;W 5 min Rad&#10;A1 Kniebeuge 3x 5-7&#10;A2 Plank 3x45 s">${esc(eingefuegt)}</textarea></label>
  <p class="klein leise">Gleicher Buchstabe = Supersatz, SL = einseitig, W = Warm-up. Gespeichert wird erst nach der Vorschau.</p>
  <button class="haupt breit" data-act="lies">Vorschau ansehen</button><button class="text" data-act="vonHand">Ohne Text von Hand anlegen</button></section>`;

/* ---------- Vorschau ---------- */
const hinweise = (h, ei, zi) => Object.entries(h).map(([k, t]) => `<div class="hinweis" data-h="${ei}|${zi}|${k}"><span>${esc(t)}</span><button data-act="stimmt" data-h="${ei}|${zi}|${k}">Stimmt</button></div>`).join('');
function vorschau() {
  const n = E.offeneHinweise(en), db = alleUebungen(sp).map((u) => [u.id, u.name]);
  return `<button class="text" data-act="abbrechen">‹ Verwerfen</button><h1>${en.block ? 'Block bearbeiten' : en.kopie ? 'Block kopieren' : 'Vorschau'}</h1>
  <p class="leise" id="offen">${n ? `${n} ${n === 1 ? 'Stelle ist' : 'Stellen sind'} unsicher und gelb markiert.` : en.block ? 'Erfasste Trainings bleiben unverändert.' : 'Nichts Unsicheres gefunden. Prüfe trotzdem kurz.'}</p>
  <section class="karte"><label>Name des Blocks <input data-e="name" data-k="name" maxlength="120" value="${esc(en.name)}" placeholder="z. B. Block 1"></label><p class="klein leise">Der Zeitraum des Blocks ergibt sich aus seinen Einheiten.</p></section>
  ${en.unerkannt.length ? `<section class="karte"><h2>Nicht erkannte Zeilen</h2>${en.unerkannt.map((t, i) => `<div class="hinweis"><span>${esc(t)}</span><button data-act="unerkanntWeg" data-i="${i}">Weglassen</button></div>`).join('')}</section>` : ''}
  ${en.einheiten.map((e, ei) => `<section class="karte"><label>Einheit <input data-e="name" data-ei="${ei}" data-k="n${ei}" class="${e.hinweise.name ? 'unsicher' : ''}" data-hf="name" maxlength="120" value="${esc(e.name)}" placeholder="z. B. Unterkörper"></label>
    <div class="paar"><label>Von <input type="date" data-e="von" data-ei="${ei}" data-hf="zeit" data-k="v${ei}" class="${e.hinweise.zeit ? 'unsicher' : ''}" value="${e.von}"></label><label>Bis <input type="date" data-e="bis" data-ei="${ei}" data-hf="zeit" data-k="b${ei}" class="${e.hinweise.zeit ? 'unsicher' : ''}" value="${e.bis}"></label></div>
    ${hinweise(e.hinweise, ei, '')}
    ${e.zeilen.map((z, zi) => zeile(z, ei, zi, db)).join('')}
    <div class="reihe"><button data-act="zeileNeu" data-ei="${ei}">Übung hinzufügen</button><button data-act="warmNeu" data-ei="${ei}">Warm-up hinzufügen</button>${en.einheiten.length > 1 ? `<button class="gefahr rechts" data-act="einheitWeg" data-ei="${ei}">Einheit entfernen</button>` : ''}</div></section>`).join('')}
  <button class="breit" style="margin-top:1rem" data-act="einheitNeu">Weitere Einheit</button>
  <section class="karte">${fehler.length ? `<ul class="fehler" id="fehler" role="alert">${fehler.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}<button class="haupt breit" data-act="speichereBlock">Block speichern</button></section>`;
}
function zeile(z, ei, zi, db) {
  const ort = `data-ei="${ei}" data-zi="${zi}"`, k = `${ei}-${zi}`, u = z.uebung ? finde(sp, z.uebung) : null, gelb = (f) => `data-hf="${f}" class="${z.hinweise[f] ? 'unsicher' : ''}"`;
  const weg = `<button class="text gefahr rechts" data-act="zeileWeg" ${ort}>Entfernen</button>`;
  if (z.warmup) return `<div class="zeile"><label>Warm-up <input data-e="name" ${ort} data-k="z${k}" maxlength="120" value="${esc(z.name)}"></label><div class="reihe">${weg}</div></div>`;
  return `<div class="zeile"><div class="oben"><label>Pos. <input data-e="pos" ${ort} ${gelb('pos')} data-k="p${k}" maxlength="3" autocapitalize="characters" value="${esc(z.pos)}"></label>
    <label>Übung <select data-e="uebung" ${ort} ${gelb('uebung')} data-k="u${k}">${wahl([['', 'Neue Übung'], ...db], z.uebung)}</select></label></div>
    ${u ? '' : `<label>Name der neuen Übung <input data-e="name" ${ort} ${gelb('name')} data-k="z${k}" maxlength="120" value="${esc(z.name)}"></label>`}
    <div class="drei"><label>Sätze <input inputmode="numeric" data-e="saetze" ${ort} ${gelb('schema')} data-k="s${k}" value="${esc(z.saetze)}"></label>
    <label>${z.mess === 'zeit' ? 'Sekunden' : 'Wdh.'} von <input inputmode="numeric" data-e="min" ${ort} ${gelb('schema')} data-k="a${k}" value="${esc(z.min)}"></label><label>bis <input inputmode="numeric" data-e="max" ${ort} ${gelb('schema')} data-k="m${k}" value="${esc(z.max)}"></label></div>
    ${u ? `<p class="klein leise">${MESS[u.mess]}${u.einseitig ? ', links und rechts getrennt' : ''}. Änderbar unter Mehr → Übungen.</p>`
    : `<label>Erfassung <select data-e="mess" ${ort} ${gelb('mess')} data-k="t${k}">${wahl(Object.entries(MESS), z.mess)}</select></label>
    <label class="haken"><input type="checkbox" data-e="einseitig" ${ort} data-hf="einseitig" data-k="e${k}"${z.einseitig ? ' checked' : ''}>Links und rechts getrennt</label>`}
    ${hinweise(z.hinweise, ei, zi)}<div class="reihe">${weg}</div></div>`;
}

const ziel = (d) => (d.ei === undefined ? en : d.zi === undefined ? en.einheiten[d.ei] : en.einheiten[d.ei].zeilen[d.zi]);
function hinweisWeg(ei, zi, feld) {
  const o = zi === '' || zi === undefined ? en.einheiten[ei] : en.einheiten[ei].zeilen[zi];
  if (!o.hinweise[feld]) return;
  delete o.hinweise[feld]; merke();
  const h = $(`.hinweis[data-h="${ei}|${zi ?? ''}|${feld}"]`), kasten = h?.closest('.zeile, .karte');
  h?.remove(); kasten?.querySelectorAll(`[data-hf="${feld}"]`).forEach((x) => { if (x.dataset.ei === String(ei) && (x.dataset.zi ?? '') === String(zi ?? '')) x.classList.remove('unsicher'); });
  const n = E.offeneHinweise(en); $('#offen').textContent = n ? `${n} ${n === 1 ? 'Stelle ist' : 'Stellen sind'} unsicher und gelb markiert.` : 'Alle markierten Stellen sind geprüft.';
}
export function eingabeGeaendert(el) {
  if (el.id === 'plantext') { eingefuegt = el.value; return merke(); }
  const d = el.dataset;
  if (!en || !d.e || el.type === 'checkbox' || el.tagName === 'SELECT') return;
  ziel(d)[d.e] = el.value; merke();
  if (d.hf) hinweisWeg(d.ei, d.zi, d.hf);
}
export function auswahlGeaendert(el) {
  const d = el.dataset;
  if (!en || !d.e) return;
  if (el.type === 'checkbox') { ziel(d)[d.e] = el.checked; merke(); hinweisWeg(d.ei, d.zi, d.hf); }
  else if (el.tagName === 'SELECT') {
    const z = ziel(d); z[d.e] = el.value;
    if (d.e === 'uebung') {
      const u = el.value ? finde(sp, el.value) : null;
      if (u) { z.mess = u.mess; z.einseitig = u.einseitig; for (const k of ['mess', 'einseitig', 'name']) delete z.hinweise[k]; }
    }
    delete z.hinweise[d.hf]; merke(); app.zeige();
  }
}

export const aktionen = {
  neuerBlock() { app.tab = 'bloecke'; if (!en && eingefuegt === null) eingefuegt = ''; merke(); app.zeige(); scrollTo(0, 0); },
  abbrechen() {
    if ((en || eingefuegt?.trim()) && !confirm(en?.block ? 'Änderungen am Block verwerfen?' : 'Diesen Entwurf verwerfen?')) return;
    vergiss(); app.zeige(); scrollTo(0, 0);
  },
  lies() {
    if (!eingefuegt.trim()) return app.melde('Füge zuerst deinen Plan ein.');
    const neu = E.ausText(sp, eingefuegt, heuteIso());
    if (!neu.einheiten.length) return app.melde('Darin habe ich keine Übungen erkannt.');
    en = neu; fehler = []; merke(); app.zeige(); scrollTo(0, 0);
  },
  vonHand() { en = E.leer(); fehler = []; merke(); app.zeige(); scrollTo(0, 0); },
  stimmt({ h }) { const [ei, zi, f] = h.split('|'); hinweisWeg(ei, zi, f); },
  unerkanntWeg({ i }) { en.unerkannt.splice(+i, 1); merke(); app.zeige(); },
  zeileNeu({ ei }) {
    const e = en.einheiten[ei], b = e.zeilen.filter((z) => !z.warmup && /^[A-Y]/i.test(z.pos)).map((z) => z.pos[0].toUpperCase()).sort().at(-1);
    e.zeilen.push(E.leereZeile(b ? `${String.fromCharCode(b.charCodeAt(0) + 1)}1`.replace('W', 'X') : 'A1')); merke(); app.zeige();
  },
  warmNeu({ ei }) { en.einheiten[ei].zeilen.unshift({ ...E.leereZeile('W'), warmup: true }); merke(); app.zeige(); },
  zeileWeg({ ei, zi }) { en.einheiten[ei].zeilen.splice(+zi, 1); merke(); app.zeige(); },
  einheitNeu() { en.einheiten.push(E.leereEinheit()); merke(); app.zeige(); },
  einheitWeg({ ei }) { if (!confirm(`Einheit „${en.einheiten[ei].name}“ aus dem Block entfernen?`)) return; en.einheiten.splice(+ei, 1); merke(); app.zeige(); },
  speichereBlock() {
    const r = E.zuDatensaetzen(sp, en);
    fehler = r.fehler ?? [];
    if (fehler.length) { app.zeige(); $('#fehler').scrollIntoView({ block: 'center' }); return; }
    const n = E.offeneHinweise(en), fragen = [...(n ? [`${n} ${n === 1 ? 'markierte Stelle ist' : 'markierte Stellen sind'} noch nicht geprüft.`] : []), ...r.warnungen];
    if (fragen.length && !confirm(`${fragen.join('\n')}\n\nTrotzdem speichern?`)) return;
    const neu = !en.block; vergiss();
    app.aendere(r.liste, neu ? 'Block angelegt' : 'Block geändert'); scrollTo(0, 0);
  },
  bearbeite({ id }) { en = E.ausBlock(sp, id); fehler = []; merke(); app.zeige(); scrollTo(0, 0); },
  kopiere({ id }) { en = E.ausKopie(sp, id, heuteIso()); fehler = []; merke(); app.zeige(); scrollTo(0, 0); },
  loescheBlock({ id }) {
    if (!confirm(`Block „${sp.hole(id).name}“ löschen? Deine erfassten Trainings und Übungen bleiben erhalten.`)) return;
    app.aendere([id, ...E.einheitenVon(sp, id).map((e) => e.id)].map((x) => ({ id: x, loesche: true })), 'Block gelöscht');
  },
};
