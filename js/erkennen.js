// Liest einen Trainingsblock aus frei geschriebenem Text. Unsicheres bekommt einen Hinweis, geraten wird nie still.
import { ausTeilen } from './datum.js';

const R = '(\\d+)(?:\\s*-\\s*(\\d+))?';
const W = '(sekunden|seconds|secs?|sek|s|"|″|minuten|min|sätze|saetze|sets?|wiederholungen|wdh|reps?)';
const NACH = '(?!\\p{L})\\.?';
const SCHEMA = new RegExp(`(?<![\\d.,\\p{L}-])${R}\\s*(?:${W}${NACH})?\\s*x\\s*${R}(?!\\d)\\s*(?:${W}${NACH})?`, 'iu');
const SAETZE = new RegExp(`(?<![\\d.,\\p{L}-])(\\d+)\\s*(?:sätze|saetze|sets?)\\s*(?:à|a|of|mit|von|zu|je)?\\s*${R}(?!\\d)\\s*(?:${W}${NACH})?`, 'iu');
const NUR_BEREICH = new RegExp(`(?<![\\d.,\\p{L}-])(\\d+)\\s*-\\s*(\\d+)(?!\\d)\\s*(?:${W}${NACH})?`, 'iu');
const SEK = /^(s|sek|secs?|sekunden|seconds|"|″)$/i, MIN = /^min(uten)?$/i, SATZ = /^(s[äa]e?tze|sets?)$/i;
const DATUM = /(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{4}|\d{2})?)?\s*(?:-|bis)\s*(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{4}|\d{2})?)?(?!\d)/i;
const POS = /^([A-VX-Z])\s?(\d{1,2})(?:\s*[:.)]\s*|\s+)(.+)$/i;
const WARM = /^(?:warm-?\s?up|aufwärmen|w)\d?(?:\s*[:.)]\s*|\s+)(.+)$/i;
const SL = /(^|[\s,;(])SL(?=$|[\s,;)])/i;
const JE_SEITE = /\s*,?\s*\(?\b(?:je|pro|per|each)\s+(?:seite|bein|arm|side|leg)\)?/i;
const EINSEITIG_WORT = /einbeinig|einarmig|unilateral|single[- ](?:leg|arm)/i;
const MEIST_EINSEITIG = /split\s?squat|b[- ]?stance|copenhagen|lunge|ausfallschritt|step[- ]?up|bulgar|pistol/i;
const HALTEN = /\biso\b|isometr|\bhalten\b|\bhold\b|plank|unterarmstütz|wall\s?sit/i;
const EIGENGEWICHT = /\bdips?\b|roll\s?-?outs?|klimmz|pull-?\s?ups?|chin-?\s?ups?|push-?\s?ups?|liegest|copenhagen|crunch|sit-?ups?|nordic/i;

/** Heutiges Jahr ergänzen: der nächste Zeitraum, der noch nicht vorbei ist. */
function zeitraum(m, heute) {
  const [t1, m1, t2, m2] = [m[1], m[2], m[4], m[5]].map(Number);
  const jahr = (x) => (x ? (x.length === 2 ? 2000 + +x : +x) : null);
  let a = jahr(m[3]), b = jahr(m[6]);
  const ueber = m2 * 100 + t2 < m1 * 100 + t1 ? 1 : 0, geraten = a === null && b === null;
  if (geraten) { a = +heute.slice(0, 4); if (`${a + ueber}-${String(m2).padStart(2, '0')}-${String(t2).padStart(2, '0')}` < heute) a++; }
  a ??= b - ueber; b ??= a + ueber;
  const von = ausTeilen(a, m1, t1), bis = ausTeilen(b, m2, t2);
  let hinweis = '';
  if (!von || !bis) hinweis = 'Dieses Datum gibt es nicht. Bitte prüfen.';
  else if (geraten) hinweis = `Jahr fehlt im Text, angenommen: ${a === b ? a : `${a}/${b}`}`;
  return { von: von ?? '', bis: bis ?? '', hinweis };
}

/** Findet Sätze und Wiederholungen bzw. Zeit. Gibt auch den Text ohne dieses Stück zurück. */
export function liesSchema(text) {
  let m = SCHEMA.exec(text), a, b, ea, eb, hinweis = '';
  if (m) {
    [a, ea, b, eb] = [[+m[1], m[2] ? +m[2] : null], m[3] ?? '', [+m[4], m[5] ? +m[5] : null], m[6] ?? ''];
    const zeitA = SEK.test(ea) || MIN.test(ea), zeitB = SEK.test(eb) || MIN.test(eb);
    let tausch = false;
    if (SATZ.test(ea) || zeitB) tausch = false;
    else if (SATZ.test(eb) || zeitA) tausch = true;
    else if (a[1] !== null && b[1] === null) tausch = true;
    else if (a[1] === null && b[1] === null && a[0] > b[0]) {
      tausch = a[0] > 6;
      const [s, w] = tausch ? [b[0], a[0]] : [a[0], b[0]];
      hinweis = `„${m[0].trim()}“ ist mehrdeutig, gelesen als ${s} Sätze × ${w}`;
    }
    if (tausch) [a, b, ea, eb] = [b, a, eb, ea];
  } else if ((m = SAETZE.exec(text))) {
    a = [+m[1], null]; b = [+m[2], m[3] ? +m[3] : null]; eb = m[4] ?? '';
  } else if ((m = NUR_BEREICH.exec(text))) {
    a = [null, null]; b = [+m[1], +m[2]]; eb = m[3] ?? ''; hinweis = 'Zahl der Sätze nicht gefunden';
  } else return { rest: text, saetze: null, min: null, max: null, zeit: false, hinweis: 'Sätze und Wiederholungen nicht gefunden' };

  if (a[1] !== null) { hinweis = `„${a[0]}-${a[1]} Sätze“, übernommen sind ${a[1]}`; a = [a[1], null]; }
  let zeit = SEK.test(eb) || MIN.test(eb), [min, max] = [b[0], b[1] ?? b[0]];
  if (MIN.test(eb)) { min *= 60; max *= 60; }
  if (max < min) [min, max] = [max, min];
  const wdh = /^(wdh|wied|rep)/i.test(eb);
  if (!zeit && !wdh && b[1] === null && min >= 30) { zeit = true; hinweis ||= `${min} ohne Einheit, gelesen als Sekunden`; }
  if (a[0] !== null && a[0] > 10) hinweis ||= `${a[0]} Sätze sind ungewöhnlich viele`;
  const rest = `${text.slice(0, m.index)} \u0001 ${text.slice(m.index + m[0].length)}`;
  if (SCHEMA.test(rest)) hinweis ||= 'Mehrere Satzangaben in der Zeile, übernommen ist die erste';
  return { rest, saetze: a[0], min, max, zeit, ohneEinheit: !zeit && !wdh, hinweis };
}

function uebung(pos, text) {
  const h = {}, s = liesSchema(text);
  if (s.hinweis) h.schema = s.hinweis;
  let name = s.rest, einseitig = SL.test(name) || EINSEITIG_WORT.test(name) || JE_SEITE.test(name);
  name = name.replace(JE_SEITE, ' ').replace(/\s*,?\s*\bSL\s*$/i, '').replace(/\s*,?\s*\bSL\s*(?=\u0001)/i, ' ');
  name = name.replace(/\u0001/g, ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:.\-–]+|[\s,;:\-–]+$/g, '');
  let zeit = s.zeit;
  if (HALTEN.test(name) && s.ohneEinheit && s.min !== null) { zeit = true; h.schema ??= 'Halteübung erkannt, Zahl gelesen als Sekunden'; }
  if (!einseitig && MEIST_EINSEITIG.test(name)) { einseitig = true; h.einseitig = 'Meist einseitig, steht aber nicht im Text'; }
  if (!name) h.name = 'Kein Übungsname gefunden';
  const mess = zeit ? 'zeit' : EIGENGEWICHT.test(name) ? 'wdh' : 'last';
  if (mess === 'wdh') h.mess = 'Vermutlich mit Körpergewicht';
  return { pos, name, saetze: s.saetze, min: s.min, max: s.max, mess, einseitig, warmup: false, hinweise: h };
}

/** Text → { name, einheiten: [{ name, von, bis, zeilen, hinweise }], unerkannt: [Zeilen] } */
export function erkenne(text, heute) {
  const zeilen = String(text).normalize('NFC').split(/\r?\n/).map((roh) => roh
    .replace(/[\u00a0\t]/g, ' ').replace(/[–—−]/g, '-').replace(/×/g, 'x').replace(/^\s*(?:[*•·]|-(?=\s))\s*/, '').replace(/\*\*/g, '')
    .replace(/(\d)\s*\*\s*(?=\d)/g, '$1x').trim());
  const einheiten = [], unerkannt = [];
  let akt = null, leerDavor = true;
  const neu = (name, hinweis) => { akt = { name, von: '', bis: '', zeilen: [], hinweise: hinweis ? { name: hinweis } : {} }; einheiten.push(akt); };
  const setzeDatum = (m) => { const z = zeitraum(m, heute); akt.von = z.von; akt.bis = z.bis; delete akt.hinweise.zeit; if (z.hinweis) akt.hinweise.zeit = z.hinweis; };
  const freiePos = () => { const b = akt.zeilen.filter((z) => !z.warmup).map((z) => z.pos[0]).sort().at(-1); return `${b ? String.fromCharCode(Math.min(90, b.charCodeAt(0) + 1)) : 'A'}1`; };

  zeilen.forEach((z, i) => {
    if (!z) { leerDavor = true; return; }
    const folgende = zeilen.slice(i + 1).find(Boolean) ?? '';
    const warm = WARM.exec(z), pos = POS.exec(z), datum = DATUM.exec(z);
    if (warm) { if (!akt) neu('Einheit 1', 'Kein Name im Text'); akt.zeilen.push({ pos: 'W', name: warm[1].replace(/\s+/g, ' '), saetze: null, min: null, max: null, mess: 'last', einseitig: false, warmup: true, hinweise: {} }); }
    else if (pos) { if (!akt) neu('Einheit 1', 'Kein Name im Text'); akt.zeilen.push(uebung(pos[1].toUpperCase() + +pos[2], pos[3])); }
    else if (datum) {
      const name = z.replace(datum[0], ' ').replace(/\(\s*\)/g, ' ').replace(/^[\s:,;-]+|[\s:,;-]+$/g, '').replace(/\s+/g, ' ');
      if (name || !akt || akt.zeilen.length) neu(name || `Einheit ${einheiten.length + 1}`, name ? '' : 'Kein Name im Text');
      setzeDatum(datum);
    } else if (SCHEMA.test(z) || SAETZE.test(z)) {
      if (!akt) neu('Einheit 1', 'Kein Name im Text');
      const u = uebung(freiePos(), z); u.hinweise.pos = 'Reihenfolge fehlt im Text, angehängt'; akt.zeilen.push(u);
    } else if (leerDavor || DATUM.test(folgende) || WARM.test(folgende) || /^A\s?1\b/i.test(folgende)) neu(z.replace(/:$/, ''));
    else unerkannt.push(z);
    leerDavor = false;
  });

  // Eine Überschrift ohne Übungen vor den Einheiten ist der Name des Blocks.
  let name = '', dach = null;
  if (einheiten.length > 1 && !einheiten[0].zeilen.length) { dach = einheiten.shift(); name = dach.name; }
  for (const e of einheiten) {
    if (!e.von && dach?.von) { e.von = dach.von; e.bis = dach.bis; if (dach.hinweise.zeit) e.hinweise.zeit = dach.hinweise.zeit; }
    if (!e.von && !e.hinweise.zeit) e.hinweise.zeit = 'Kein Zeitraum im Text';
    else if (e.von && e.bis && e.bis < e.von) e.hinweise.zeit = 'Das Ende liegt vor dem Start';
    const da = new Set();
    for (const z of e.zeilen) { if (!z.warmup && da.has(z.pos)) z.hinweise.pos = `${z.pos} kommt doppelt vor`; da.add(z.pos); }
  }
  return { name, einheiten, unerkannt };
}
