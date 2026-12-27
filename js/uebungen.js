// Übungsdatenbank: Zusammenführen und ähnliche Namen. Zusammengeführt wird nur auf Wunsch.
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
export const gleicherName = (a, b) => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase();

/** Ähnlichkeit zweier Namen von 0 bis 1. */
export function aehnlichkeit(a, b) {
  const [x, y] = [norm(a), norm(b)], [kx, ky] = [x, y].map((s) => s.replaceAll(' ', ''));
  if (!kx || !ky) return 0;
  if (kx === ky) return 1;
  const [kurz, lang] = [x.split(' '), y.split(' ')].sort((p, q) => p.length - q.length);
  if (kurz.join('').length >= 5 && kurz.every((w) => lang.includes(w))) return 0.85;
  const paare = (s) => Array.from({ length: s.length - 1 }, (_, i) => s.slice(i, i + 2));
  const p = paare(kx), q = paare(ky), n = p.length + q.length;
  let treffer = 0;
  for (const w of p) { const i = q.indexOf(w); if (i >= 0) { treffer++; q.splice(i, 1); } }
  return n ? (2 * treffer) / n : 0;
}
export const SCHWELLE = 0.7;

/** Folgt Zusammenführungen bis zur gültigen Übung. */
export function finde(sp, id) {
  let k = id, u = sp.hole(id);
  const da = new Set([id]);
  while (u?.ziel && !da.has(u.ziel) && sp.hole(u.ziel)) { k = u.ziel; da.add(k); u = sp.hole(k); }
  return u ? { ...u, id: k } : null;
}
const abc = (l) => l.sort((a, b) => a.name.localeCompare(b.name, 'de'));
/** Eigenständige Übungen, mit den Namen der darin aufgegangenen. */
export function alleUebungen(sp) {
  const alle = sp.alle('uebung'), eigen = new Map(alle.filter((u) => finde(sp, u.id).id === u.id).map((u) => [u.id, { ...u, frueher: [] }]));
  for (const u of alle) { const z = finde(sp, u.id).id; if (z !== u.id) eigen.get(z)?.frueher.push({ id: u.id, name: u.name }); }
  return abc([...eigen.values()]);
}
/** { genau: Übung oder null, aehnlich: [Übungen] } */
export function suche(uebungen, name) {
  const namen = (u) => [u.name, ...u.frueher.map((f) => f.name)];
  const genau = uebungen.find((u) => namen(u).some((n) => gleicherName(n, name))) ?? null;
  const aehnlich = genau ? [] : uebungen.map((u) => [Math.max(...namen(u).map((n) => aehnlichkeit(n, name))), u]).filter(([w]) => w >= SCHWELLE).sort((a, b) => b[0] - a[0]).map(([, u]) => u);
  return { genau, aehnlich };
}
/** Paare für den Vorschlag „zusammenführen?“, ohne die schon abgelehnten. */
export function paare(uebungen) {
  const l = [];
  uebungen.forEach((a, i) => uebungen.slice(i + 1).forEach((b) => {
    if (aehnlichkeit(a.name, b.name) >= SCHWELLE && !a.nichtGleich?.includes(b.id) && !b.nichtGleich?.includes(a.id)) l.push([a, b]);
  }));
  return l;
}
/** Datensatz einer Übung ohne die nur berechneten Felder. */
export const roh = (sp, id, neu) => ({ id, typ: 'uebung', daten: { ...sp.hole(id), ...neu } });
