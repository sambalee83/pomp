// Labyrintti: Naksu kulkee pensaslabyrintissa ja etsii aarteen. Käytävät kuljetaan itsestään (tai kävelemällä
// paikallaan), risteyksessä Naksu pysähtyy ja lapsi valitsee suunnan: astu vasemmalle/oikealle = käänny,
// kävele paikallaan = suoraan, hyppy = takaisin. Nurkassa ilman valintaa käännytään itsestään.
// Pieni kartta näyttää koko labyrintin (kääntyy kulkusuunnan mukaan: ylös = eteenpäin).
//
// Toteutus: Naksu pysyy origossa katse -Z:aan, ja koko labyrintti (this.lab) siirtyy ja kääntyy sen ympärillä.
// Ruutu (i, j): keskipiste x = i * C, z = -j * C. Suunnat 0 = pohjoinen (-Z), 1 = itä (+X), 2 = etelä, 3 = länsi.
import { CONFIG } from '../config.js';
import { osa, yhdista } from '../engine/environment.js';
import { Hiukkaset } from './peliosat.js';

export const ASETUKSET = CONFIG.labyrintti; // säätöarvot: config.js

const A = ASETUKSET;
const PI = Math.PI;
const DI = [0, 1, 0, -1], DJ = [1, 0, -1, 0];   // ruudun siirtymä suuntaan d
const VASEN = (d) => (d + 3) % 4, OIKEA = (d) => (d + 1) % 4, TAAKSE = (d) => (d + 2) % 4;

// Labyrintti: syvyyshaku (yksi reitti joka paikkaan) + muutama ylimääräinen aukko (useampi reitti)
function teeLabyrintti(W, H, silmukat, rnd) {
  const auki = Array.from({ length: W * H }, () => [false, false, false, false]);
  const k = (i, j) => j * W + i;
  const sis = (i, j) => i >= 0 && j >= 0 && i < W && j < H;
  const kayty = new Array(W * H).fill(false);
  const pino = [[0, 0]]; kayty[0] = true;
  while (pino.length) {
    const [i, j] = pino[pino.length - 1];
    const vaihto = [0, 1, 2, 3].filter((d) => sis(i + DI[d], j + DJ[d]) && !kayty[k(i + DI[d], j + DJ[d])]);
    if (!vaihto.length) { pino.pop(); continue; }
    const d = vaihto[Math.floor(rnd() * vaihto.length)], i2 = i + DI[d], j2 = j + DJ[d];
    auki[k(i, j)][d] = true; auki[k(i2, j2)][TAAKSE(d)] = true;
    kayty[k(i2, j2)] = true; pino.push([i2, j2]);
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (const d of [0, 1]) {
    if (sis(i + DI[d], j + DJ[d]) && !auki[k(i, j)][d] && rnd() < silmukat) {
      auki[k(i, j)][d] = true; auki[k(i + DI[d], j + DJ[d])][TAAKSE(d)] = true;
    }
  }
  // Maali: kauimmainen ruutu lähdöstä (leveyshaku)
  const etaisyys = new Array(W * H).fill(-1); etaisyys[0] = 0;
  const jono = [[0, 0]]; let kauin = [0, 0];
  while (jono.length) {
    const [i, j] = jono.shift();
    if (etaisyys[k(i, j)] > etaisyys[k(...kauin)]) kauin = [i, j];
    for (let d = 0; d < 4; d++) {
      const i2 = i + DI[d], j2 = j + DJ[d];
      if (auki[k(i, j)][d] && etaisyys[k(i2, j2)] < 0) { etaisyys[k(i2, j2)] = etaisyys[k(i, j)] + 1; jono.push([i2, j2]); }
    }
  }
  return { W, H, auki, k, maali: kauin };
}

export default class Labyrintti {
  static id = 'labyrintti';
  static nimi = 'Labyrintti';
  static kuvake = '🧭';
  static kamera = 'takaa';

  constructor(ctx) {
    this.ctx = ctx;
    const T = this.T = ctx.THREE, V = A.varit, C = A.ruutu;
    this.vapaa = [];
    const seuraa = (o) => (this.vapaa.push(o), o);
    this.lab = new T.Group(); this.lab.name = 'labyrintti';
    ctx.scene.add(this.lab);
    if (ctx.world.path) { this.polkuNakyi = ctx.world.path.visible; ctx.world.path.visible = false; }
    ctx.world.setCamera({ ...A.kamera });
    ctx.world.setSky(V.taivas, V.horisontti);
    ctx.world.setFog(A.sumu[0], A.sumu[1]);

    const lambert = seuraa(new T.MeshLambertMaterial({ vertexColors: true }));
    // Maa: ruoho ja hiekkainen lattia labyrintin alla
    const [Wm, Hm] = A.koko.max;
    const ruoho = new T.Mesh(seuraa(new T.PlaneGeometry(400, 400)), seuraa(new T.MeshLambertMaterial({ color: V.ruoho })));
    ruoho.rotation.x = -PI / 2; ruoho.position.y = -0.01; ruoho.receiveShadow = true;
    this.lab.add(ruoho);
    this.lattiaMat = seuraa(new T.MeshLambertMaterial({ color: V.polku }));
    this.lattia = new T.Mesh(seuraa(new T.PlaneGeometry(1, 1)), this.lattiaMat);
    this.lattia.rotation.x = -PI / 2; this.lattia.receiveShadow = true;
    this.lab.add(this.lattia);

    // Pensasaidat (yksi InstancedMesh, mahtuu suurin labyrintti)
    const aitaGeo = seuraa(yhdista(T, [
      osa(T, new T.BoxGeometry(1, A.aitaKorkeus, 1).translate(0, A.aitaKorkeus / 2, 0), V.aitaAla, V.aitaYla),
    ]));
    this.aidat = new T.InstancedMesh(aitaGeo, lambert, (Wm + 1) * (Hm + 1) * 2);
    this.aidat.count = 0; this.aidat.frustumCulled = false;
    this.aidat.setColorAt(0, new T.Color(1, 1, 1));
    this.lab.add(this.aidat);
    // Pyöreät pensaat aitojen kulmiin (pehmentää ulkonäköä)
    const pallo = seuraa(osa(T, new T.IcosahedronGeometry(1, 1), V.aitaAla, V.aitaYla));
    this.pallot = new T.InstancedMesh(pallo, lambert, (Wm + 1) * (Hm + 1));
    this.pallot.count = 0; this.pallot.frustumCulled = false;
    this.lab.add(this.pallot);

    // Napit (kerättävät) ja aarre
    const nappi = (() => {
      const o = [osa(T, new T.CylinderGeometry(0.28, 0.28, 0.08, 16).rotateX(PI / 2), V.nappi, V.nappi)];
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
        o.push(osa(T, new T.CylinderGeometry(0.04, 0.04, 0.1, 8).rotateX(PI / 2).translate(dx * 0.07, dy * 0.07, 0), V.nappiReika, V.nappiReika));
      }
      return yhdista(T, o);
    })();
    this.napit = new T.InstancedMesh(seuraa(nappi), lambert, Wm * Hm);
    this.napit.count = 0; this.napit.frustumCulled = false;
    this.lab.add(this.napit);
    this.aarre = new T.Group();
    const arkku = new T.Mesh(seuraa(yhdista(T, [
      osa(T, new T.BoxGeometry(0.9, 0.5, 0.6).translate(0, 0.25, 0), V.arkku, V.arkku),
      osa(T, new T.CylinderGeometry(0.3, 0.3, 0.9, 12, 1, false, 0, PI).rotateZ(PI / 2).translate(0, 0.5, 0), V.arkkuKansi, V.arkkuKansi),
      osa(T, new T.BoxGeometry(0.16, 0.2, 0.05).translate(0, 0.45, 0.31), V.kulta, V.kulta),
    ])), lambert);
    arkku.castShadow = true;
    this.aarre.add(arkku);
    // Valopilari: näkyy kauas pensaiden yli
    const pilariMat = seuraa(new T.MeshBasicMaterial({ color: V.kulta, transparent: true, opacity: A.maali.pilariNakyvyys, depthWrite: false }));
    const pilari = new T.Mesh(seuraa(new T.CylinderGeometry(0.35, 0.5, A.maali.pilariKorkeus, 12, 1, true)), pilariMat);
    pilari.position.y = A.maali.pilariKorkeus / 2;
    this.aarre.add(pilari);
    this.lab.add(this.aarre);

    // Suuntanuolet risteyksessä (vasen sininen, oikea punainen, suoraan keltainen, takaisin harmaa)
    const nuoliGeo = seuraa((() => {
      const s = new T.Shape();
      s.moveTo(0, 0.55); s.lineTo(0.42, 0.05); s.lineTo(0.16, 0.05); s.lineTo(0.16, -0.45);
      s.lineTo(-0.16, -0.45); s.lineTo(-0.16, 0.05); s.lineTo(-0.42, 0.05); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false });
      g.rotateX(-PI / 2);                              // makaa lattialla, kärki osoittaa -Z
      return g;
    })());
    const nuoliVarit = [V.nuoliSuoraan, ctx.cfg.varit.oikea, V.nuoliTaakse, ctx.cfg.varit.vasen];
    this.nuolet = nuoliVarit.map((c) => {
      const m = new T.Mesh(nuoliGeo, seuraa(new T.MeshBasicMaterial({ color: c })));
      m.visible = false; this.lab.add(m); return m;
    });

    this.hiukkaset = new Hiukkaset(T, this.lab, 120);
    this.m4 = new T.Matrix4(); this.p3 = new T.Vector3(); this.q = new T.Quaternion(); this.s3 = new T.Vector3(); this.c = new T.Color();
    this.Y = new T.Vector3(0, 1, 0);

    // Kartta (DOM-kangas)
    const kv = this.kartta = document.createElement('canvas');
    const K = A.kartta;
    kv.width = kv.height = K.koko * 2;
    Object.assign(kv.style, { position: 'fixed', left: K.reuna + 'px', bottom: K.reuna + 'px', width: K.koko + 'px', height: K.koko + 'px',
      zIndex: 5, pointerEvents: 'none', filter: 'drop-shadow(0 4px 10px rgba(0,0,0,.35))' });
    document.body.appendChild(kv);
    this.kg = kv.getContext('2d');

    this.taso = 0;
    this.puhuttu = 0;
    this.uusiLabyrintti();
  }

  // ---------- Labyrintin rakennus ----------
  uusiLabyrintti() {
    const T = this.T, C = A.ruutu, V = A.varit;
    const W = Math.min(A.koko.max[0], A.koko.alku[0] + this.taso * A.koko.kasvu);
    const H = Math.min(A.koko.max[1], A.koko.alku[1] + this.taso * A.koko.kasvu);
    const L = this.L = teeLabyrintti(W, H, A.silmukat, Math.random);
    const { m4, p3, q, s3 } = this;
    let n = 0;
    const aita = (x, z, pitkin) => {                   // pitkin = true: aita X-suunnassa
      const pit = C + A.aitaPaksuus;
      s3.set(pitkin ? pit : A.aitaPaksuus, 1, pitkin ? A.aitaPaksuus : pit);
      q.identity(); p3.set(x, 0, z);
      this.aidat.setMatrixAt(n, m4.compose(p3, q, s3));
      const v = 0.88 + Math.random() * 0.2;
      this.aidat.setColorAt(n, this.c.setRGB(v, v, v));
      n++;
    };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const a = L.auki[L.k(i, j)];
      if (!a[0]) aita(i * C, -(j + 0.5) * C, true);
      if (!a[1]) aita((i + 0.5) * C, -j * C, false);
      if (j === 0 && !a[2]) aita(i * C, 0.5 * C, true);
      if (i === 0 && !a[3]) aita(-0.5 * C, -j * C, false);
    }
    this.aidat.count = n;
    this.aidat.instanceMatrix.needsUpdate = true;
    if (this.aidat.instanceColor) this.aidat.instanceColor.needsUpdate = true;
    // Kulmapensaat
    let m = 0;
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
      const r = A.aitaPaksuus * 0.75;
      s3.set(r, r * 0.9, r); q.identity(); p3.set((i - 0.5) * C, A.aitaKorkeus, -(j - 0.5) * C);
      this.pallot.setMatrixAt(m++, m4.compose(p3, q, s3));
    }
    this.pallot.count = m; this.pallot.instanceMatrix.needsUpdate = true;
    // Lattia labyrintin kokoiseksi
    this.lattia.scale.set(W * C, H * C, 1);
    this.lattia.position.set((W - 1) * C / 2, 0.005, -(H - 1) * C / 2);
    // Napit satunnaisiin ruutuihin (ei lähtöön eikä maaliin)
    this.nappiRuudut = new Set();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if ((i === 0 && j === 0) || (i === L.maali[0] && j === L.maali[1])) continue;
      if (Math.random() < A.napit.osuus) this.nappiRuudut.add(L.k(i, j));
    }
    this.nappiLista = [...this.nappiRuudut];
    this.napit.count = this.nappiLista.length;
    this.aarre.position.set(L.maali[0] * C, 0, -L.maali[1] * C);
    this.aarre.visible = true;
    this.kayty = new Set([0]);
    // Lähtö: ruutu (0,0), katse avoimeen suuntaan
    this.i = 0; this.j = 0;
    this.d = [0, 1].find((d) => L.auki[0][d]) ?? 0;
    this.h = this.hGoal = this.d * PI / 2;
    this.t = 0; this.tila = 'aloitus'; this.ajastin = A.alkuViive;
    this.kaantymassa = false;
    this.paivitaNuolet();
  }

  // ---------- Kulku ----------
  start() {}

  onEvent(e) {
    if (e.type === 'jump' && (this.tila === 'valinta' || this.tila === 'umpikuja')) this.kaanny(TAAKSE(this.d), PI);
  }

  avoin(d) { return this.L.auki[this.L.k(this.i, this.j)][d]; }

  // Saavuttiin ruudun keskelle: kerää, tarkista maali, päätä jatketaanko vai pysähdytäänkö valitsemaan
  saavu() {
    const L = this.L, kk = L.k(this.i, this.j);
    this.kayty.add(kk);
    if (this.nappiRuudut.has(kk)) {
      this.nappiRuudut.delete(kk);
      this.ctx.round.osuma(A.napit.pisteet, { paikka: this.maailmaan(this.i * A.ruutu, 1.0, -this.j * A.ruutu) });
      this.hiukkaset.purske(this.i * A.ruutu, 0.8, -this.j * A.ruutu, A.varit.nappiPurske, 10, 2.5, 0.05, 0.5, 1, 3);
    }
    if (this.i === L.maali[0] && this.j === L.maali[1]) { this.maaliin(); return; }
    const ulos = [this.d, VASEN(this.d), OIKEA(this.d)].filter((d) => this.avoin(d));
    if (ulos.length === 0) { this.tila = 'umpikuja'; this.ajastin = A.umpikujaAika; this.puhu(A.puhe.umpikuja); }
    else if (ulos.length === 1) {                      // käytävä tai nurkka: jatketaan itsestään
      if (ulos[0] === this.d) this.tila = 'kulku';
      else this.kaanny(ulos[0], ulos[0] === OIKEA(this.d) ? PI / 2 : -PI / 2);
    } else {
      this.tila = 'valinta';
      this.keskella = this.ctx.motion.state.lane === 0;   // sivuaskel lasketaan vasta, kun on käyty keskellä
      this.puhu(A.puhe.risteys);
    }
    this.paivitaNuolet();
  }

  kaanny(d, kulma) {
    this.d = d; this.hGoal += kulma; this.tila = 'kaanto'; this.paivitaNuolet();
  }

  maaliin() {
    const r = this.ctx.round, C = A.ruutu;
    r.osuma(A.maali.pisteet, { paikka: this.maailmaan(this.i * C, 1.2, -this.j * C) });
    this.ctx.audio.soita('voitto');
    this.puhu(A.puhe.maali, true);
    for (const c of A.varit.konfetti) this.hiukkaset.purske(this.i * C, 1.0, -this.j * C, c, 14, 5, 0.06, 1.2, 1, 3);
    this.aarre.visible = false;
    this.tila = 'maali'; this.ajastin = A.maali.juhlaAika;
    this.paivitaNuolet();
  }

  puhu(teksti, aina = false) {
    if (!teksti) return;
    if (!aina && this.puhuttu >= A.puhe.maxKertoja) return;
    this.puhuttu++;
    this.ctx.audio.puhu(teksti);
  }

  maailmaan(x, y, z) { return this.lab.localToWorld(new this.T.Vector3(x, y, z)); }

  update(dt) {
    dt = Math.min(dt, 0.05);
    const st = this.ctx.motion.state, C = A.ruutu;
    const auto = this.ctx.asetukset.automaattiJuoksu !== false;
    const kavely = st.run.active ? st.run.speed : 0;
    const v = Math.max(auto ? A.nopeus.auto : 0, A.nopeus.kavely * kavely);

    if (this.tila === 'aloitus') { if ((this.ajastin -= dt) <= 0) this.saavu(); }
    else if (this.tila === 'kulku') {
      this.t += v * dt / C;
      if (this.t >= 1) { this.t = 0; this.i += DI[this.d]; this.j += DJ[this.d]; this.saavu(); }
    } else if (this.tila === 'kaanto') {
      const ero = this.hGoal - this.h, askel = (PI / 2) / A.kaantoAika * dt;
      if (Math.abs(ero) <= askel) { this.h = this.hGoal; this.tila = this.avoin(this.d) ? 'kulku' : 'valinta'; this.paivitaNuolet(); }
      else this.h += Math.sign(ero) * askel;
    } else if (this.tila === 'valinta') {
      if (st.lane === 0) this.keskella = true;
      if (this.keskella && st.lane === -1 && this.avoin(VASEN(this.d))) { this.keskella = false; this.kaanny(VASEN(this.d), -PI / 2); }
      else if (this.keskella && st.lane === 1 && this.avoin(OIKEA(this.d))) { this.keskella = false; this.kaanny(OIKEA(this.d), PI / 2); }
      else if (kavely > A.suoraanKavely && this.avoin(this.d)) { this.tila = 'kulku'; this.paivitaNuolet(); }
    } else if (this.tila === 'umpikuja') {
      if ((this.ajastin -= dt) <= 0) this.kaanny(TAAKSE(this.d), PI);
    } else if (this.tila === 'maali') {
      if ((this.ajastin -= dt) <= 0) { this.taso++; this.uusiLabyrintti(); }
    }

    // Labyrintti Naksun ympärille: paikka P ja suunta h -> Naksu origossa katse -Z:aan
    const px = (this.i + DI[this.d] * (this.tila === 'kulku' ? this.t : 0)) * C;
    const pz = -(this.j + DJ[this.d] * (this.tila === 'kulku' ? this.t : 0)) * C;
    const h = this.h, cs = Math.cos(h), sn = Math.sin(h);
    this.lab.rotation.y = h;
    this.lab.position.set(-(px * cs + pz * sn), 0, -(-px * sn + pz * cs));
    this.px = px; this.pz = pz;

    this.animoi(dt);
    this.piirraKartta();
  }

  paivitaNuolet() {
    const n = this.nuolet;
    for (const m of n) m.visible = false;
    if (this.tila !== 'valinta' && this.tila !== 'umpikuja') return;
    const C = A.ruutu, x0 = this.i * C, z0 = -this.j * C;
    const nayta = (k, d) => {
      const m = n[k];
      m.visible = true;
      m.position.set(x0 + DI[d] * A.nuoli.etaisyys, A.nuoli.korkeus, z0 - DJ[d] * A.nuoli.etaisyys);
      m.rotation.y = -d * PI / 2;
    };
    if (this.tila === 'umpikuja') { nayta(2, TAAKSE(this.d)); return; }
    if (this.avoin(this.d)) nayta(0, this.d);
    if (this.avoin(OIKEA(this.d))) nayta(1, OIKEA(this.d));
    if (this.avoin(VASEN(this.d))) nayta(3, VASEN(this.d));
    nayta(2, TAAKSE(this.d));
  }

  animoi(dt) {
    this.aika = (this.aika || 0) + dt;
    const { m4, p3, q, s3 } = this, C = A.ruutu;
    for (let k = 0; k < this.nappiLista.length; k++) {
      const kk = this.nappiLista[k];
      if (!this.nappiRuudut.has(kk)) { this.napit.setMatrixAt(k, m4.makeScale(0, 0, 0)); continue; }
      const i = kk % this.L.W, j = Math.floor(kk / this.L.W);
      q.setFromAxisAngle(this.Y, this.aika * 2 + k);
      p3.set(i * C, 0.9 + Math.sin(this.aika * 3 + k) * 0.08, -j * C); s3.set(1, 1, 1);
      this.napit.setMatrixAt(k, m4.compose(p3, q, s3));
    }
    this.napit.instanceMatrix.needsUpdate = true;
    const pulssi = 1 + Math.sin(this.aika * 6) * 0.08;
    for (const m of this.nuolet) if (m.visible) m.scale.set(pulssi, 1, pulssi);
    this.aarre.rotation.y = Math.sin(this.aika) * 0.3;
    this.hiukkaset.update(dt);
  }

  // ---------- Kartta: koko labyrintti, kääntyy niin että ylös = Naksun katsesuunta ----------
  piirraKartta() {
    const g = this.kg, K = A.kartta, S = K.koko * 2, L = this.L, C = A.ruutu;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.fillStyle = K.tausta; g.strokeStyle = K.reunus; g.lineWidth = 8;
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 6, 0, PI * 2); g.fill(); g.stroke();
    const yks = (S * 0.82) / (Math.hypot(L.W, L.H) * C);   // metri -> pikseli, koko labyrintti mahtuu ympyrään
    g.translate(S / 2, S / 2);
    g.rotate(-this.h);
    g.scale(yks, yks);
    g.translate(-(L.W - 1) * C / 2, (L.H - 1) * C / 2);      // labyrintin keskipiste origoon
    // Käydyt ruudut
    g.fillStyle = K.kayty;
    for (const kk of this.kayty) { const i = kk % L.W, j = Math.floor(kk / L.W); g.fillRect(i * C - C / 2, -j * C - C / 2, C, C); }
    // Seinät
    g.strokeStyle = K.seina; g.lineWidth = A.aitaPaksuus * 1.2; g.lineCap = 'round';
    g.beginPath();
    for (let j = 0; j < L.H; j++) for (let i = 0; i < L.W; i++) {
      const a = L.auki[L.k(i, j)], x = i * C, z = -j * C, h = C / 2;
      if (!a[0]) { g.moveTo(x - h, z - h); g.lineTo(x + h, z - h); }
      if (!a[1]) { g.moveTo(x + h, z - h); g.lineTo(x + h, z + h); }
      if (j === 0 && !a[2]) { g.moveTo(x - h, z + h); g.lineTo(x + h, z + h); }
      if (i === 0 && !a[3]) { g.moveTo(x - h, z - h); g.lineTo(x - h, z + h); }
    }
    g.stroke();
    // Napit
    g.fillStyle = K.nappi;
    for (const kk of this.nappiRuudut) { const i = kk % L.W, j = Math.floor(kk / L.W); g.beginPath(); g.arc(i * C, -j * C, C * 0.12, 0, PI * 2); g.fill(); }
    // Aarre (tähti)
    if (this.aarre.visible) {
      const [mi, mj] = L.maali;
      g.save(); g.translate(mi * C, -mj * C); g.rotate(this.h);
      g.fillStyle = K.aarre; g.beginPath();
      for (let k = 0; k < 10; k++) { const r = (k % 2 ? 0.16 : 0.38) * C, a = k * PI / 5 - PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fill(); g.restore();
    }
    // Naksu: nuoli kulkusuuntaan
    g.save(); g.translate(this.px, this.pz); g.rotate(this.h);
    g.fillStyle = K.naksu; g.strokeStyle = '#fff'; g.lineWidth = C * 0.06;
    g.beginPath(); g.moveTo(0, -C * 0.34); g.lineTo(C * 0.26, C * 0.24); g.lineTo(0, C * 0.1); g.lineTo(-C * 0.26, C * 0.24); g.closePath();
    g.fill(); g.stroke(); g.restore();
  }

  dispose() {
    const ctx = this.ctx;
    ctx.scene.remove(this.lab);
    for (const m of [this.aidat, this.pallot, this.napit]) m.dispose();
    for (const o of this.vapaa) if (o.dispose) o.dispose();
    this.hiukkaset.dispose(this.lab);
    this.kartta.remove();
    if (ctx.world.path && this.polkuNakyi !== undefined) ctx.world.path.visible = this.polkuNakyi;
    ctx.world.resetSky();
    ctx.world.setCamera();
  }
}
