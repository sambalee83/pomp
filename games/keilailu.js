// Keilailu: heilauta kättä alakautta ja heitä pallo radalle. Sivuaskel siirtää heittopaikkaa,
// käden sivuttaisliike heittohetkellä kääntää suuntaa. Kaksi heittoa per ruutu, kaato (kaikki 10) antaa bonuksen.
// Helpolla tasolla radan reunoilla on puskurit (pallo ei putoa kouruun).
//
// Heiton tunnistus (motion.state.hands, kehoyksiköt S, y alaspäin lantiosta): käsi käy alhaalla (heilautus taakse),
// sitten nousee nopeasti ylös eteen. Pallo lähtee, kun käsi ohittaa vapautuskorkeuden ylöspäin liikkuessaan.
// Fysiikka on yksinkertainen ja oma: pallo ja keilat ovat ympyröitä lattiatasossa, kaatuminen on animaatio.
import { CONFIG } from '../config.js';
import { createWorld } from '../engine/environment.js';
import { vari, yhdista, Hiukkaset } from './peliosat.js';

export const ASETUKSET = CONFIG.keilailu; // säätöarvot: config.js

const A = ASETUKSET;
const PI = Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;

export default class Keilailu {
  static id = 'keilailu';
  static nimi = 'Keilailu';
  static kuvake = '🎳';
  static kamera = 'takaa';

  constructor(ctx) {
    this.ctx = ctx;
    const T = this.T = ctx.THREE, R = A.rata, V = A.varit;
    this.vapaa = [];
    const seuraa = (o) => (this.vapaa.push(o), o);
    this.grp = new T.Group(); this.grp.name = 'keilailu';
    ctx.scene.add(this.grp);
    this.maailma = null;
    try { this.maailma = createWorld({ THREE: T, world: ctx.world, scene: ctx.scene, cfg: ctx.cfg }, { tyyppi: 'rata' }); }
    catch (e) { console.warn('Ympäristöä ei voitu luoda:', e); if (ctx.world.path) ctx.world.path.visible = false; }
    this.zoom = 0;
    this.asetaKamera();

    // --- Rata ---
    const loppu = -R.pituus - R.takaosa;                 // radan takareuna (keilojen takana kuoppa)
    const pituus = R.alku - loppu;
    const radanTex = seuraa(this.radanKuva(T));
    const rata = new T.Mesh(seuraa(new T.PlaneGeometry(R.leveys, pituus)), seuraa(new T.MeshLambertMaterial({ map: radanTex })));
    rata.rotation.x = -PI / 2; rata.position.set(0, 0.02, (R.alku + loppu) / 2); rata.receiveShadow = true;
    this.grp.add(rata);
    const lambert = seuraa(new T.MeshLambertMaterial({ vertexColors: true }));
    const laatikko = (w, h, d, c, x, y, z) => { const g = vari(T, new T.BoxGeometry(w, h, d), c); g.translate(x, y, z); return g; };
    const osat = [];
    for (const s of [-1, 1]) {
      const kx = s * (R.leveys / 2 + R.kouru / 2);
      const kouru = vari(T, new T.CylinderGeometry(R.kouru / 2, R.kouru / 2, pituus, 12, 1, true, -PI / 2, PI), V.kouru);
      kouru.rotateX(PI / 2); kouru.translate(kx, R.kouru / 2 + 0.005, (R.alku + loppu) / 2); osat.push(kouru);
      osat.push(laatikko(R.reunaLeveys, R.reunaKorkeus, pituus, V.reuna, s * (R.leveys / 2 + R.kouru + R.reunaLeveys / 2), R.reunaKorkeus / 2, (R.alku + loppu) / 2));
    }
    // Takaseinä ja kuoppa keilojen takana
    const leveys = R.leveys + 2 * (R.kouru + R.reunaLeveys);
    osat.push(laatikko(leveys, 0.04, R.takaosa, V.kuoppa, 0, 0.005, -R.pituus - R.takaosa / 2 - 0.6));
    osat.push(laatikko(leveys, R.seinaKorkeus, 0.15, V.seina, 0, R.seinaKorkeus / 2, loppu));
    osat.push(laatikko(leveys, 0.18, 0.2, V.seinaReuna, 0, R.seinaKorkeus, loppu + 0.05));
    const runko = new T.Mesh(seuraa(yhdista(T, osat)), seuraa(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
    runko.receiveShadow = true;
    this.grp.add(runko);
    // Puskurit (helppo taso): pyöreät kumireunat kourujen päällä
    this.puskurit = ctx.asetukset.vaikeus === 'helppo' && A.puskuritHelpolla;
    if (this.puskurit) {
      const pg = [];
      for (const s of [-1, 1]) {
        const g = vari(T, new T.CylinderGeometry(0.06, 0.06, R.pituus + 0.5, 10), V.puskuri);
        g.rotateX(PI / 2); g.translate(s * (R.leveys / 2 + 0.05), 0.12, -R.pituus / 2 + 0.25); pg.push(g);
      }
      this.grp.add(new T.Mesh(seuraa(yhdista(T, pg)), lambert));
    }

    // --- Keilat (10, InstancedMesh) ---
    const K = A.keilat;
    const prof = K.profiili.map(([r, y]) => new T.Vector2(r * K.korkeus, y * K.korkeus));
    const keilaGeo = vari(T, new T.LatheGeometry(prof, 14), (x, y) => {
      const h = y / K.korkeus;
      return K.raidat.some(([a, b]) => h >= a && h <= b) ? V.keilaRaita : V.keila;
    });
    keilaGeo.computeVertexNormals();
    this.keilaMesh = new T.InstancedMesh(seuraa(keilaGeo), lambert, 10);
    this.keilaMesh.castShadow = true; this.keilaMesh.frustumCulled = false;
    this.keilaMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.grp.add(this.keilaMesh);
    this.keilat = [];
    for (let rivi = 0; rivi < 4; rivi++) for (let k = 0; k <= rivi; k++) {
      this.keilat.push({ kx: (k - rivi / 2) * K.valiX, kz: -R.pituus - rivi * K.valiZ,
        x: 0, z: 0, vx: 0, vz: 0, pystyssa: true, kaatuu: 0, kulma: 0, ax: 1, az: 0, poissa: false, heilu: 0, korkeus: 1 });
    }

    // --- Pallo ---
    const P = A.pallo;
    const reiat = [[0, 1, 0], [0.32, 0.92, 0.2], [-0.32, 0.92, 0.2]].map((v) => new T.Vector3(...v).normalize());
    const palloGeo = vari(T, new T.SphereGeometry(P.sade, 24, 16), (x, y, z) => {
      const n = new T.Vector3(x, y, z).normalize();
      return reiat.some((r) => n.dot(r) > 0.975) ? V.palloReika : (n.y > 0.55 && n.x > 0.2 ? V.palloKiilto : V.pallo);
    });
    this.pallo = new T.Mesh(seuraa(palloGeo), seuraa(new T.MeshLambertMaterial({ vertexColors: true, emissive: V.pallo, emissiveIntensity: 0.12 })));
    this.pallo.castShadow = true;
    this.grp.add(this.pallo);
    this.pallonTila = { x: 0, z: 0, vx: 0, vz: 0, kourussa: false, poissa: false };

    this.hiukkaset = new Hiukkaset(T, this.grp, 120);
    this.m4 = new T.Matrix4(); this.p3 = new T.Vector3(); this.q = new T.Quaternion(); this.s3 = new T.Vector3(1, 1, 1);
    this.aks = new T.Vector3(); this.v3 = new T.Vector3();

    this.ruudunHeitto = 1;                  // 1 tai 2
    this.kaadetutAlussa = 0;                // ennen tätä heittoa kaatuneet (toisessa heitossa)
    this.ohjeKerrat = 0;
    this.nostaKaikki();
    this.uusiHeitto();
  }

  // Radan kuva: puulankut, tähtäysnuolet ja pisteet (canvas)
  radanKuva(T) {
    const R = A.rata, V = A.varit, w = 256, h = 2048;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const lankut = 16;
    for (let i = 0; i < lankut; i++) {
      g.fillStyle = i % 2 ? V.puu : V.puuVaalea;
      g.fillRect(i * w / lankut, 0, w / lankut, h);
    }
    g.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 1; i < lankut; i++) g.fillRect(i * w / lankut - 1, 0, 2, h);
    const pituus = R.alku + R.pituus + R.takaosa;
    const yZ = (z) => (R.alku - z) / pituus * h;       // z (m) -> kuvan y
    // Heittoviiva ja tähtäysnuolet
    g.fillStyle = V.viiva; g.fillRect(0, yZ(R.heittoviiva) - 4, w, 8);
    g.fillStyle = V.nuoli;
    for (let k = 1; k < 8; k++) {
      const x = k * w / 8, y = yZ(R.nuoletZ) + Math.abs(k - 4) * 22;
      g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x + 9, y); g.lineTo(x - 9, y); g.closePath(); g.fill();
    }
    // Keilojen paikat
    g.fillStyle = 'rgba(120,60,20,0.35)';
    const K = A.keilat;
    for (let rivi = 0; rivi < 4; rivi++) for (let k = 0; k <= rivi; k++) {
      g.beginPath(); g.arc(w / 2 + (k - rivi / 2) * K.valiX / R.leveys * w, yZ(-R.pituus - rivi * K.valiZ), 6, 0, PI * 2); g.fill();
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  asetaKamera() {
    const K = A.kamera, Z = A.zoom, t = this.zoom;
    this.ctx.world.setCamera({ taakse: lerp(K.taakse, Z.taakse, t), korkeus: lerp(K.korkeus, Z.korkeus, t),
      alas: lerp(K.alas, Z.alas, t), kuvakulma: lerp(this.ctx.cfg.kamera3d.kuvakulma, Z.kuvakulma, t) });
  }

  // ---------- Kulku ----------
  start() {}

  onEvent() {}

  nostaKaikki() {
    for (const k of this.keilat) {
      k.x = k.kx; k.z = k.kz; k.vx = k.vz = 0; k.pystyssa = true; k.kaatuu = 0; k.kulma = 0; k.poissa = false; k.heilu = 0; k.korkeus = 1;
    }
  }

  uusiHeitto() {
    this.tila = 'valmis';
    this.viritetty = false;                // käsi pitää käydä alhaalla ennen heittoa
    this.alhaallaAika = 9;
    const P = this.pallonTila;
    P.kourussa = false; P.poissa = false; P.vx = P.vz = 0;
    this.pallo.visible = true;
    if (this.ohjeKerrat < A.puhe.ohjeKertoja) { this.ohjeKerrat++; this.ctx.audio.puhu(A.puhe.ohje); }
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.aika = (this.aika || 0) + dt;
    const tavoite = this.tila === 'vierii' || this.tila === 'laskenta' ? 1 : 0;
    const uusi = this.zoom + (tavoite - this.zoom) * (1 - Math.exp(-dt * A.zoom.nopeus));
    if (Math.abs(uusi - this.zoom) > 1e-4) { this.zoom = uusi; this.asetaKamera(); }

    if (this.tila === 'valmis') this.odotaHeittoa(dt);
    else if (this.tila === 'vierii' || this.tila === 'laskenta') {
      const n = A.fysiikka.alaAskeleet;
      for (let i = 0; i < n; i++) this.fysiikka(dt / n);
      if (this.tila === 'vierii' && (this.pallonTila.poissa || this.pallonTila.z < -A.rata.pituus - A.rata.takaosa + 0.3)) {
        this.tila = 'laskenta'; this.ajastin = A.laskentaAika; this.pallonTila.poissa = true;
      }
      if (this.tila === 'laskenta') {
        this.ajastin -= dt;
        const liikkeessa = this.keilat.some((k) => !k.poissa && Math.hypot(k.vx, k.vz) > 0.05);
        if (this.ajastin <= 0 || (!liikkeessa && this.ajastin < A.laskentaAika - A.minLaskenta)) this.laske();
      }
    } else if (this.tila === 'nosto') {
      this.ajastin -= dt;
      const t = clamp(1 - this.ajastin / A.nostoAika, 0, 1);
      for (const k of this.keilat) if (this.nostoKaikki || !k.pystyssa) k.korkeus = this.nostoKaikki ? (t < 0.5 ? 1 - t * 2 : (t - 0.5) * 2) : 1 - t;
      if (this.nostoKaikki && t >= 0.5 && !this.nostettu) { this.nostettu = true; this.nostaKaikki(); for (const k of this.keilat) k.korkeus = 0; }
      if (this.ajastin <= 0) {
        for (const k of this.keilat) { if (!k.pystyssa) k.poissa = true; k.korkeus = k.poissa ? 0 : 1; }
        this.uusiHeitto();
      }
    }
    this.piirra(dt);
    this.hiukkaset.update(dt);
    if (this.maailma) this.maailma.update(dt, 0);
  }

  // Heittokäsi: oikea, ellei vasen heilu selvästi nopeammin
  heittokasi() {
    const H = this.ctx.motion.state.hands;
    if (H.left.visible && (!H.right.visible || (H.left.speed > A.heitto.minNousu && H.left.speed > H.right.speed * 1.3))) return ['left', H.left];
    return ['right', H.right];
  }

  odotaHeittoa(dt) {
    const H = A.heitto, [puoli, h] = this.heittokasi();
    const av = this.ctx.avatar, P = this.pallonTila, R = A.rata;
    // Pallo kädessä
    const w = av.ready ? av.hand(puoli) : null;
    if (w) {
      this.ctx.scene.worldToLocal(w);
      P.x = w.x; P.z = w.z; this.pallo.position.set(w.x, Math.max(A.pallo.sade, w.y - A.pallo.sade * 0.6), w.z);
    }
    if (!h.visible) return;
    if (h.y > H.alaRaja) { this.viritetty = true; this.alhaallaAika = 0; } else this.alhaallaAika += dt;
    // Vapautus: käsi nousee nopeasti ja ohittaa vapautuskorkeuden, kun se on hetki sitten käynyt alhaalla
    if (this.viritetty && this.alhaallaAika < H.maxNousuAika && h.y < H.vapautusY && -h.vy > H.minNousu) {
      const voima = clamp((-h.vy - H.minNousu) / (H.taysiNousu - H.minNousu), 0, 1);
      const nopeus = lerp(A.pallo.minNopeus, A.pallo.maxNopeus, voima);
      const kulma = clamp(h.vx * H.suuntaKerroin, -H.maxKulma, H.maxKulma) * PI / 180;
      const x0 = clamp(av.x * H.paikkaKerroin, -R.leveys / 2 + A.pallo.sade, R.leveys / 2 - A.pallo.sade);
      P.x = x0; P.z = R.heittoviiva; P.vx = Math.sin(kulma) * nopeus; P.vz = -Math.cos(kulma) * nopeus;
      P.kourussa = false; P.poissa = false;
      this.kaadetutAlussa = this.keilat.filter((k) => !k.pystyssa || k.poissa).length;
      this.tila = 'vierii';
      this.ctx.audio.soita('viuh');
    }
  }

  // ---------- Fysiikka ----------
  fysiikka(dt) {
    const R = A.rata, K = A.keilat, P = this.pallonTila, F = A.fysiikka, rp = A.pallo.sade;
    if (!P.poissa) {
      P.x += P.vx * dt; P.z += P.vz * dt;
      const sp = Math.hypot(P.vx, P.vz), hid = Math.max(0, sp - F.palloKitka * dt) / (sp || 1);
      P.vx *= hid; P.vz *= hid;
      const raja = R.leveys / 2 - rp * 0.3;
      if (!P.kourussa && Math.abs(P.x) > raja) {
        if (this.puskurit) { P.x = Math.sign(P.x) * raja; P.vx = -P.vx * F.puskuriJousto; this.ctx.audio.soita('pomppu'); }
        else { P.kourussa = true; P.vx = 0; this.ctx.audio.soita('napsu'); }
      }
      if (P.kourussa) P.x += (Math.sign(P.x) * (R.leveys / 2 + R.kouru / 2) - P.x) * Math.min(1, dt * 12);
      if (sp < 0.15 && P.z > -R.pituus) P.vz = -0.3;   // ei jäädä radalle seisomaan
    }
    // Pallo - keila
    for (const k of this.keilat) {
      if (k.poissa || P.poissa || P.kourussa) continue;
      const dx = k.x - P.x, dz = k.z - P.z, d = Math.hypot(dx, dz), r = rp + K.sade;
      if (d >= r || d < 1e-6) continue;
      const nx = dx / d, nz = dz / d;
      const vn = (P.vx - k.vx) * nx + (P.vz - k.vz) * nz;
      if (vn <= 0) continue;
      const mP = F.palloMassa, mK = 1, j = 2 * vn / (mP + mK) * F.jousto;
      k.vx += j * mP * nx; k.vz += j * mP * nz;
      P.vx -= j * mK * nx; P.vz -= j * mK * nz;
      k.x = P.x + nx * r; k.z = P.z + nz * r;
      this.osui(k);
    }
    // Keila - keila
    const ks = this.keilat;
    for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) {
      const k1 = ks[a], k2 = ks[b];
      if (k1.poissa || k2.poissa) continue;
      const dx = k2.x - k1.x, dz = k2.z - k1.z, d = Math.hypot(dx, dz), r = 2 * K.sade * (k1.pystyssa && k2.pystyssa ? 1 : F.kaatunutUlottuma);
      if (d >= r || d < 1e-6) continue;
      const nx = dx / d, nz = dz / d, vn = (k1.vx - k2.vx) * nx + (k1.vz - k2.vz) * nz;
      if (vn <= 0) continue;
      const j = vn * F.jousto;
      k1.vx -= j * nx; k1.vz -= j * nz; k2.vx += j * nx; k2.vz += j * nz;
      if (Math.hypot(k1.vx, k1.vz) > K.kaatoNopeus) this.osui(k1);
      if (Math.hypot(k2.vx, k2.vz) > K.kaatoNopeus) this.osui(k2);
    }
    // Keilojen liike
    for (const k of ks) {
      if (k.poissa) continue;
      k.x += k.vx * dt; k.z += k.vz * dt;
      const sp = Math.hypot(k.vx, k.vz);
      if (sp > 0) { const hid = Math.max(0, sp - F.keilaKitka * dt) / sp; k.vx *= hid; k.vz *= hid; }
      if (k.kaatuu > 0 && k.kaatuu < 1) k.kaatuu = Math.min(1, k.kaatuu + dt / K.kaatumisAika);
      if (Math.abs(k.x) > R.leveys / 2 + R.kouru || k.z < -R.pituus - R.takaosa + 0.2) { k.pystyssa = false; k.kaatuu = 1; k.vx = k.vz = 0; k.poissa = true; }
      if (k.heilu > 0) k.heilu = Math.max(0, k.heilu - dt * 3);
    }
  }

  osui(k) {
    const sp = Math.hypot(k.vx, k.vz), K = A.keilat;
    if (k.pystyssa && sp > K.kaatoNopeus) {
      k.pystyssa = false; k.kaatuu = 0.001;
      k.ax = k.vx / sp; k.az = k.vz / sp;
      if (!this.kolinaT || this.aika - this.kolinaT > 0.08) { this.kolinaT = this.aika; this.ctx.audio.soita('torjunta'); }
    } else if (k.pystyssa) k.heilu = 1;
  }

  // Heitto valmis: lasketaan kaatuneet, pisteet ja seuraava vaihe
  laske() {
    const ctx = this.ctx, r = ctx.round, P = A.pisteet;
    const kaatuneet = this.keilat.filter((k) => !k.pystyssa || k.poissa).length;
    const nyt = kaatuneet - this.kaadetutAlussa;
    const paikka = this.grp.localToWorld(new this.T.Vector3(0, 1.2, -A.rata.pituus - 0.3));
    const kaato = this.ruudunHeitto === 1 && kaatuneet === 10;
    const paikko = this.ruudunHeitto === 2 && kaatuneet === 10;
    if (nyt <= 0) { r.huti(); ctx.audio.soita('virhe'); }
    else r.osuma(nyt * P.keila + (kaato ? P.kaato : paikko ? P.paikko : 0), { paikka });
    if (kaato || paikko) {
      ctx.audio.soita('voitto');
      ctx.audio.puhu(kaato ? A.puhe.kaato : A.puhe.paikko);
      for (const c of A.varit.konfetti) this.hiukkaset.purske(0, 0.8, -A.rata.pituus - 0.4, c, kaato ? 16 : 9, 5, 0.06, 1.2, 1.3, 3);
    }
    this.nostoKaikki = kaatuneet === 10 || this.ruudunHeitto === 2;
    this.ruudunHeitto = this.nostoKaikki ? 1 : 2;
    this.nostettu = false;
    this.tila = 'nosto'; this.ajastin = A.nostoAika;
    this.pallo.visible = false;
  }

  // ---------- Piirto ----------
  piirra(dt) {
    const { m4, p3, q, s3, aks } = this, K = A.keilat, P = this.pallonTila;
    this.keilat.forEach((k, i) => {
      if (k.poissa && k.korkeus <= 0.001) { this.keilaMesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; }
      const kulma = k.kaatuu > 0 ? (PI / 2) * (1 - Math.pow(1 - k.kaatuu, 2)) : Math.sin(this.aika * 30) * 0.08 * k.heilu;
      aks.set(-k.az, 0, k.ax);                             // kaatuu liikkeen suuntaan
      if (aks.lengthSq() < 1e-6) aks.set(1, 0, 0);
      q.setFromAxisAngle(aks.normalize(), kulma);
      p3.set(k.x, 0.02 + (k.kaatuu > 0 ? K.sade * Math.sin(kulma) : 0), k.z);
      s3.set(1, Math.max(0.001, k.korkeus), 1);
      this.keilaMesh.setMatrixAt(i, m4.compose(p3, q, s3));
    });
    this.keilaMesh.instanceMatrix.needsUpdate = true;
    if (this.tila === 'vierii' || this.tila === 'laskenta') {
      if (P.poissa) this.pallo.visible = false;
      else {
        this.pallo.position.set(P.x, A.pallo.sade + (P.kourussa ? -0.06 : 0.02), P.z);
        const sp = Math.hypot(P.vx, P.vz);
        if (sp > 0.01) { this.v3.set(-P.vz / sp, 0, P.vx / sp); this.pallo.rotateOnWorldAxis(this.v3, -sp * dt / A.pallo.sade); }
      }
    }
  }

  dispose() {
    const ctx = this.ctx;
    ctx.scene.remove(this.grp);
    this.keilaMesh.dispose();
    for (const o of this.vapaa) if (o.dispose) o.dispose();
    this.hiukkaset.dispose(this.grp);
    if (this.maailma) { try { this.maailma.dispose(); } catch (e) { console.warn(e); } }
    else if (ctx.world.path) ctx.world.path.visible = true;
    ctx.world.setCamera();
  }
}
