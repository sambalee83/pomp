// @ts-check
// Tallennin: ruutu ohjaa leikkiä, joten oikeat vastaukset kirjautuvat itsestään.
// Tallentaa vain nivelpisteet ja ajat, ei koskaan kuvaa.

/** @typedef {{laji:'poistu'|'aloitus'|'hyppy'|'kyykky'|'askel'|'kosketa'|'riehu'|'patsas', kesto:number, nyt:number,
 *   puhe:string, kuva:string, x?:number, y?:number}} Vaihe  kesto ja nyt ovat ms; nyt = käskyn hetki vaiheen alusta */
/** @typedef {Vaihe & {t:number}} Merkki  t = käskyn hetki samassa kellossa kuin kehykset */
/** @typedef {{versio:number, kuka:string, linssi:string, laite:string, suhde:number, kirjasto:string, malli:string,
 *   merkit:Merkki[], kehykset:(number|null)[][]}} Tallenne  kehys = [t, tunnistuksen kesto ms, 33 x (x, y, näkyvyys)] tai [t, ms, null] */

/** Noin kolmen minuutin leikki. @returns {Vaihe[]} */
export function leikki() {
  /** @type {Vaihe[]} */ const o = [];
  const l = (/** @type {Vaihe['laji']} */ laji, /** @type {number} */ kesto, /** @type {number} */ nyt, /** @type {string} */ puhe,
    /** @type {string} */ kuva, lisa = {}) => o.push({ laji, kesto, nyt, puhe, kuva, ...lisa });
  // 1. Viisi levotonta aloitusta
  for (const [puhe, kuva] of [['Tule ja vilkuta!', '👋'], ['Vilkuta ja pompi!', '🐸'], ['Vilkuta ja heilu!', '🌴'],
    ['Pyöri ympäri ja vilkuta!', '🌀'], ['Tanssi ja vilkuta!', '🕺']]) {
    l('poistu', 4000, 0, 'Juokse piiloon!', '🏃');
    l('aloitus', 7000, 0, puhe, kuva);
  }
  // 2. Hypyt ja kyykyt. Väli vaihtelee, jotta lapsi ei ala ennakoida.
  for (let i = 0; i < 10; i++) l('hyppy', 3000 + (i % 3) * 300, 1000 + (i % 3) * 300, 'Hyppää… nyt!', '⬆️');
  for (let i = 0; i < 8; i++) l('kyykky', 3200 + (i % 3) * 300, 1000 + (i % 3) * 300, 'Kyykkyyn… nyt!', '⬇️');
  // 3. Sivuaskeleet nuolen suuntaan ja takaisin keskelle
  for (const x of [1, 0, -1, 0, 1, 0]) l('askel', 2600, 600, x ? 'Astu tänne!' : 'Takaisin keskelle!', x > 0 ? '➡️' : x < 0 ? '⬅️' : '🎯', { x });
  // 4. Kosketa palloa: näyttää, vastaako pallon paikka ruudulla käden tuntumaa
  for (const [x, y] of [[-0.6, 0.62], [0.6, 0.62], [-0.35, 0.88], [0.35, 0.88], [0.7, 0.45], [-0.7, 0.45]]) {
    l('kosketa', 2600, 300, 'Koske palloon!', '✋', { x, y });
  }
  // 5. Vapaata liikettä, jossa ei hypitä eikä kyykitä: näistä lasketaan väärät tunnistukset
  l('riehu', 15000, 0, 'Heiluta käsiä! Jalat pysyvät maassa.', '🙌');
  l('patsas', 8000, 0, 'Seiso kuin patsas!', '🗿');
  return o;
}

export class Tallennin {
  /** @param {{kuka:string, linssi:string, laite:string, kirjasto:string, malli:string}} tiedot */
  constructor(tiedot) {
    /** @type {Tallenne} */ this.tallenne = { versio: 1, ...tiedot, suhde: 16 / 9, merkit: [], kehykset: [] };
  }
  /** @param {Vaihe} v @param {number} t käskyn hetki */
  merkitse(v, t) { this.tallenne.merkit.push({ ...v, t: Math.round(t) }); }
  /** @param {number} t @param {number} ms @param {number[]|null} k @param {number} suhde */
  kehys(t, ms, k, suhde) {
    this.tallenne.suhde = suhde;
    this.tallenne.kehykset.push(k ? [Math.round(t), Math.round(ms), ...k.map((x) => Math.round(x * 1e4) / 1e4)] : [Math.round(t), Math.round(ms), null]);
  }
}

/** Kehyksen pisteet tallenteesta. @param {(number|null)[]} k @returns {number[]|null} */
export const pisteet = (k) => (k[2] === null ? null : /** @type {number[]} */ (k.slice(2)));
