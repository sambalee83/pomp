// @ts-check
// Kokonaisviive L: aika siitä, kun jokin tapahtuu ruudulla, siihen, kun lapsen vastaus siihen näkyy pelissä.
// Mitataan rytmitestillä: iskut tulevat tasaisesti, pelaaja lyö kädet yhteen niiden tahtiin.
import { mediaani, rajaa } from './suodin.js';

/** Käsien yhteen lyönti ranteiden etäisyydestä. */
export class LyontiTunnistin {
  /** @type {{t:number, d:number}[]} */ h = [];
  auki = false;   // kädet ovat käyneet erillään edellisen lyönnin jälkeen
  /** Palauttaa lyönnin hetken (ms) tai null. @param {number} d ranteiden etäisyys (U) @param {number} t */
  lisaa(d, t) {
    this.h.push({ t, d });
    while (t - this.h[0].t > 700) this.h.shift();
    const suurin = Math.max(...this.h.map((s) => s.d)), n = this.h.length;
    if (d > 0.55) this.auki = true;
    if (!this.auki || n < 3) return null;
    const [, b, c] = this.h.slice(-3);
    // Isku = kädet ovat lähekkäin ja lähestyminen pysähtyi
    if (b.d > 0.45 || suurin - b.d < 0.3 || c.d < b.d - 0.06) return null;
    this.auki = false;
    // Kosketushetki kuvien välistä: jatketaan lähestymisen suuntaa siihen, missä kädet kohtaavat
    const ylitys = (/** @type {number} */ osuus) => {
      const raja = b.d + osuus * (suurin - b.d);
      for (let i = n - 2; i > 0; i--) {
        const p = this.h[i - 1], q = this.h[i];
        if (p.d > raja && q.d <= raja) return p.t + (q.t - p.t) * (p.d - raja) / (p.d - q.d);
      }
      return NaN;
    };
    const t60 = ylitys(0.6), t20 = ylitys(0.2), osuma = t20 + (t20 - t60) * 0.5;
    if (osuma <= c.t) return osuma;
    return b.t;
  }
}

/** Viive lyönneistä: jokainen lyönti verrataan sitä edeltävään iskuun, poikkeavat hylätään, mediaani jää.
 * @param {number[]} lyonnit @param {number[]} iskut @param {typeof import('../asetukset.js').ASETUKSET} a */
export function laskeViive(lyonnit, iskut, a) {
  const r = a.rytmitesti, erot = [];
  for (const l of lyonnit) {
    let ero = NaN;                       // -150...850 ms iskusta: lyönti voi tulla hieman etuajassakin
    for (const i of iskut) if (l - i >= -150 && l - i < r.jakso - 150) ero = l - i;
    if (!Number.isNaN(ero)) erot.push(ero);
  }
  const kesk = mediaani(erot), hajonta = Math.max(20, 1.48 * mediaani(erot.map((e) => Math.abs(e - kesk))));
  const hyvat = erot.filter((e) => Math.abs(e - kesk) <= r.poikkeama * hajonta);
  const riittaa = hyvat.length >= r.lyonteja && hajonta < 120;
  return {
    viive: riittaa ? Math.round(rajaa(mediaani(hyvat), a.viive.pienin, a.viive.suurin)) : null,
    raaka: Math.round(mediaani(hyvat)), hajonta: Math.round(hajonta), hyvaksytty: hyvat.length, hylatty: lyonnit.length - hyvat.length,
  };
}

/** Kuinka monta ms hanskaa piirretään edellä. Vaimenee liikkeen hidastuessa, jotta hanska ei heilahda yli.
 * @param {{x:number, y:number}} nopeus U/s @param {number} huippu viime hetkien suurin nopeus @param {number} ika ms viimeisestä tunnistuksesta
 * @param {typeof import('../asetukset.js').ASETUKSET} a */
export function ennakko(nopeus, huippu, ika, a) {
  const v = Math.hypot(nopeus.x, nopeus.y);
  if (v < 0.5) return 0;
  return Math.min(a.viive.ennakointi, 40 + ika) * rajaa(v / Math.max(huippu, 0.5), 0, 1) * rajaa((v - 0.5) / 1.5, 0, 1);
}
