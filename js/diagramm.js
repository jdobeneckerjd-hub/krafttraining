// Zeichnet ein Liniendiagramm über der Zeit als SVG.
import { zahl } from './helfer.js';
import { zeige } from './datum.js';

const H = 146, OBEN = 12, UNTEN = 22, LINKS = 44, RECHTS = 22;
export const FARBE = { b: 'var(--reihe-b)', l: 'var(--reihe-l)', r: 'var(--reihe-r)' };
const tag = (iso) => Date.parse(iso + 'T00:00:00Z') / 864e5;

/** Runde Skalenwerte, die alle Daten einschließen. */
export function skala(min, max) {
  if (min === max) { const p = Math.max(1, max * 0.05); min = Math.max(0, min - p); max += p; }
  const roh = (max - min) / 3, zehn = 10 ** Math.floor(Math.log10(roh)), schritt = [1, 2, 2.5, 5, 10].map((f) => f * zehn).find((s) => s >= roh * 0.999);
  const von = Math.floor(min / schritt + 1e-9), bis = Math.ceil(max / schritt - 1e-9);
  return Array.from({ length: bis - von + 1 }, (_, i) => +((von + i) * schritt).toFixed(6));
}
/** Waagerechte Position je Punkt; gleich für alle Diagramme einer Übung. */
export function xWerte(pkt, breite) {
  const a = tag(pkt[0].datum), z = tag(pkt.at(-1).datum), platz = breite - LINKS - RECHTS;
  return pkt.map((p) => LINKS + (a === z ? platz / 2 : ((tag(p.datum) - a) / (z - a)) * platz));
}
/** Nächster Punkt zu einer Position. */
export const naechster = (xs, x) => xs.reduce((best, v, i) => (Math.abs(v - x) <= Math.abs(xs[best] - x) ? i : best), 0);

export function diagramm(d, pkt, breite, aktiv) {
  const xs = xWerte(pkt, breite), werte = d.reihen.flatMap((r) => r.werte.filter(Boolean).map((w) => w.wert));
  if (!werte.length) return '<p class="klein leise">Keine Werte im gewählten Zeitraum.</p>';
  const s = skala(Math.min(...werte), Math.max(...werte)), y = (w) => OBEN + (1 - (w - s[0]) / (s.at(-1) - s[0])) * (H - OBEN - UNTEN);
  const f = (n) => n.toFixed(1), viele = pkt.length > 40;
  const linien = d.reihen.map((r) => {
    const l = r.werte.map((w, i) => w && [xs[i], y(w.wert)]).filter(Boolean);
    return l.length > 1 ? `<path d="M${l.map(([a, b]) => `${f(a)} ${f(b)}`).join('L')}" fill="none" stroke="${FARBE[r.seite]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '';
  }).join('');
  const marken = d.reihen.map((r) => r.werte.map((w, i) => (!w || (viele && i !== aktiv && !w.unsicher) ? '' : w.unsicher
    ? `<circle cx="${f(xs[i])}" cy="${f(y(w.wert))}" r="${i === aktiv ? 6 : 4}" fill="var(--flaeche)" stroke="${FARBE[r.seite]}" stroke-width="2"/>`
    : `<circle cx="${f(xs[i])}" cy="${f(y(w.wert))}" r="${i === aktiv ? 7 : 5}" fill="${FARBE[r.seite]}" stroke="var(--flaeche)" stroke-width="2"/>`)).join('')).join('');
  // Buchstaben am Linienende nur, wenn sie sich nicht überdecken; die Legende steht immer dabei
  const enden = d.reihen.length < 2 ? [] : d.reihen.map((r) => { const i = r.werte.findLastIndex(Boolean); return i < 0 ? null : { i, y: y(r.werte[i].wert), t: r.seite === 'b' ? '' : r.seite.toUpperCase() }; }).filter(Boolean);
  const frei = enden.every((a, i) => enden.every((b, j) => i === j || Math.abs(a.y - b.y) >= 14));
  const jahr = pkt[0].datum.slice(0, 4) !== pkt.at(-1).datum.slice(0, 4), form = { day: '2-digit', month: '2-digit', ...(jahr && { year: '2-digit' }) };
  const a = pkt[0].datum, z = pkt.at(-1).datum, mitte = tag(z) - tag(a) >= 14 ? new Date(Math.round((tag(a) + tag(z)) / 2) * 864e5).toISOString().slice(0, 10) : null;
  const xm = (iso) => LINKS + ((tag(iso) - tag(a)) / (tag(z) - tag(a))) * (breite - LINKS - RECHTS);
  const datum = (x, iso, anker) => `<text x="${f(x)}" y="${H - 5}" text-anchor="${anker}">${zeige(iso, form)}</text>`;
  return `<svg class="diagramm" data-act="punkt" width="${breite}" height="${H}" viewBox="0 0 ${breite} ${H}" role="img" aria-label="${d.titel} im Verlauf, alle Werte stehen in der Tabelle darunter">
    ${s.map((w) => `<line x1="${LINKS}" x2="${breite - 4}" y1="${f(y(w))}" y2="${f(y(w))}" stroke="var(--linie)"/><text x="${LINKS - 8}" y="${f(y(w) + 4)}" text-anchor="end">${zahl(w)}</text>`).join('')}
    ${a === z ? datum(xs[0], a, 'middle') : datum(LINKS - 6, a, 'start') + (mitte ? datum(xm(mitte), mitte, 'middle') : '') + datum(breite - 4, z, 'end')}
    ${aktiv >= 0 ? `<line x1="${f(xs[aktiv])}" x2="${f(xs[aktiv])}" y1="${OBEN - 6}" y2="${H - UNTEN}" stroke="var(--leise)"/>` : ''}
    ${linien}${marken}${frei ? enden.map((e) => `<text x="${f(xs[e.i] + 10)}" y="${f(e.y + 4)}">${e.t}</text>`).join('') : ''}</svg>`;
}
