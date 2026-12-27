// Übungen, Konto und Sicherung.
import { $, esc, wahl, fuss, lies, zahl, gibDatei } from './helfer.js';
import { MESS } from './modell.js';
import { heuteIso } from './datum.js';
import { SyncFehler } from './sync.js';
import { regionenKarte } from './schmerz.js';
import { grenzen, STANDARD, SCHRITT, EINSTELLUNGEN } from './progression.js';
import { csv } from './export.js';
import { alleUebungen, paare, finde, suche, roh } from './uebungen.js';

let app, sp, sync;
export const start = (a) => { app = a; sp = a.speicher; sync = a.sync; };

export function seite() {
  const u = alleUebungen(sp), p = paare(u);
  return `<h1>Mehr</h1>
  <section class="karte"><h2>Konto und Cloud</h2>${konto()}</section>
  <section class="karte"><h2>Sicherung und Export</h2><p class="klein leise">Die Dateien enthalten deine Daten im Klartext. Bewahre sie geschützt auf. Die CSV-Datei ist für Excel oder Numbers und lässt sich nicht wieder einspielen.</p><div class="reihe"><button data-act="sichere">Alles sichern</button><button data-act="importwahl">Sicherung einspielen</button><button data-act="csv">Trainings als CSV</button></div></section>
  ${p.length ? `<section class="karte"><h2>Dieselbe Übung?</h2><p class="klein leise">Diese Namen ähneln sich. Zusammengeführte Übungen haben einen gemeinsamen Verlauf.</p>${p.map(([a, b]) => `<div class="zeile"><p>„${esc(a.name)}“ und „${esc(b.name)}“</p><div class="reihe"><button data-act="fuehreZusammen" data-a="${a.id}" data-b="${b.id}">Zusammenführen</button><button data-act="nichtGleich" data-a="${a.id}" data-b="${b.id}">Verschieden</button></div></div>`).join('')}</section>` : ''}
  ${regionenKarte()}
  ${steigerung()}
  <section class="karte"><h2>Übungen</h2>${u.length ? `<ul class="liste">${u.map((x) => `<li><span class="text-zeile">${esc(x.name)}<br><small class="leise">${MESS[x.mess]}${x.einseitig ? ', links/rechts' : ''}<br>${x.schritt === 0 ? 'Keine Steigerungsvorschläge' : `Steigerung ${zahl(x.schritt ?? SCHRITT)} kg`}${(x.regionen ?? []).some((r) => sp.hole(r)) ? `, Schmerz: ${x.regionen.map((r) => sp.hole(r)?.name).filter(Boolean).map(esc).join(', ')}` : ''}${x.frueher.length ? `<br>enthält ${x.frueher.map((f) => esc(f.name)).join(', ')}` : ''}</small></span><button data-act="uebung" data-id="${x.id}">Ändern</button></li>`).join('')}</ul>` : '<p class="leise">Übungen entstehen beim Anlegen eines Blocks.</p>'}</section>`;
}
function konto() {
  if (!sync.eingerichtet) return '<p>Die Cloud ist noch nicht eingerichtet. Deine Daten liegen nur auf diesem Gerät.</p>';
  const s = sync.sitzung;
  if (!s) return '<p>Nicht angemeldet. Deine Daten liegen nur auf diesem Gerät.</p><button class="haupt breit" data-act="anmelden">Anmelden</button>';
  return `<p>Angemeldet als ${esc(s.email)}.<br><span class="leise">${esc(app.syncText())}</span></p><div class="reihe"><button data-act="abgleich">Jetzt abgleichen</button><button data-act="abmelden">Abmelden</button></div>`;
}

function steigerung() {
  const g = grenzen(sp);
  return `<section class="karte"><h2>Steigerungsvorschläge</h2><p>Mehr Last schlägt die App vor, wenn alle Sätze das obere Ende des Bereichs erreichen. Statt des Vorschlags kommt ein Hinweis ab RPE ${zahl(g.rpe)} oder Schmerz ${g.schmerz} am Folgetag.</p>
    <p class="klein leise">Die Schrittweite und die Schmerzregionen legst du je Übung fest, weiter unten bei „Ändern“.</p><div><button data-act="grenzen">Schwellen ändern</button></div></section>`;
}
function grenzenDialog() {
  const g = grenzen(sp), stufen = Array.from({ length: 19 }, (_, i) => String(1 + i / 2));
  app.dialog(`<h2>Schwellen ändern</h2><label>Hinweis ab RPE <select name="rpe">${wahl(stufen.map((x) => [x, zahl(+x)]), String(g.rpe))}</select></label>
    <p class="klein leise">Startwert ${STANDARD.rpe}: Bei RPE 9 bleibt höchstens eine Wiederholung in Reserve. Mehr Last würde den Zielbereich wahrscheinlich verfehlen.</p>
    <label>Hinweis ab Schmerz <select name="schmerz">${wahl(Array.from({ length: 10 }, (_, i) => [String(i + 1), String(i + 1)]), String(g.schmerz))}</select></label>
    <p class="klein leise">Startwert ${STANDARD.schmerz}: Werte von 1 bis 3 gelten als leichter Schmerz, ab 4 beginnt der mittlere Bereich. Hat dir jemand medizinisch andere Grenzen genannt, nimm diese.</p>${fuss('Speichern')}`, {
    speichern(d) { app.aendere([{ id: EINSTELLUNGEN, typ: 'einstellung', daten: { rpe: +d.rpe, schmerz: +d.schmerz } }], 'Schwellen geändert'); },
  });
}

function uebungDialog({ id }) {
  const alle = alleUebungen(sp), x = alle.find((u) => u.id === id), andere = alle.filter((u) => u.id !== id);
  const benutzt = sp.alle('protokoll').some((p) => p.uebung && p.saetze.length && finde(sp, p.uebung)?.id === id);
  const reg = [...sp.alle('region')].filter((r) => !r.archiv || x.regionen?.includes(r.id)).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  // Sekunden und Wiederholungen lassen sich nicht umdeuten, deshalb nur innerhalb derselben Art wechseln
  const arten = Object.entries(MESS).filter(([k]) => !benutzt || (k === 'zeit') === (x.mess === 'zeit'));
  app.dialog(`<h2>Übung ändern</h2><label>Name <input name="name" maxlength="120" value="${esc(x.name)}"></label>
    <label>Erfassung <select name="mess">${wahl(arten, x.mess)}</select></label>
    <label class="haken"><input type="checkbox" name="einseitig"${x.einseitig ? ' checked' : ''}>Links und rechts getrennt</label>
    ${benutzt ? '<p class="klein leise">Schon erfasste Sätze bleiben, wie sie sind.</p>' : ''}
    <label>Schrittweite in kg${x.einseitig ? ' je Seite' : ''} <input name="schritt" inputmode="decimal" maxlength="6" value="${zahl(x.schritt ?? SCHRITT)}"></label><p class="klein leise">So viel mehr Last schlägt die App vor. 0 = keine Vorschläge.</p>
    ${reg.length ? `<fieldset class="auswahl"><legend>Schmerz in diesen Regionen bremst die Steigerung</legend>${reg.map((r) => `<label class="haken"><input type="checkbox" name="region ${r.id}"${x.regionen?.includes(r.id) ? ' checked' : ''}>${esc(r.name)}</label>`).join('')}<p class="klein leise">Ohne Auswahl zählt jede Region.</p></fieldset>` : ''}
    ${andere.length ? `<label>Zusammenführen mit <select name="ziel">${wahl([['', 'Nicht zusammenführen'], ...andere.map((u) => [u.id, u.name])], '')}</select></label>` : ''}
    ${x.frueher.map((f) => `<div class="reihe"><span class="klein">Enthält „${esc(f.name)}“</span><button type="button" data-dialog="trenne" data-id="${f.id}">Trennen</button></div>`).join('')}${fuss('Speichern')}`, {
    speichern(d) {
      const name = d.name.trim().replace(/\s+/g, ' ');
      if (!name) return 'Bitte einen Namen eingeben.';
      if (d.ziel) return zusammen(d.ziel, id);
      if (suche(andere, name).genau) return `„${name}“ gibt es schon. Du kannst die beiden zusammenführen.`;
      const schritt = lies(d.schritt) ?? SCHRITT;
      if (Number.isNaN(schritt) || schritt > 100) return 'Die Schrittweite ist keine gültige Zahl von 0 bis 100.';
      app.aendere([roh(sp, id, { name, mess: d.mess, einseitig: d.einseitig === 'on', schritt, regionen: reg.filter((r) => d[`region ${r.id}`] === 'on').map((r) => r.id) })], 'Übung geändert');
    },
    trenne(el) { app.aendere([roh(sp, el.dataset.id, { ziel: null })], 'Wieder getrennt'); },
  });
}
/** `weg` geht in `ziel` auf. Umkehrbar, weil nur ein Verweis gesetzt wird. */
function zusammen(ziel, weg) {
  const [a, b] = [finde(sp, ziel), finde(sp, weg)];
  if ((a.mess === 'zeit') !== (b.mess === 'zeit')) { const t = 'Eine der Übungen wird nach Zeit erfasst, die andere nach Wiederholungen. Das passt nicht in eine Kurve.'; app.melde(t); return t; }
  if (a.einseitig !== b.einseitig && !confirm(`Nur eine der beiden wird links und rechts getrennt erfasst. Danach gilt die Einstellung von „${a.name}“. Zusammenführen?`)) return 'offen';
  app.aendere([roh(sp, b.id, { ziel: a.id })], `Zusammengeführt als „${a.name}“`);
}

function anmelden() {
  app.dialog(`<h2>Anmelden</h2><label>E-Mail <input type="email" name="email" autocomplete="username"></label><label>Passwort <input type="password" name="passwort" autocomplete="current-password"></label>${fuss('Anmelden')}`, {
    async speichern(d) {
      try {
        await sync.anmelden(d.email.trim(), d.passwort);
        const k = sync.sitzung.konto, alt = localStorage.getItem('kt-konto');
        if (alt && alt !== k) {
          if (!confirm('Auf diesem Gerät liegen Daten eines anderen Kontos. Sie werden hier entfernt, nicht abgeglichene Änderungen gehen verloren. Fortfahren?')) { await sync.abmelden(); return 'Anmeldung abgebrochen.'; }
          await app.leere();
        }
        localStorage.setItem('kt-konto', k);
        app.zeige(); app.gleicheAb({ laut: true });
      } catch (e) { if (!(e instanceof SyncFehler)) throw e; return e.message; }
    },
  });
}
async function abmelden() {
  await app.gleicheAb();
  if (!confirm(sp.offene().length ? 'Einige Änderungen sind noch nicht in der Cloud und gehen beim Abmelden verloren. Trotzdem abmelden und alles von diesem Gerät entfernen?' : 'Abmelden und die Daten von diesem Gerät entfernen? In der Cloud bleiben sie erhalten.')) return;
  await sync.abmelden(); await app.leere(); localStorage.removeItem('kt-konto'); app.zeige();
}

async function sichere() {
  if (await gibDatei(`krafttraining-${heuteIso()}.json`, JSON.stringify(sp.export(), null, 1), 'application/json')) app.melde('Sicherung erstellt');
}
async function alsCsv() {
  if (!sp.alle('training').length) return app.melde('Es gibt noch keine Trainings.');
  if (await gibDatei(`krafttraining-${heuteIso()}.csv`, csv(sp), 'text/csv')) app.melde('CSV-Datei erstellt');
}
export async function importiere(datei) {
  let r = null;
  try { r = JSON.parse(await datei.text()); } catch { /* keine JSON-Datei */ }
  const e = sp.pruefeImport(r);
  if (!e) return app.melde('Diese Datei ist keine Sicherung der Krafttrainings-App.');
  app.dialog(`<h2>Sicherung einspielen</h2><p>${esc(datei.name)}</p><ul><li>${e.neu} neue Einträge</li><li>${e.ersetzt} vorhandene werden durch die Datei ersetzt</li><li>${e.gleich} sind schon gleich</li>${e.ungueltig ? `<li class="fehler">${e.ungueltig} ungültige werden ausgelassen</li>` : ''}</ul>${fuss('Einspielen')}`, {
    speichern() { e.liste.length ? app.aendere(e.liste, `${e.liste.length} Einträge eingespielt`) : app.melde('Nichts zu übernehmen'); },
  });
}

export const aktionen = {
  uebung: uebungDialog, grenzen: grenzenDialog, csv: alsCsv, anmelden, abmelden, sichere, abgleich: () => app.gleicheAb({ laut: true }), importwahl: () => $('#datei').click(),
  fuehreZusammen({ a, b }) {
    const [x, y] = [finde(sp, a), finde(sp, b)];
    app.dialog(`<h2>Zusammenführen</h2><label>Dieser Name bleibt <select name="ziel">${wahl([[a, x.name], [b, y.name]], a)}</select></label><p class="klein leise">Du kannst das später wieder trennen.</p>${fuss('Zusammenführen')}`, { speichern: (d) => zusammen(d.ziel, d.ziel === a ? b : a) });
  },
  nichtGleich({ a, b }) { app.aendere([roh(sp, a, { nichtGleich: [...(sp.hole(a).nichtGleich ?? []), b] })], 'Bleiben getrennt'); },
};
