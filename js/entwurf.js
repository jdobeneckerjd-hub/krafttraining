// Block-Entwurf: aus Text oder einem vorhandenen Block, prüfen, speichern.
import { erkenne } from './erkennen.js';
import { alleUebungen, suche, gleicherName, finde } from './uebungen.js';
import { posOrdnung } from './logik.js';
import { neueId } from './modell.js';
import { gueltig, plusTage, tageZwischen } from './datum.js';
import { lies } from './helfer.js';

const s = (x) => (x === null || x === undefined ? '' : String(x));
export const leereZeile = (pos = '') => ({ id: neueId('z'), pos, name: '', uebung: '', saetze: '', min: '', max: '', mess: 'last', einseitig: false, warmup: false, hinweise: {} });
export const leereEinheit = () => ({ id: null, name: '', von: '', bis: '', hinweise: {}, zeilen: [leereZeile('A1')] });
export const leer = () => ({ block: null, name: '', einheiten: [leereEinheit()], unerkannt: [] });

export function ausText(sp, text, heute) {
  const e = erkenne(text, heute), db = alleUebungen(sp);
  return {
    block: null, name: e.name, unerkannt: e.unerkannt,
    einheiten: e.einheiten.map((x) => ({ ...x, id: null, zeilen: x.zeilen.map((z) => {
      const n = { ...z, id: neueId('z'), uebung: '', saetze: s(z.saetze), min: s(z.min), max: s(z.max) };
      return n.warmup || !n.name ? n : ordneZu(n, db);
    }) })),
  };
}
/** Gleicher Name: vorhandene Übung. Ähnlicher Name: nur ein Hinweis. */
function ordneZu(z, db) {
  const { genau, aehnlich } = suche(db, z.name);
  if (genau) {
    const h = { ...z.hinweise }; delete h.mess; delete h.einseitig;
    if ((genau.mess === 'zeit') !== (z.mess === 'zeit')) h.schema = `In deiner Datenbank wird „${genau.name}“ ${genau.mess === 'zeit' ? 'nach Zeit' : 'nach Wiederholungen'} erfasst`;
    return { ...z, uebung: genau.id, mess: genau.mess, einseitig: genau.einseitig, hinweise: h };
  }
  return aehnlich.length ? { ...z, hinweise: { ...z.hinweise, uebung: `Ähnlich vorhanden: ${aehnlich.slice(0, 3).map((u) => `„${u.name}“`).join(', ')}. Dieselbe Übung? Dann unten auswählen.` } } : z;
}

export function ausBlock(sp, id) {
  const b = sp.hole(id);
  return {
    block: id, name: b.name, unerkannt: [],
    einheiten: einheitenVon(sp, id).map((e) => ({ id: e.id, name: e.name, von: e.von, bis: e.bis, hinweise: {}, zeilen: [...e.zeilen].sort(posOrdnung).map((z) => {
      const u = z.uebung ? finde(sp, z.uebung) : null;
      return { id: z.id, pos: z.pos, name: u ? u.name : z.text, uebung: u?.id ?? '', saetze: s(z.saetze), min: s(z.min), max: s(z.max), mess: u?.mess ?? 'last', einseitig: !!u?.einseitig, warmup: !u, hinweise: {} };
    }) })),
  };
}
/** Kopie als neuer Entwurf. Sie beginnt am Tag nach dem Original, frühestens heute; Dauer und Versatz der Einheiten bleiben. */
export function ausKopie(sp, id, heute) {
  const en = ausBlock(sp, id), b = sp.hole(id), danach = plusTage(b.bis, 1), versatz = tageZwischen(b.von, danach < heute ? heute : danach);
  const nr = b.name.match(/^(.*\D)(\d{1,2})$/);
  return {
    ...en, block: null, kopie: true,
    name: /^Block ab [\d.]+$/.test(b.name) ? '' : nr ? `${nr[1]}${+nr[2] + 1}` : `${b.name.slice(0, 110)} (Kopie)`,
    einheiten: en.einheiten.map((e) => ({ ...e, id: null, von: plusTage(e.von, versatz), bis: plusTage(e.bis, versatz), hinweise: { zeit: 'Zeitraum verschoben, bitte prüfen' }, zeilen: e.zeilen.map((z) => ({ ...z, id: neueId('z') })) })),
  };
}
export const einheitenVon = (sp, block) => sp.alle('einheit').filter((e) => e.block === block).sort((a, b) => a.rang - b.rang);
export const offeneHinweise = (en) => en.unerkannt.length + en.einheiten.reduce((n, e) => n + Object.keys(e.hinweise).length + e.zeilen.reduce((m, z) => m + Object.keys(z.hinweise).length, 0), 0);

/** Prüft den Entwurf und macht daraus Datensätze: { fehler: [Texte] } oder { block, liste }. */
export function zuDatensaetzen(sp, en) {
  const fehler = [], liste = [], neue = [], db = alleUebungen(sp), block = en.block ?? neueId('b');
  if (!en.einheiten.length) fehler.push('Der Block braucht mindestens eine Einheit.');
  const einheiten = en.einheiten.map((e, rang) => {
    const wo = e.name.trim() || `Einheit ${rang + 1}`, da = new Set();
    if (!e.name.trim()) fehler.push(`${wo}: Name fehlt.`);
    if (!gueltig(e.von) || !gueltig(e.bis)) fehler.push(`${wo}: Start- oder Enddatum fehlt.`);
    else if (e.bis < e.von) fehler.push(`${wo}: Das Ende liegt vor dem Start.`);
    if (!e.zeilen.some((z) => !z.warmup)) fehler.push(`${wo}: Es fehlt eine Übung.`);
    const zeilen = e.zeilen.map((z) => {
      const pos = z.warmup ? 'W' : z.pos.trim().toUpperCase(), name = z.name.trim().replace(/\s+/g, ' '), ort = `${wo}, ${pos || name || 'neue Zeile'}`;
      if (z.warmup) { if (!name) fehler.push(`${ort}: Text fehlt.`); return { id: z.id, pos, uebung: null, text: name }; }
      if (!/^[A-VX-Z]\d{1,2}$/.test(pos)) fehler.push(`${ort}: Reihenfolge bitte als Buchstabe und Zahl, z. B. A1.`);
      else if (da.has(pos)) fehler.push(`${ort}: ${pos} kommt doppelt vor.`);
      da.add(pos);
      const saetze = lies(z.saetze), min = lies(z.min), max = lies(z.max) ?? min;
      const ganz = (x, o) => Number.isInteger(x) && x >= 1 && x <= o;
      if (!ganz(saetze, 20)) fehler.push(`${ort}: Sätze bitte von 1 bis 20.`);
      if (!ganz(min, 3600) || !ganz(max, 3600)) fehler.push(`${ort}: ${z.mess === 'zeit' ? 'Haltezeit' : 'Wiederholungen'} fehlt oder ist ungültig.`);
      else if (max < min) fehler.push(`${ort}: Der Bereich ist verdreht.`);
      let uebung = z.uebung;
      if (!uebung) {
        const vorhanden = suche(db, name).genau, schon = neue.find((n) => gleicherName(n.daten.name, name));
        if (!name) fehler.push(`${ort}: Übungsname fehlt.`);
        else if (vorhanden) fehler.push(`${ort}: „${name}“ gibt es schon. Bitte in der Liste auswählen.`);
        else if (schon) { uebung = schon.id; if (schon.daten.mess !== z.mess || schon.daten.einseitig !== z.einseitig) fehler.push(`${ort}: „${name}“ kommt zweimal vor, aber mit verschiedenen Angaben.`); }
        else { uebung = neueId('u'); neue.push({ id: uebung, typ: 'uebung', daten: { name, mess: z.mess, einseitig: z.einseitig } }); }
      }
      return { id: z.id, pos, uebung, saetze, min, max };
    });
    return { id: e.id ?? neueId('e'), typ: 'einheit', daten: { block, name: e.name.trim(), von: e.von, bis: e.bis, rang, zeilen: zeilen.sort(posOrdnung) } };
  });
  if (fehler.length) return { fehler };
  const von = einheiten.map((e) => e.daten.von).sort()[0], bis = einheiten.map((e) => e.daten.bis).sort().at(-1);
  liste.push(...neue, { id: block, typ: 'block', daten: { name: en.name.trim() || `Block ab ${von.split('-').reverse().join('.')}`, von, bis } }, ...einheiten);
  if (en.block) for (const alt of einheitenVon(sp, en.block)) if (!einheiten.some((e) => e.id === alt.id)) liste.push({ id: alt.id, loesche: true });
  // Gleichnamige Einheit im selben Zeitraum: erlaubt, aber meist ein Versehen
  const doppelt = einheiten.flatMap(({ id, daten: d }) => sp.alle('einheit').filter((x) => x.id !== id && x.block !== block && gleicherName(x.name, d.name) && x.von <= d.bis && x.bis >= d.von).map((x) => `„${d.name}“ überschneidet sich mit „${sp.hole(x.block)?.name ?? x.name}“.`));
  return { block, liste, warnungen: [...new Set(doppelt)] };
}
