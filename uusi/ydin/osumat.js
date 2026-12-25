// @ts-check
// Osuma viive hyvittäen: käden reittiä verrataan siihen, missä kohde oli silloin, kun lapsi näki sen (t − L), ±150 ms.
// Epäselvä osuma on osuma.

/** @typedef {{t:number, x:number, y:number}} Hetki */

/** Pisteen etäisyys janasta. @param {{x:number,y:number}} p @param {{x:number,y:number}} a @param {{x:number,y:number}} b */
function etaisyysJanasta(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
  const s = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - a.x - s * dx, p.y - a.y - s * dy);
}

/** Osuiko käsi, kun se kulki edellisestä näytteestä nykyiseen?
 * @param {Hetki} ed @param {Hetki} nyt
 * @param {(t:number)=>({x:number, y:number}|null)} paikka kohteen paikka ajan funktiona, null = ei vielä tai ei enää ruudulla
 * @param {number} sade osuma-alueen säde @param {number} viive L (ms) @param {number} ikkuna ± ms */
export function osuuko(ed, nyt, paikka, sade, viive, ikkuna) {
  for (let d = -ikkuna; d <= ikkuna; d += 15) {
    const p = paikka(nyt.t - viive + d);
    if (p && etaisyysJanasta(p, ed, nyt) <= sade) return true;
  }
  return false;
}
