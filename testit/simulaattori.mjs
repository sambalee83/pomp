// Likainen simulaattori: keinotekoinen lapsi, jonka tunnistus on yhtä epävarma kuin oikea.
// Kohinaa, 30 kuvaa/s, puuttuvia kuvia, katkoja ja hetkittäin väärin tunnistettuja raajoja. Virheetöntä tilaa ei ole.
// HUOM: tämä kelpaa kehitykseen. Portit mitataan oikeilla tallenteilla.
import { leikki } from '../uusi/ydin/tallennin.js';

export function satunnainen(siemen) {           // toistettava satunnaisuus
  let a = siemen >>> 0;
  const s = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  s.normaali = () => Math.sqrt(-2 * Math.log(1 - s())) * Math.cos(2 * Math.PI * s());
  s.vali = (x, y) => x + (y - x) * s();
  return s;
}

const G = 9.81, pehmea = (x) => { const s = Math.max(0, Math.min(1, x)); return s * s * (3 - 2 * s); };

// Hypyn korkeus (m) ajan funktiona ponnistuksesta (s). Ennen ponnistusta polvet joustavat, sen jälkeen laskeutuminen joustaa.
export function hypynKorkeus(t, h, jousto = 0.07) {
  const v = Math.sqrt(2 * G * h), lento = 2 * v / G, tyonto = Math.min(0.14, 2 * jousto / v);
  if (t < -tyonto - 0.22 || t > lento + 0.35) return 0;
  if (t < -tyonto) return -jousto * pehmea((t + tyonto + 0.22) / 0.22);
  if (t < 0) { const s = 1 + t / tyonto; return -jousto + jousto * s * s; }
  if (t < lento) return v * t - G * t * t / 2;
  return -0.6 * jousto * Math.sin(Math.PI * (t - lento) / 0.35);
}

export class Lapsi {
  // koko 1 = 5-vuotias (vartalo 33 cm), 1.5 = aikuinen. etaisyysKorkeus = montako metriä kuvan korkeuteen mahtuu.
  constructor({ siemen = 1, koko = 1, kuvaM = 2.6, kohina = 0.0025, fps = 30, viive = 300, katkoja = 0.12, harhoja = 0.25, jalatNakyy = true } = {}) {
    Object.assign(this, { koko, kuvaM, kohina, fps, viive, katkoja, harhoja, jalatNakyy });
    this.r = satunnainen(siemen); this.suhde = 16 / 9;
    this.ar = new Array(99).fill(0);           // hitaasti vaeltava kohina, kuten oikealla mallilla
    this.katkoLoppu = -1; this.harha = null;
  }
  // tila: { y, kyykky, x (m), kierto (0 = kohti kameraa), oikea, vasen (kädet m olkapäästä: x ulos, y ylös), poissa, kumarrus }
  kehys(tila) {
    const { r, koko: K } = this, dt = 1 / this.fps;
    if (r() < 0.03) return undefined;          // kamera pudotti kuvan
    if (this.katkoLoppu > 0) this.katkoLoppu -= dt; else if (r() < this.katkoja * dt) this.katkoLoppu = r.vali(0.07, 0.3);
    if (tila.poissa || this.katkoLoppu > 0) return null;
    const ks = Math.cos(tila.kierto || 0), y = tila.y || 0, d = tila.kyykky || 0, x = tila.x || 0, ku = tila.kumarrus || 0;
    const M = new Array(33).fill(null), lantioY = 0.53 * K - d + y, hartiaY = lantioY + 0.33 * K * Math.cos(ku), hx = x + 0.1 * K * Math.sin(ku);
    const p = (i, px, py, v = 0.95) => { M[i] = [px, py, v]; };
    for (const [s, o] of [[-1, 0], [1, 1]]) {  // s = -1 vasen, 1 oikea (peilikuvassa oikealla)
      const olka = [hx + s * 0.12 * K * ks, hartiaY], k = (o ? tila.oikea : tila.vasen) || [0.08, -0.33];
      const ranne = [olka[0] + s * k[0] * K, olka[1] + k[1] * K];
      p(11 + o, ...olka); p(23 + o, x + s * 0.08 * K * ks, lantioY);
      p(13 + o, (olka[0] + ranne[0]) / 2 + s * 0.03 * K, (olka[1] + ranne[1]) / 2 - 0.02 * K); p(15 + o, ...ranne, 0.85);
      const jv = this.jalatNakyy ? 0.9 : 0.1;
      p(25 + o, x + s * (0.09 + d * 0.3) * K * ks, y + (0.27 - d * 0.35) * K, jv); p(27 + o, x + s * 0.09 * K * ks, y + 0.03 * K, jv);
      p(31 + o, x + s * 0.12 * K * ks, y, jv); p(7 + o, hx + s * 0.07 * K * ks, hartiaY + 0.2 * K); p(2 + o * 3, hx + s * 0.03 * K, hartiaY + 0.21 * K);
      p(17 + o, ...ranne, 0.7);
    }
    p(0, hx, hartiaY + 0.18 * K);
    if (!this.harha && r() < this.harhoja * dt) this.harha = { i: 13 + 2 * Math.floor(r() * 2) + Math.floor(r() * 2), n: 1 + Math.floor(r() * 2), x: r.vali(-0.5, 0.5), y: r.vali(-0.5, 0.5) };
    const ulos = [];
    for (let i = 0; i < 33; i++) {
      const m = M[i] || M[0]; let [mx, my] = m;
      if (this.harha && this.harha.i === i) { mx += this.harha.x; my += this.harha.y; }
      const raaja = i >= 13 && i <= 22 || i >= 25 ? 1.8 : 1;
      for (const j of [0, 1]) this.ar[i * 3 + j] = 0.6 * this.ar[i * 3 + j] + 0.8 * r.normaali() * this.kohina * raaja;
      const kx = mx / this.kuvaM / this.suhde + 0.5 + this.ar[i * 3] / this.suhde, ky = 0.93 - my / this.kuvaM + this.ar[i * 3 + 1];
      ulos.push(1 - kx, ky, Math.min(1, Math.max(0, m[2] + 0.04 * r.normaali())));
    }
    if (this.harha && --this.harha.n <= 0) this.harha = null;
    return ulos;
  }
}

// Keinotekoinen tallenne samassa muodossa kuin puhelimen tekemä: sama leikki, sama arviointi.
export function tallenne(asetus = {}) {
  const L = new Lapsi(asetus), r = satunnainen((asetus.siemen || 1) * 977 + 5), K = L.koko;
  const merkit = [], kehykset = []; let t = 1000, viime = {};
  for (const v of leikki()) {
    const ed = viime, nyt = t + v.nyt, alku = t, reaktio = r.vali(350, 900) / 1000, h = r.vali(...(asetus.hyppy || [0.08, 0.18])) * K, syvyys = r.vali(...(asetus.kyykky || [0.1, 0.24])) * K;
    const jousto = r.vali(0.03, 0.1) * K, vauhti = r.vali(0.22, 0.45), f = r.vali(1.6, 2.6), vaihe = r() * 6;
    merkit.push({ ...v, t: Math.round(nyt) });
    for (; t < alku + v.kesto; t += 1000 / L.fps) {
      const s = (t - nyt) / 1000 - reaktio, w = t / 1000, heilu = Math.sin(w * 6.28 * f + vaihe);
      const tila = { x: 0.015 * K * Math.sin(w * 1.7), y: 0, kyykky: 0 };
      if (v.laji === 'poistu') tila.poissa = t - alku > 900;
      if (v.laji === 'aloitus') {
        tila.poissa = t - alku < 700; tila.oikea = [0.18 + 0.12 * heilu, 0.2]; tila.x += 0.06 * K * Math.sin(w * 4);
        if (v.puhe.includes('pompi')) tila.y = Math.abs(Math.sin(w * 6)) * 0.1 * K;
        if (v.puhe.includes('Pyöri')) tila.kierto = w * 4;
        if (v.puhe.includes('Tanssi')) { tila.kyykky = 0.04 * K * (1 + Math.sin(w * 9)); tila.kumarrus = 0.3 * Math.sin(w * 3); }
      }
      if (v.laji === 'hyppy') { const y = hypynKorkeus(s - 0.3, h, jousto); if (y >= 0) tila.y = y; else tila.kyykky = -y; tila.oikea = tila.vasen = [0.15, -0.3 + 0.35 * pehmea(1 - Math.abs(s - 0.4) * 3)]; }
      if (v.laji === 'kyykky') tila.kyykky = syvyys * (pehmea(s / vauhti) - pehmea((s - vauhti - 0.35) / vauhti));
      if (v.laji === 'askel') tila.x += v.x * 0.35 * K * pehmea(s / 0.4);
      if (v.laji === 'kosketa') { const k = [0.3 * pehmea(s / 0.3), -0.33 + (v.y > 0.7 ? 0.6 : 0.35) * pehmea(s / 0.3)]; if (v.x > 0) tila.oikea = k; else tila.vasen = k; }
      if (v.laji === 'riehu') { tila.oikea = [0.2 + 0.1 * heilu, 0.25 * Math.sin(w * 8)]; tila.vasen = [0.2, 0.3 * Math.sin(w * 7 + 1)]; tila.kyykky = 0.02 * K * (1 + Math.sin(w * 10)); tila.kumarrus = 0.15 * Math.sin(w * 2); }
      // Vaiheesta toiseen siirrytään liikkuen (0,35 s), ei yhdessä kuvassa
      const s2 = pehmea((t - alku) / 350);
      for (const q of ['x', 'y', 'kyykky', 'kumarrus']) tila[q] = (ed[q] || 0) * (1 - s2) + (tila[q] || 0) * s2;
      for (const q of ['oikea', 'vasen']) { const u = tila[q] || [0.08, -0.33], w2 = ed[q] || [0.08, -0.33]; tila[q] = [0, 1].map((n) => w2[n] * (1 - s2) + u[n] * s2); }
      viime = tila;
      const k = L.kehys(tila);
      if (k === undefined) continue;
      kehykset.push(k ? [Math.round(t), 40, ...k.map((q) => Math.round(q * 1e4) / 1e4)] : [Math.round(t), 40, null]);
    }
  }
  return { versio: 1, kuka: K > 1.2 ? 'aikuinen' : 'lapsi', linssi: 'simulaattori', laite: 'simulaattori', suhde: L.suhde, kirjasto: '-', malli: '-', merkit, kehykset };
}
