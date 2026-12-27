// Start, Navigation, Dialoge, Rückgängig und Abgleich im Hintergrund.
import { oeffneIdb, Speicher } from './speicher.js';
import { Sync } from './sync.js';
import { SUPABASE_URL, SUPABASE_SCHLUESSEL } from './konfig.js';
import * as Heute from './heute.js';
import * as Training from './training.js';
import * as Bloecke from './bloecke.js';
import * as Verlauf from './verlauf.js';
import * as Mehr from './mehr.js';
import * as Schmerz from './schmerz.js';
import { $, esc } from './helfer.js';

const sync = new Sync({ url: SUPABASE_URL, schluessel: SUPABASE_SCHLUESSEL });
const seiten = { heute: Heute, bloecke: Bloecke, verlauf: Verlauf, mehr: Mehr };
let undo = null, stand = '', laufend = null, uhr = 0, meldeUhr = 0, dlg = null, nachholen = false;

const app = {
  sync, speicher: null, tab: 'heute',
  ui: (() => { try { return JSON.parse(localStorage.getItem('kt-ui')) ?? {}; } catch { return {}; } })(),
  merkeUi() { localStorage.setItem('kt-ui', JSON.stringify(app.ui)); },
  oeffneTraining(id) { app.ui.training = id; app.merkeUi(); Training.wechsel(); app.zeige(); scrollTo(0, 0); },
  schliesseTraining() { app.ui.training = null; app.merkeUi(); app.zeige(); scrollTo(0, 0); },

  /** Zeichnet neu und behält Feld, Schreibmarke und Scrollstand. */
  zeige() {
    nachholen = false;
    const a = document.activeElement, k = a?.dataset?.k, oben = scrollY;
    let marke = null; try { marke = [a.selectionStart, a.selectionEnd]; } catch { /* Feld ohne Schreibmarke */ }
    $('#inhalt').innerHTML = (app.ui.training ? Training : seiten[app.tab]).seite();
    document.querySelectorAll('#tabs button').forEach((b) => (b.dataset.tab === app.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    if (k) { const n = $(`#inhalt [data-k="${CSS.escape(k)}"]`); n?.focus({ preventScroll: true }); try { if (marke?.[0] != null) n?.setSelectionRange(...marke); } catch { /* nicht nötig */ } }
    scrollTo(0, oben); zeigeSync();
  },
  /** Neues von außen: nicht mitten ins Tippen zeichnen. */
  zeigeSpaeter() { tippt() || $('#dialog').open ? nachholen = true : app.zeige(); },

  aendere(liste, text) {
    undo = app.speicher.aendere(liste);
    app.zeige();
    if (text) app.melde(text, !!undo); else $('#meldung').hidden = true;
  },
  /** Beim Tippen: speichern ohne neu zu zeichnen. Ein älteres Rückgängig wäre danach falsch. */
  still(liste) { if (app.speicher.aendere(liste) && undo) { undo = null; $('#meldung').hidden = true; } },
  melde(text, mitUndo = false) {
    const m = $('#meldung');
    m.innerHTML = `<span>${esc(text)}</span>${mitUndo ? '<button data-act="undo">Rückgängig</button>' : ''}`;
    m.hidden = false; clearTimeout(meldeUhr); meldeUhr = setTimeout(() => { m.hidden = true; }, mitUndo ? 7000 : 4000);
  },
  /** `speichern` gibt nichts zurück (fertig), einen Fehlertext oder 'offen'. */
  dialog(html, aktionen) {
    const d = $('#dialog'); dlg = aktionen;
    d.innerHTML = `<form novalidate>${html}</form>`;
    if (!d.open) d.showModal();
    d.scrollTop = 0; aktionen.aendern?.(dialogDaten());
  },
  async leere() { await app.speicher.leere(); Bloecke.vergiss(); Schmerz.vergiss(); undo = null; stand = ''; app.ui = {}; app.merkeUi(); kanal?.postMessage('leer'); },

  syncText: () => (!sync.eingerichtet || !sync.sitzung ? (stand === 'Neu anmelden' ? stand : 'Nur auf diesem Gerät') : stand || (app.speicher.offene().length ? 'Noch nicht in der Cloud' : 'In der Cloud gesichert')),
  /** Läuft nie doppelt; ein Aufruf während eines Laufs wartet und prüft danach selbst. */
  async gleicheAb({ laut = false } = {}) {
    clearTimeout(uhr);
    if (!sync.eingerichtet || !sync.sitzung) return;
    while (laufend) await laufend;
    laufend = (async () => {
      stand = 'Gleicht ab …'; zeigeSync();
      try {
        const e = await sync.abgleichen(app.speicher);
        stand = '';
        if (e.neu) { undo = null; app.speicher.kette.then(() => kanal?.postMessage('neu')).catch(() => {}); app.zeigeSpaeter(); }
        if (e.verworfen) app.melde(`${e.verworfen} Einträge vom Server passen nicht zu dieser App-Version. Lade die App neu.`);
        else if (laut) app.melde('Abgeglichen');
      } catch (e) {
        stand = e.art === 'netz' ? 'Offline, auf dem Gerät gesichert' : e.art === 'login' ? 'Neu anmelden' : 'Abgleich fehlgeschlagen';
        if (laut) app.melde(e.message);
        if (!e.art) console.error(e);
      }
    })();
    await laufend; laufend = null; zeigeSync();
    if (!stand && app.speicher.offene().length) spaeter();
  },
};
const zeigeSync = () => { $('#sync').textContent = app.syncText(); };
const spaeter = () => { clearTimeout(uhr); uhr = setTimeout(() => app.gleicheAb(), 1500); };
const tippt = () => { const a = document.activeElement; return !!a && $('#inhalt').contains(a) && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName); };
const dialogDaten = () => Object.fromEntries(new FormData($('#dialog form')));

async function dialogTut(name, el) {
  const d = $('#dialog'), aktiv = dlg;
  if (name === 'zu') return d.close();
  const knoepfe = d.querySelectorAll('button'); knoepfe.forEach((b) => { b.disabled = true; });
  let r;
  try { r = await aktiv[name](name === 'speichern' ? dialogDaten() : el); } catch (e) { console.error(e); r = 'Das hat nicht geklappt. Prüfe die Eingaben.'; }
  if (dlg !== aktiv) return;
  knoepfe.forEach((b) => { b.disabled = false; });
  if (r === 'offen') return;
  if (typeof r === 'string') { const f = $('.fehler[role=alert]', d); f.textContent = r; f.hidden = false; f.scrollIntoView({ block: 'nearest' }); } else d.close();
}
$('#dialog').addEventListener('submit', (e) => { e.preventDefault(); dialogTut('speichern'); });
$('#dialog').addEventListener('click', (e) => { const b = e.target.closest('[data-dialog]'); if (b) dialogTut(b.dataset.dialog, b); });
$('#dialog').addEventListener('input', () => dlg.aendern?.(dialogDaten()));
$('#dialog').addEventListener('close', () => { $('#dialog').innerHTML = ''; if (nachholen) app.zeigeSpaeter(); });

const aktionen = {
  ...Heute.aktionen, ...Training.aktionen, ...Bloecke.aktionen, ...Verlauf.aktionen, ...Mehr.aktionen, ...Schmerz.aktionen,
  tab: (d) => { app.tab = d.tab; app.ui.training = null; app.merkeUi(); app.zeige(); scrollTo(0, 0); },
  undo: () => { const z = undo; undo = null; if (z) { z(); app.zeige(); app.melde('Rückgängig gemacht'); } },
  syncknopf: () => (sync.sitzung ? app.gleicheAb({ laut: true }) : aktionen.tab({ tab: 'mehr' })),
};
document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (el) aktionen[el.dataset.act](el.dataset, el, e); });
const bereich = () => (app.ui.training ? Training : seiten[app.tab]);
$('#inhalt').addEventListener('input', (e) => bereich().eingabeGeaendert?.(e.target));
$('#inhalt').addEventListener('change', (e) => bereich().auswahlGeaendert?.(e.target));
// Vorausgefülltes beim Antippen markieren, damit Tippen es ersetzt
$('#inhalt').addEventListener('focusin', (e) => { if (e.target.dataset.f) setTimeout(() => { if (document.activeElement === e.target) e.target.select(); }); });
$('#inhalt').addEventListener('focusout', () => setTimeout(() => { if (nachholen) app.zeigeSpaeter(); }, 400));
$('#datei').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) Mehr.importiere(f); e.target.value = ''; });

/* Mehrere Fenster desselben Browsers auf einem Stand halten */
const kanal = 'BroadcastChannel' in window ? new BroadcastChannel('krafttraining') : null;
if (kanal) kanal.onmessage = async (e) => { if (e.data === 'leer') return location.reload(); await app.speicher.nachladen(); app.zeigeSpaeter(); };

try {
  app.speicher = await new Speicher(await oeffneIdb('kt-daten')).lade();
} catch (e) {
  $('#inhalt').textContent = 'Der Browser lässt kein Speichern zu (vielleicht ein privates Fenster). Öffne die App in einem normalen Fenster.';
  throw e;
}
app.speicher.beiAenderung = () => { zeigeSync(); app.speicher.kette.then(() => kanal?.postMessage('neu')).catch(() => {}); spaeter(); };
app.speicher.beiFehler = (e) => { console.error(e); app.melde('Speichern auf diesem Gerät ist fehlgeschlagen. Sichere deine Daten unter Mehr.'); };
for (const s of [Schmerz, Heute, Training, Bloecke, Verlauf, Mehr]) s.start(app);
app.zeige();
app.gleicheAb();
let breite = innerWidth;
addEventListener('resize', () => { if (innerWidth !== breite) { breite = innerWidth; if (app.tab === 'verlauf') app.zeigeSpaeter(); } });
addEventListener('online', () => app.gleicheAb());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { app.zeigeSpaeter(); app.gleicheAb(); } });
setInterval(() => { if (document.visibilityState === 'visible') app.gleicheAb(); }, 60000);
navigator.storage?.persist?.();

const lokal = ['localhost', '127.0.0.1'].includes(location.hostname) && !location.search.includes('sw');
if ('serviceWorker' in navigator && !lokal) {
  const vorher = navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (vorher) app.melde('Neue Version geladen. Öffne die App noch einmal, um sie zu nutzen.'); });
}
