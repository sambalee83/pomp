// @ts-check
// Kamerakuvasta nivelpisteiksi. Kuvasta lähetetään tunnistukseen vain pelaajan ympäristö, jolloin muut ihmiset jäävät pois
// ja kaukana olevasta pelaajasta saadaan tarkemmat pisteet.
import { rajaa } from './suodin.js';

/** @typedef {{t:number, ms:number, k:number[]|null, suhde:number}} Tulos  t = kuvan hetki, k = 33 x (x, y, näkyvyys) koko kuvan osuuksina */
/** @typedef {{x:number, y:number, w:number, h:number}} Alue  osuuksina kuvasta */

const KOKO = { x: 0, y: 0, w: 1, h: 1 };

export class Tunnistus {
  /** @param {typeof import('../asetukset.js').ASETUKSET} a @param {{kirjasto?:string, malli?:string}} [valinta] */
  constructor(a, valinta = {}) {
    this.a = a.tunnistus;
    this.kirjasto = valinta.kirjasto || this.a.kirjasto; this.malli = valinta.malli || this.a.malli;
    this.kiihdytys = '?'; this.estetty = 0;
    this.varattu = false; this.kaynnissa = false;
    /** @type {Alue} */ this.alue = KOKO; this.lukittu = false; this.kadonnut = 0;
    /** @type {((r:Tulos)=>void)|null} */ this.kunTulos = null;
    /** @type {((v:string)=>void)|null} */ this.kunVirhe = null;
    /** @type {OffscreenCanvas|null} */ this.kangas = null;
    this.saie = new Worker(new URL('./tunnistussaie.js', import.meta.url));
    /** @type {{video:HTMLVideoElement, t:number}|null} */ this.odottaa = null;   // uusin kuva, joka tuli tunnistuksen ollessa kesken
    this.lahetetty = { t: 0, alue: KOKO, suhde: 16 / 9 };
  }

  kaynnista() {
    const vendor = new URL('../vendor/', import.meta.url).href;
    return new Promise((/** @type {(v:void)=>void} */ valmis, hylkaa) => {
      const raja = setTimeout(() => hylkaa(new Error('Tunnistus ei käynnistynyt ajoissa.')), this.a.aikaraja * 1000);
      this.saie.onerror = (e) => { clearTimeout(raja); hylkaa(new Error(e.message || 'Tunnistus kaatui.')); };
      this.saie.onmessage = (e) => {
        clearTimeout(raja);
        if (e.data.tyyppi !== 'valmis') { hylkaa(new Error(e.data.viesti)); return; }
        this.kiihdytys = e.data.kiihdytys;
        this.saie.onmessage = (q) => this.vastaus(q.data);
        valmis();
      };
      this.saie.postMessage({ tyyppi: 'alku', kirjasto: vendor + this.kirjasto, malli: vendor + 'mallit/pose_' + this.malli + '.task',
        kiihdytys: this.a.kiihdytys, luottamus: this.a.luottamus });
    });
  }

  /** Aloittaa kuvien seuraamisen. Uusi kuva lähetetään heti, kun edellinen on tunnistettu: jonoa ei synny. @param {HTMLVideoElement} video */
  seuraa(video) {
    this.kaynnissa = true;
    const kuva = (/** @type {number} */ nyt) => {
      if (!this.kaynnissa) return;
      if (video.videoWidth) { if (this.varattu) this.odottaa = { video, t: nyt }; else this.laheta(video, nyt); }
      video.requestVideoFrameCallback(kuva);
    };
    video.requestVideoFrameCallback(kuva);
  }
  seis() { this.kaynnissa = false; }
  lopeta() { this.seis(); this.saie.terminate(); }

  /** @param {HTMLVideoElement} video @param {number} t */
  laheta(video, t) {
    const vw = video.videoWidth, vh = video.videoHeight, { x, y, w, h } = this.alue;
    const s = Math.min(1, this.a.kuvanSivu / Math.max(w * vw, h * vh)), kw = Math.round(w * vw * s), kh = Math.round(h * vh * s);
    if (!this.kangas || this.kangas.width !== kw || this.kangas.height !== kh) this.kangas = new OffscreenCanvas(kw, kh);
    const g = this.kangas.getContext('2d');
    if (!g) return;
    g.drawImage(video, x * vw, y * vh, w * vw, h * vh, 0, 0, kw, kh);
    const kuva = this.kangas.transferToImageBitmap();
    t = Math.max(t, this.lahetetty.t + 1);                 // MediaPipe vaatii kasvavat ajat
    this.varattu = true; this.lahetetty = { t, alue: this.alue, suhde: vw / vh };
    this.saie.postMessage({ tyyppi: 'kuva', kuva, t }, [kuva]);
  }

  /** @param {any} d */
  vastaus(d) {
    this.varattu = false;
    if (d.tyyppi === 'virhe') { this.kunVirhe?.(d.viesti); return; }
    if (d.tyyppi !== 'tulos') return;
    this.estetty = d.estetty;
    const { alue: A, suhde } = this.lahetetty;
    /** @type {number[]|null} */ const k = d.p ? d.p.flatMap((/** @type {number[]} */ q) => [A.x + q[0] * A.w, A.y + q[1] * A.h, q[2]]) : null;
    if (this.lukittu) this.rajaus(k, suhde);
    const o = this.odottaa; this.odottaa = null;
    if (o && this.kaynnissa) this.laheta(o.video, o.t);     // heti seuraava, ei odoteta uutta kuvaa
    this.kunTulos?.({ t: d.t, ms: d.ms, k, suhde });
  }

  /** Pelaajan ympäristö. Siirretään vain, kun on pakko, koska siirto häiritsee mallin omaa seurantaa.
   * @param {number[]|null} k @param {number} suhde */
  rajaus(k, suhde) {
    if (!k) { if (++this.kadonnut > 15) this.alue = KOKO; return; }   // hukassa: etsitään koko kuvasta
    this.kadonnut = 0;
    const p = (/** @type {number} */ i) => [k[i * 3], k[i * 3 + 1]];
    const [ax, ay] = p(11), [bx, by] = p(12), [cx, cy] = p(23), [dx, dy] = p(24);
    const mx = (ax + bx + cx + dx) / 4, ola = (ay + by) / 2, lan = (cy + dy) / 2;
    const u = Math.max(Math.abs(lan - ola), Math.abs(ax - bx) * suhde * 1.25);       // vartalon pituus kuvan korkeuksina
    const m = this.a.rajaus, x0 = rajaa(mx - m.marginaaliX * u / suhde, 0, 1), x1 = rajaa(mx + m.marginaaliX * u / suhde, 0, 1);
    const y0 = rajaa(ola - (0.7 + m.marginaaliY) * u, 0, 1), y1 = rajaa(lan + (1.7 + m.marginaaliY * 0.4) * u, 0, 1);
    const uusi = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, v = this.alue, r = m.siirtoRaja;
    if (uusi.w < 0.05 || uusi.h < 0.05) return;
    const ero = Math.max(Math.abs(uusi.x - v.x) / v.w, Math.abs(x1 - v.x - v.w) / v.w, Math.abs(uusi.y - v.y) / v.h, Math.abs(y1 - v.y - v.h) / v.h);
    if (ero > r) this.alue = uusi;
  }
  lukitse() { this.lukittu = true; }
  vapauta() { this.lukittu = false; this.alue = KOKO; }
}
