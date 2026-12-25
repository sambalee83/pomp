// @ts-check
// Pienet laskuapurit: One Euro -suodin, mediaani ja nopeus.

/** @param {number} x @param {number} a @param {number} b */
export const rajaa = (x, a, b) => Math.max(a, Math.min(b, x));

/** @param {number[]} a */
export function mediaani(a) {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y), i = s.length >> 1;
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
}

/** Suoran kulmakerroin (yksikköä/s): nopeus mitataan usean kuvan yli, jotta yksi tärähdys ei näytä liikkeeltä.
 * @param {{t:number}[]} naytteet @param {(n:any)=>number} arvo */
export function nopeus(naytteet, arvo) {
  const n = naytteet.length;
  if (n < 2) return 0;
  let mt = 0, mv = 0;
  for (const s of naytteet) { mt += s.t; mv += arvo(s); }
  mt /= n; mv /= n;
  let yla = 0, ala = 0;
  for (const s of naytteet) { yla += (s.t - mt) * (arvo(s) - mv); ala += (s.t - mt) ** 2; }
  return ala ? yla / ala * 1000 : 0;
}

/** One Euro: hidas liike pehmennetään vahvasti (ei tärinää), nopea kevyesti (ei viivettä). */
export class OneEuro {
  /** @param {{raja:number, nopeusapu:number}} s */
  constructor(s) { this.s = s; /** @type {number|null} */ this.x = null; this.dx = 0; }
  nollaa() { this.x = null; this.dx = 0; }
  /** @param {number} x @param {number} dt sekuntia */
  aja(x, dt) {
    if (this.x === null) { this.x = x; return x; }
    const a = (/** @type {number} */ raja) => 1 / (1 + 1 / (2 * Math.PI * raja * dt));
    this.dx += a(1.5) * ((x - this.x) / dt - this.dx);
    this.x += a(this.s.raja + this.s.nopeusapu * Math.abs(this.dx)) * (x - this.x);
    return this.x;
  }
}
