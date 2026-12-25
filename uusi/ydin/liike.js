// @ts-check
// Liikkeiden tunnistus: kamerakuvan nivelpisteistä pelin tilaksi. Ei tiedä selaimesta mitään, joten sama
// koodi ajetaan pelissä, tallenteiden toistossa ja testeissä.
//
// Koordinaatit: x kasvaa ruudun oikealle (peilikuva: lapsen oikea = ruudun oikea), y ylös. Yksikkö U = vartalon pituus.
// Origo on kalibroitu seisomapaikka hartioiden korkeudella. MediaPipen syvyysarvoa ei käytetä.
// Aika t on kuvan ottohetki (ms). Koko ketjun viive hyvitetään vasta osumissa (viive.js, osumat.js).
import { OneEuro, nopeus, rajaa } from './suodin.js';
import { Kalibrointi, mitatMediaanina } from './kalibrointi.js';

/** Pisteiden numerot MediaPipessa. V = lapsen vasen, O = lapsen oikea. */
export const P = {
  NENA: 0, KORVA_V: 7, KORVA_O: 8, OLKA_V: 11, OLKA_O: 12, KYYN_V: 13, KYYN_O: 14, RANNE_V: 15, RANNE_O: 16,
  LANTIO_V: 23, LANTIO_O: 24, POLVI_V: 25, POLVI_O: 26, NILKKA_V: 27, NILKKA_O: 28,
};

/** @typedef {{x:number, y:number}} Piste */
/** @typedef {{t:number, tyyppi:'hyppy'|'laskeutui'|'kyykky'|'nousi'|'valmis'|'poissa'|'palasi'}} Tapahtuma */

class Raaja {
  /** @param {typeof import('../asetukset.js').ASETUKSET} a @param {Piste} lepo */
  constructor(a, lepo) {
    this.a = a.suodin; this.lepo = lepo;
    this.f = [new OneEuro(this.a.nopea), new OneEuro(this.a.nopea), new OneEuro(this.a.pehmea), new OneEuro(this.a.pehmea)];
    this.nakyy = false; this.nopea = { ...lepo }; this.pehmea = { ...lepo }; this.nopeus = { x: 0, y: 0 };
    /** @type {{t:number, x:number, y:number}[]} */ this.historia = [];
    /** @type {Piste|null} */ this.epailty = null;
    this.nahty = -1e9;
  }
  nollaa() { for (const f of this.f) f.nollaa(); this.historia = []; this.epailty = null; }
  /** @param {Piste|null} p @param {number} t @param {number} dt */
  paivita(p, t, dt) {
    if (p && this.historia.length) {
      // Harha: käsi "hyppää" yhdessä kuvassa kauas. Uskotaan vasta, jos seuraava kuva on samaa mieltä.
      const e = this.historia[this.historia.length - 1], raja = this.a.harhaHyppy * Math.max(1, dt * 30);
      if (Math.hypot(p.x - e.x, p.y - e.y) > raja && !(this.epailty && Math.hypot(p.x - this.epailty.x, p.y - this.epailty.y) < raja)) {
        this.epailty = p; p = null;
      } else this.epailty = null;
    }
    this.nakyy = !!p;
    if (!p) {
      if (t - this.nahty > this.a.pidaPiilossaMs) {      // laskeutuu rauhassa lepoasentoon
        const k = 1 - Math.exp(-dt / 0.25);
        for (const o of [this.nopea, this.pehmea]) { o.x += (this.lepo.x - o.x) * k; o.y += (this.lepo.y - o.y) * k; }
        this.nollaa();
      }
      this.nopeus = { x: 0, y: 0 };
      return;
    }
    this.nahty = t;
    this.nopea = { x: this.f[0].aja(p.x, dt), y: this.f[1].aja(p.y, dt) };
    this.pehmea = { x: this.f[2].aja(p.x, dt), y: this.f[3].aja(p.y, dt) };
    this.historia.push({ t, ...p });
    while (t - this.historia[0].t > 90) this.historia.shift();
    this.nopeus = { x: nopeus(this.historia, (s) => s.x), y: nopeus(this.historia, (s) => s.y) };
  }
}

export class Liike {
  /** @param {typeof import('../asetukset.js').ASETUKSET} a */
  constructor(a) {
    this.a = a;
    this.kalibrointi = new Kalibrointi(a);
    /** @type {'etsii'|'kalibroi'|'valmis'} */ this.vaihe = 'etsii';
    this.lasna = false; this.puolivartalo = false;
    this.U = 0; this.x0 = 0; this.perus = { paa: 0, hartiat: 0, lantio: 0 };
    this.x = 0; this.korkeus = 0; this.nousunopeus = 0;   // keho: sivusiirtymä ja korkeus seisomatasosta (U)
    this.hypyssa = false; this.kyykyssa = false;
    this.kadet = { vasen: new Raaja(a, { x: -0.65, y: -0.95 }), oikea: new Raaja(a, { x: 0.65, y: -0.95 }) };
    this.jalat = { vasen: new Raaja(a, { x: -0.3, y: -2.3 }), oikea: new Raaja(a, { x: 0.3, y: -2.3 }) };
    this.paa = new Raaja(a, { x: 0, y: 0.6 });
    /** Raajojen suunnat asteina kuvatasossa: 0 = alas, 90 = suoraan sivulle ulospäin, 180 = ylös. null = ei näy.
     * @type {Record<string, number|null>} */
    this.suunnat = { kasiVasen: null, kasiOikea: null, jalkaVasen: null, jalkaOikea: null };
    /** @type {Tapahtuma[]} */ this.jono = [];
    /** @type {import('./kalibrointi.js').Mitta[]} */ this.pystyt = [];   // viime hetkien korkeudet nopeuden laskentaan
    /** @type {import('./kalibrointi.js').Mitta[]} */ this.paluu = [];
    this.edT = null; this.viimeksi = -1e9; this.hyppyAlku = 0; this.hyppyLoppu = -1e9;
    this.jumiAlku = 0; this.jumiArvo = 0;
  }

  /** Tapahtumat edellisen kysymisen jälkeen. */
  tapahtumat() { const j = this.jono; this.jono = []; return j; }

  /** @param {Tapahtuma['tyyppi']} tyyppi @param {number} t */
  ilmoita(tyyppi, t) { this.jono.push({ tyyppi, t }); }

  /** Kehon mitat yhdestä kuvasta, tai null jos ylävartalo ei näy.
   * @param {number[]|null} k 33 x (x, y, näkyvyys), x ja y 0–1 kuten kamera antaa @param {number} t @param {number} suhde leveys/korkeus
   * @returns {import('./kalibrointi.js').Mitta|null} */
  mittaa(k, t, suhde) {
    if (!k) return null;
    const nak = this.a.suodin.nakyvyys;
    const p = (/** @type {number} */ i) => ({ x: (1 - k[i * 3]) * suhde, y: 1 - k[i * 3 + 1], v: k[i * 3 + 2] });
    const ov = p(P.OLKA_V), oo = p(P.OLKA_O), lv = p(P.LANTIO_V), lo = p(P.LANTIO_O);
    if (ov.v < nak || oo.v < nak) return null;
    const hartiat = (ov.y + oo.y) / 2, leveys = Math.hypot(ov.x - oo.x, ov.y - oo.y) * this.a.kalibrointi.hartiaKerroin;
    const lantioNakyy = lv.v >= 0.3 && lo.v >= 0.3;
    const xh = (ov.x + oo.x) / 2, xl = (lv.x + lo.x) / 2;
    // Vartalon pituus kestää kääntymisen ja hartialeveys kumartumisen: isompi on lähempänä totuutta
    const u = Math.max(lantioNakyy ? Math.hypot(xh - xl, hartiat - (lv.y + lo.y) / 2) : 0, leveys);
    if (u < 0.03) return null;
    const kv = p(P.KORVA_V), ko = p(P.KORVA_O);
    const ranne = (/** @type {number} */ r, /** @type {number} */ e) => ({ x: p(r).x, y: p(r).y, ylhaalla: p(r).v >= 0.3 && p(r).y > p(e).y });
    return {
      t, u, hartiat, x: lantioNakyy ? (xh + xl) / 2 : xh,
      paa: kv.v >= 0.3 && ko.v >= 0.3 ? (kv.y + ko.y) / 2 : p(P.NENA).y,
      lantio: lantioNakyy ? (lv.y + lo.y) / 2 : hartiat - u,
      jalat: p(P.NILKKA_V).v >= nak || p(P.NILKKA_O).v >= nak,
      ranteet: [ranne(P.RANNE_V, P.KYYN_V), ranne(P.RANNE_O, P.KYYN_O)],
    };
  }

  /** @param {ReturnType<typeof mitatMediaanina>} m */
  otaMitat(m) {
    this.U = m.U; this.x0 = m.x0; this.puolivartalo = m.puolivartalo;
    this.perus = { paa: m.paa, hartiat: m.hartiat, lantio: m.lantio };
    this.pystyt = []; this.hypyssa = this.kyykyssa = false; this.jumiAlku = 0; this.jumiArvo = NaN;
    this.lasna = true;
  }

  /** Yksi tunnistettu kuva. @param {number[]|null} k @param {number} t @param {number} suhde */
  paivita(k, t, suhde) {
    const dt = this.edT === null ? 1 / 30 : rajaa((t - this.edT) / 1000, 0.001, 0.25);
    this.edT = t;
    let m = this.mittaa(k, t, suhde);

    if (this.vaihe !== 'valmis') {
      if (m) this.vaihe = 'kalibroi';
      const mitat = this.kalibrointi.lisaa(m, t);
      if (!mitat) return;
      this.otaMitat(mitat); this.vaihe = 'valmis'; this.viimeksi = t;
      this.ilmoita('valmis', t);
    }

    // Tunnistus hyppäsi toiseen ihmiseen: jätetään kuva huomiotta
    const ed = this.pystyt[this.pystyt.length - 1];
    if (m && this.lasna && ed && t - ed.t < 200) {
      const siirto = Math.hypot(m.x - ed.x, m.hartiat - ed.hartiat) / this.U;
      if (siirto > this.a.lasna.vierasSiirto) m = null;
    }
    if (!m) {
      if (this.lasna && t - this.viimeksi > this.a.lasna.poissaMs) {
        this.lasna = false; this.hypyssa = this.kyykyssa = false; this.paluu = [];
        this.ilmoita('poissa', t);
      }
      this.raajat(null, t, dt, suhde);
      return;
    }
    if (!this.lasna) {                                    // palasi kuvaan: mitat nopeasti uudelleen
      this.paluu.push(m);
      if (this.paluu.length < this.a.lasna.paluuKuvia) return;
      const x0 = this.x0;                                 // pelipaikan keskikohta säilyy
      this.otaMitat(mitatMediaanina(this.paluu)); this.x0 = x0;
      this.ilmoita('palasi', t);
    }
    this.viimeksi = t;
    this.pysty(m, t, dt);
    this.raajat(k, t, dt, suhde);
  }

  /** Hyppy, kyykky ja perustaso. @param {import('./kalibrointi.js').Mitta} m @param {number} t @param {number} dt */
  pysty(m, t, dt) {
    const { hyppy: h, kyykky: q, perustaso: b } = this.a, U = this.U, B = this.perus;
    const ed = this.pystyt[this.pystyt.length - 1], aukko = ed ? t - ed.t : 0, edKorkeus = this.korkeus;
    this.pystyt.push(m);
    while (t - this.pystyt[0].t > h.ikkunaMs) this.pystyt.shift();
    const v = (/** @type {(s:import('./kalibrointi.js').Mitta)=>number} */ f) => nopeus(this.pystyt, f) / U;
    const vHartiat = v((s) => s.hartiat), vLantio = v((s) => s.lantio), vYla = (v((s) => s.paa) + vHartiat) / 2;
    const korkeus = ((m.hartiat - B.hartiat) + (m.lantio - B.lantio)) / 2 / U;
    this.korkeus = korkeus; this.nousunopeus = (vHartiat + vLantio) / 2;
    this.x += ((m.x - this.x0) / U - this.x) * (1 - Math.exp(-dt / 0.04));

    // Hyppy
    if (!this.hypyssa) {
      const nousee = this.pystyt.length >= 3 && korkeus >= h.nousu
        && this.nousunopeus >= h.nopeus && Math.min(vHartiat, vLantio) >= h.molemmat;
      // Tunnistus katkesi juuri ponnistuksessa, ja nyt ollaan jo ilmassa
      const katkosta = aukko > 80 && aukko < 450 && korkeus - edKorkeus > h.katkosNousu && korkeus > h.katkosNousu
        && Math.min(m.hartiat - B.hartiat, m.lantio - B.lantio) > 0.1 * U;
      if ((nousee || katkosta) && t - this.hyppyLoppu >= h.taukoMs) {
        if (this.kyykyssa) { this.kyykyssa = false; this.ilmoita('nousi', t); }
        this.hypyssa = true; this.hyppyAlku = t; this.ilmoita('hyppy', t);
      }
    } else if ((korkeus < h.laskeutunut && this.nousunopeus <= 0) || t - this.hyppyAlku > h.enintaanMs) {
      this.hypyssa = false; this.hyppyLoppu = t; this.ilmoita('laskeutui', t);
    }

    // Kyykky: pään ja hartioiden pitää molempien laskea (pelkkä pään nyökkäys ei riitä)
    const lasku = Math.min(B.paa - m.paa, B.hartiat - m.hartiat) / U;
    if (!this.kyykyssa) {
      const ennakoitu = lasku + Math.max(0, -vYla) * q.ennakointiMs / 1000;
      if (!this.hypyssa && lasku >= q.vahintaan && ennakoitu >= q.raja && t - this.hyppyLoppu >= q.laskeutumisSuojaMs) {
        this.kyykyssa = true; this.ilmoita('kyykky', t);
      }
    } else if (lasku < q.loppu && vYla >= 0) { this.kyykyssa = false; this.ilmoita('nousi', t); }

    // Seisomakorkeus tarkentuu pelin aikana
    const siirra = (/** @type {number} */ k) => {
      B.paa += (m.paa - B.paa) * k; B.hartiat += (m.hartiat - B.hartiat) * k; B.lantio += (m.lantio - B.lantio) * k;
      this.U += (m.u - this.U) * k;
    };
    if (!this.hypyssa && !this.kyykyssa && Math.abs(korkeus) < b.lepo) siirra(1 - Math.exp(-dt / b.tahti));
    if (!(Math.abs(korkeus - this.jumiArvo) < b.paikallaan)) { this.jumiArvo = korkeus; this.jumiAlku = t; }
    else if (Math.abs(korkeus) > 0.15 && t - this.jumiAlku > (korkeus > 0 ? b.ylosMs : b.alasMs)) {
      siirra(1); this.jumiArvo = NaN;                     // seisotaan uudella etäisyydellä: uusi perustaso
      if (this.kyykyssa) { this.kyykyssa = false; this.ilmoita('nousi', t); }
      if (this.hypyssa) { this.hypyssa = false; this.ilmoita('laskeutui', t); }
    }
  }

  /** Kädet, jalat, pää ja raajojen suunnat. @param {number[]|null} k @param {number} t @param {number} dt @param {number} suhde */
  raajat(k, t, dt, suhde) {
    const nak = this.a.suodin.nakyvyys, jatke = this.a.pelitaso.kammen;
    const p = (/** @type {number} */ i) => (k && k[i * 3 + 2] >= nak
      ? { x: ((1 - k[i * 3]) * suhde - this.x0) / this.U, y: (1 - k[i * 3 + 1] - this.perus.hartiat) / this.U } : null);
    const kasi = (/** @type {number} */ r, /** @type {number} */ e) => {
      const a = p(r), b = p(e);
      return a && b ? { x: a.x + (a.x - b.x) * jatke, y: a.y + (a.y - b.y) * jatke } : a;
    };
    this.kadet.vasen.paivita(kasi(P.RANNE_V, P.KYYN_V), t, dt);
    this.kadet.oikea.paivita(kasi(P.RANNE_O, P.KYYN_O), t, dt);
    this.jalat.vasen.paivita(p(P.NILKKA_V), t, dt);
    this.jalat.oikea.paivita(p(P.NILKKA_O), t, dt);
    this.paa.paivita(p(P.NENA), t, dt);
    const suunta = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ puoli) => {
      const q = p(a), r = p(b);
      return q && r ? Math.atan2((r.x - q.x) * puoli, -(r.y - q.y)) * 180 / Math.PI : null;
    };
    this.suunnat = {
      kasiVasen: suunta(P.OLKA_V, P.RANNE_V, -1), kasiOikea: suunta(P.OLKA_O, P.RANNE_O, 1),
      jalkaVasen: suunta(P.LANTIO_V, P.NILKKA_V, -1), jalkaOikea: suunta(P.LANTIO_O, P.NILKKA_O, 1),
    };
  }
}

/** Kehon piste ruudulle: x = etäisyys keskeltä, y = alareunasta, yksikkö ruudun korkeus. Pysyy aina 16:9-kuvan sisällä.
 * @param {Piste} p @param {typeof import('../asetukset.js').ASETUKSET} a */
export const ruudulle = (p, a) => ({
  x: rajaa(p.x * a.pelitaso.leveysKerroin, -0.83, 0.83), y: rajaa(a.pelitaso.hartiaKorkeus + p.y * a.pelitaso.korkeusKerroin, 0, 0.94),
});
