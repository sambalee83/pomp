// @ts-check
// Kalibrointi, jota lapsi ei huomaa: mitat kerätään mediaanina samalla, kun lapsi vilkuttaa.
// Edistyminen ei koskaan nollaudu. Heiluminen, kääntyily tai pomppiminen ei estä valmistumista.
import { mediaani, rajaa } from './suodin.js';

/** @typedef {{t:number, paa:number, hartiat:number, lantio:number, x:number, u:number, jalat:boolean,
 *   ranteet:{x:number, y:number, ylhaalla:boolean}[]}} Mitta */

/** Mitat mediaanina. @param {Mitta[]} m */
export function mitatMediaanina(m) {
  const ota = (/** @type {(s:Mitta)=>number} */ f) => mediaani(m.map(f));
  return {
    U: ota((s) => s.u), x0: ota((s) => s.x),
    paa: ota((s) => s.paa), hartiat: ota((s) => s.hartiat), lantio: ota((s) => s.lantio),
    puolivartalo: m.filter((s) => s.jalat).length < m.length * 0.4,
  };
}

export class Kalibrointi {
  /** @param {typeof import('../asetukset.js').ASETUKSET} a */
  constructor(a) {
    this.a = a.kalibrointi;
    /** @type {Mitta[]} */ this.naytteet = [];
    /** @type {number|null} */ this.alku = null;   // milloin ylävartalo näkyi ensi kerran
    this.kuvia = 0; this.edistyminen = 0; this.vilkuttaa = false;
  }

  /** Palauttaa mitat, kun on valmista, muuten null. @param {Mitta|null} m @param {number} t */
  lisaa(m, t) {
    if (m) {
      if (this.alku === null) this.alku = m.t;
      this.naytteet.push(m); this.kuvia++;
      while (t - this.naytteet[0].t > this.a.ikkunaMs) this.naytteet.shift();
      this.vilkuttaa = this.vilkuttaa || this.onkoVilkutus();
    }
    if (this.alku === null) return null;
    const kulunut = t - this.alku, tarve = this.vilkuttaa ? this.a.vilkutusMs : this.a.enintaanMs;
    const osuus = Math.min(kulunut / tarve, this.kuvia / this.a.vahintaanKuvia);
    this.edistyminen = Math.max(this.edistyminen, rajaa(osuus, 0, 1));
    return osuus >= 1 && this.naytteet.length >= 3 ? mitatMediaanina(this.naytteet) : null;
  }

  // Vilkutus: ranne kyynärpään yläpuolella ja liikkuu sivusuunnassa edestakaisin
  onkoVilkutus() {
    const u = mediaani(this.naytteet.map((s) => s.u));
    for (const k of [0, 1]) {
      const xs = this.naytteet.filter((s) => s.ranteet[k].ylhaalla).map((s) => s.ranteet[k].x - s.x);
      if (xs.length < 8) continue;
      let kaannoksia = 0, suunta = 0, aari = xs[0];
      for (const x of xs) {                         // käännös lasketaan vasta, kun käsi on palannut selvästi
        if (suunta && (x - aari) * suunta >= 0) aari = x;
        else if (Math.abs(x - aari) > 0.2 * u) { if (suunta) kaannoksia++; suunta = Math.sign(x - aari); aari = x; }
      }
      if (kaannoksia >= 2) return true;
    }
    return false;
  }
}
