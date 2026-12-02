// Hedelmäsamurai: viipaloi hedelmiä miekalla (oikea käsi) ja vasemmalla kädellä, väistä pommit,
// riko kultainen hedelmä molemmilla. Kuvataan edestä peilikuvana (config hedelma.kamera.tila).
// Rajapinta: games/README.md. Koordinaatit metreinä, hahmo origossa katsoo -Z.
// Huom: pelin sisältö on world.content-ryhmässä, joka peilinäkymässä on käännetty (scale.x = -1),
// joten maailman koordinaatit (avatar.hand) muunnetaan ryhmän omiksi (worldToLocal).
import { CONFIG } from '../config.js';
import { createWorld } from '../engine/environment.js';
import { vari, yhdista, Hiukkaset, Vana, segDist2 } from './peliosat.js';

export const ASETUKSET = CONFIG.hedelma; // säätöarvot: config.js

const A = ASETUKSET;
const NIMET = ['meloni', 'appelsiini', 'omena', 'banaani', 'kulta', 'pommi'];
const PUOLIKKAAT = ['meloni', 'appelsiini', 'omena', 'banaani', 'kulta'];
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const easeBack = (t) => { const c = 1.70158; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };

// ---------- Mallit (primitiiveista, vertex colors, jaettu materiaali) ----------
function kokonainen(T, nimi) {
  const r = A.lajit[nimi].r, P = Math.PI;
  const g = [];
  if (nimi === 'meloni') {
    const s = vari(T, new T.SphereGeometry(1, 24, 14), (x, y, z) => (Math.sin(Math.atan2(z, x) * 5) > 0.1 ? 0x1F8A3B : 0x6CCB4F));
    s.scale(r * 1.15, r, r); g.push(s);
    const k = vari(T, new T.CylinderGeometry(0.02, 0.03, 0.05, 6), 0x5B7A2B); k.translate(0, r, 0); g.push(k);
  } else if (nimi === 'appelsiini') {
    const s = vari(T, new T.SphereGeometry(1, 16, 12), 0xFF9418); s.scale(r, r * 0.95, r); g.push(s);
    const k = vari(T, new T.SphereGeometry(1, 6, 4), 0x4DB84A); k.scale(r * 0.22, r * 0.12, r * 0.22); k.translate(0, r * 0.93, 0); g.push(k);
  } else if (nimi === 'omena') {
    const s = vari(T, new T.SphereGeometry(1, 16, 12), (x, y) => (y > 0.75 ? 0x7ACB2E : 0x9BE04A)); s.scale(r, r * 0.92, r); g.push(s);
    const k = vari(T, new T.CylinderGeometry(0.012, 0.014, 0.07, 5), 0x6B4A2B); k.translate(0, r * 1.0, 0); g.push(k);
    const l = vari(T, new T.SphereGeometry(1, 6, 4), 0x2FA84F); l.scale(0.05, 0.012, 0.025); l.translate(0.05, r * 1.0 + 0.02, 0); g.push(l);
  } else if (nimi === 'banaani') {
    const t = new T.TorusGeometry(r * 0.85, r * 0.27, 7, 14, 2.0);
    t.rotateZ(-1.0 - P / 2);
    vari(T, t, (x, y) => (Math.abs(Math.atan2(y, x) + P / 2) > 0.85 ? 0x6B4A2B : 0xFFE135));
    g.push(t);
  } else if (nimi === 'kulta') {
    const s = vari(T, new T.IcosahedronGeometry(1, 1), (x, y) => (y > 0.3 ? 0xFFEB7A : y < -0.3 ? 0xE09A00 : 0xFFC928));
    s.scale(r, r, r); g.push(s);
    for (let i = 0; i < 6; i++) { // pienet piikit: erottuu kultaisena tähtenä
      const c = vari(T, new T.ConeGeometry(0.035, 0.1, 4), 0xFFF3A0); c.translate(0, r + 0.03, 0);
      c.rotateZ(i * P / 3); c.rotateX(0.3); g.push(c);
    }
  } else { // pommi
    const s = vari(T, new T.SphereGeometry(1, 16, 12), (x, y, z) => (x < -0.4 && y > 0.2 && z > 0.5 ? 0x6E78C8 : 0x2A2E48)); s.scale(r, r, r); g.push(s);
    const n = vari(T, new T.CylinderGeometry(0.05, 0.065, 0.07, 8), 0x555B7A); n.translate(0, r + 0.01, 0); g.push(n);
    const f = vari(T, new T.CylinderGeometry(0.012, 0.012, 0.12, 5), 0x8B5A2B); f.rotateZ(-0.4); f.translate(A.pommit.sulakeX * 0.5, r + 0.09, 0); g.push(f);
    const k = vari(T, new T.IcosahedronGeometry(0.035, 0), 0xFFD23F); k.translate(A.pommit.sulakeX, A.pommit.sulakeY, 0); g.push(k);
  }
  return yhdista(T, g);
}

// Puolikas: kupu (y >= 0) + leikkauspinta (liha + reuna) y = 0, normaali alas.
function puolikas(T, nimi) {
  const o = {
    meloni: { r: [0.275, 0.24, 0.24], kuori: (x, y, z) => (Math.sin(Math.atan2(z, x) * 5) > 0.1 ? 0x1F8A3B : 0x6CCB4F), liha: 0xFF4D63, reuna: 0xE8F5C8, osuus: 0.86, siemenet: 7 },
    appelsiini: { r: [0.14, 0.133, 0.14], kuori: 0xFF9418, liha: 0xFFC24A, reuna: 0xFF9418, osuus: 0.88, siemenet: 0 },
    omena: { r: [0.13, 0.12, 0.13], kuori: 0x9BE04A, liha: 0xFFF6C9, reuna: 0x9BE04A, osuus: 0.92, siemenet: 3 },
    banaani: { r: [0.12, 0.17, 0.12], kuori: 0xFFE135, liha: 0xFFF3C4, reuna: 0xFFE135, osuus: 0.84, siemenet: 0 },
    kulta: { r: [0.22, 0.22, 0.22], kuori: 0xFFC928, liha: 0xFFF3A0, reuna: 0xFFB000, osuus: 0.85, siemenet: 0 },
  }[nimi];
  const [rx, ry, rz] = o.r, g = [];
  const dome = vari(T, new T.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2), o.kuori); dome.scale(rx, ry, rz); g.push(dome);
  const ring = vari(T, new T.RingGeometry(o.osuus, 1, 18), o.reuna); ring.rotateX(Math.PI / 2); ring.scale(rx, 1, rz); g.push(ring);
  const disc = vari(T, new T.CircleGeometry(o.osuus, 18), o.liha); disc.rotateX(Math.PI / 2); disc.scale(rx, 1, rz); g.push(disc);
  for (let i = 0; i < o.siemenet; i++) {
    const a = (i / o.siemenet) * 6.283, d = o.siemenet > 3 ? 0.45 : 0.25;
    const s = vari(T, new T.TetrahedronGeometry(0.018), 0x3A2A1E); s.translate(Math.cos(a) * rx * d, -0.012, Math.sin(a) * rz * d); g.push(s);
  }
  return yhdista(T, g);
}

export default class Hedelma {
  static id = 'hedelma';
  static nimi = 'Hedelmäsamurai';
  static kuvake = '🍉';
  static kamera = 'edesta';

  constructor(ctx) {
    this.ctx = ctx;
    const T = this.T = ctx.THREE;
    this.grp = new T.Group(); this.grp.name = 'hedelmasamurai'; ctx.scene.add(this.grp);
    this.maailma = null;
    try { this.maailma = createWorld({ THREE: T, world: ctx.world, scene: ctx.scene, cfg: ctx.cfg }, { tyyppi: A.maailma }); }
    catch (e) { console.warn('Ympäristöä ei voitu luoda:', e); if (ctx.world.path) ctx.world.path.visible = false; }
    ctx.world.setCamera({ ...A.kamera });

    // Jaetut materiaalit
    this.matSnippet = [];
    const lam = (o) => { const m = new T.MeshLambertMaterial({ vertexColors: true, ...o }); this.matSnippet.push(m); return m; };
    this.matHedelma = lam({});
    this.matKulta = lam({ emissive: 0x5A4200 });
    this.matPommi = lam({ emissive: 0x000000 });
    const mat = (nimi) => (nimi === 'kulta' ? this.matKulta : nimi === 'pommi' ? this.matPommi : this.matHedelma);

    this.geot = [];
    this.kaikki = []; this.puolet = [];
    this.meshit = {}; this.puolimeshit = {};
    for (const n of NIMET) {
      const g = kokonainen(T, n); this.geot.push(g);
      const L = A.lajit[n], m = new T.InstancedMesh(g, mat(n), L.kpl);
      m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.grp.add(m); this.meshit[n] = m;
      for (let i = 0; i < L.kpl; i++) {
        this.kaikki.push({ nimi: n, mesh: m, i, id: this.kaikki.length, on: false, r: L.r * (L.koko || 1) * A.kokoKerroin,
          x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 9, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, age: 0, hitT: 9,
          kulta: 0, puoli: '', rengas: false, tx: 0, tHuippu: 0 });
      }
    }
    for (const n of PUOLIKKAAT) {
      const g = puolikas(T, n); this.geot.push(g);
      const m = new T.InstancedMesh(g, mat(n), 6);
      m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.grp.add(m); this.puolimeshit[n] = m;
      for (let i = 0; i < 6; i++) this.puolet.push({ nimi: n, mesh: m, i, on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, q: new T.Quaternion(), wz: 0, t: 0, lepo: 0, s: 1 });
    }

    // Renkaat (oikea/vasen-merkki) ja varjot
    const nk = this.kaikki.length;
    this.rengasGeo = new T.TorusGeometry(1, 0.1, 6, 18);
    this.rengasMat = new T.MeshBasicMaterial({ color: 0xffffff });
    this.renkaat = new T.InstancedMesh(this.rengasGeo, this.rengasMat, nk);
    this.varjoGeo = new T.CircleGeometry(1, 12); this.varjoGeo.rotateX(-Math.PI / 2);
    this.varjoMat = new T.MeshBasicMaterial({ color: A.varit.varjo, transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.varjot = new T.InstancedMesh(this.varjoGeo, this.varjoMat, nk);
    this.nolla = new T.Matrix4().makeScale(0, 0, 0);
    this.c = new T.Color();
    for (let i = 0; i < nk; i++) { this.renkaat.setColorAt(i, this.c.setHex(0xffffff)); this.renkaat.setMatrixAt(i, this.nolla); this.varjot.setMatrixAt(i, this.nolla); }
    for (const m of [this.renkaat, this.varjot]) { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.grp.add(m); }
    this.varjot.renderOrder = 1;

    this.hiukkaset = new Hiukkaset(T, this.grp, 140);
    this.kadet = ['oikea', 'vasen'].map((puoli) => ({ puoli, kasi: puoli === 'oikea' ? 'right' : 'left', on: false, slash: false, x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, nopeus: 0,
      vana: new Vana(T, this.grp, A.tehoste.vanaPisteita, puoli === 'oikea' ? A.varit.vanaOikea : A.varit.vanaVasen, A.tehoste.vanaElo, A.tehoste.vanaLeveys) }));

    // Työolioita (ei varauksia ruutua kohden)
    this.m4 = new T.Matrix4(); this.p3 = new T.Vector3(); this.s3 = new T.Vector3(); this.q = new T.Quaternion(); this.qs = new T.Quaternion();
    this.eul = new T.Euler(); this.UP = new T.Vector3(0, 1, 0); this.Z = new T.Vector3(0, 0, 1); this.n3 = new T.Vector3();
    this.jono = Array.from({ length: 6 }, () => ({ on: false, t: 0, laji: 'hedelma' }));

    this.t = 0; this.alkuAika = null; this.valiAjastin = A.syotto.alkuViive; this.kultaAika = A.kulta.ensimmainen;
    this.merkkiAika = rnd(...A.merkki.vali); this.viimeViilto = -9; this.veto = 0; this.viimeViuh = -9;
    this.kadenZ = -0.3; this.pommiPutki = 0;
    // Kameran puoli: +1 = kamera takana (+Z), -1 = kamera edessä (-Z). Lentoradat käännetään sen mukaan.
    this.kameraPuoli = A.kamera.tila === 'edesta' ? -1 : 1;
    this.luoMiekka();
  }

  // Miekka: seuraa kättä joka ruutu (asetaMiekka). Terä pidetään ruudun tasossa, jotta se näkyy aina koko pituudeltaan.
  luoMiekka() {
    const T = this.T, M = A.miekka, av = this.ctx.avatar;
    this.miekka = null;
    if (!M.kaytossa || !av.ready) return;
    const p = M.kasi === 'vasen' ? '_V' : '_O';
    const g = [];
    g.push(vari(T, new T.CylinderGeometry(M.kahvaPaksuus, M.kahvaPaksuus, M.kahvaPituus, 8), M.varit.kahva));
    const nuppi = vari(T, new T.SphereGeometry(M.kahvaPaksuus * 1.5, 8, 6), M.varit.vaste); nuppi.translate(0, -M.kahvaPituus / 2, 0); g.push(nuppi);
    const vaste = vari(T, new T.BoxGeometry(M.vasteLeveys, M.kahvaPaksuus * 1.6, M.kahvaPaksuus * 2.4), M.varit.vaste); vaste.translate(0, M.kahvaPituus / 2, 0); g.push(vaste);
    const tera = vari(T, new T.BoxGeometry(M.teraLeveys, M.teraPituus, M.teraPaksuus), M.varit.tera);
    tera.translate(0, M.kahvaPituus / 2 + M.teraPituus / 2, 0); g.push(tera);
    const karki = vari(T, new T.ConeGeometry(M.teraLeveys / Math.SQRT2, M.teraLeveys * 1.2, 4), M.varit.tera);
    karki.rotateY(Math.PI / 4); karki.scale(1, 1, M.teraPaksuus / M.teraLeveys);
    karki.translate(0, M.kahvaPituus / 2 + M.teraPituus + M.teraLeveys * 0.6, 0); g.push(karki);
    const geo = yhdista(T, g);
    const mat = new T.MeshLambertMaterial({ vertexColors: true, emissive: M.varit.hehku, emissiveIntensity: M.hehku });
    const m = new T.Mesh(geo, mat);
    m.castShadow = true;
    m.visible = false;
    this.grp.add(m);
    this.miekka = { mesh: m, geo, mat, puoli: M.kasi === 'vasen' ? 'vasen' : 'oikea',
      kasi: av.bones['Kasi' + p], kyynar: av.bones['Kyynarvarsi' + p], suunta: new T.Vector3(0, 1, 0), apu: new T.Vector3(),
      karki: new T.Vector3(0, M.kahvaPituus / 2 + M.teraPituus + M.teraLeveys, 0), tyvi: new T.Vector3(0, M.kahvaPituus / 2, 0),
      w: new T.Vector3() };
  }

  // Miekka käteen: suunta kyynärpäästä ranteeseen, syvyyssuunta litistetään (config miekka.syvyysOsuus).
  // Kun käsi osoittaa suoraan kameraan, terä kääntyy pystyyn.
  asetaMiekka(mk, w, dt) {
    const M = A.miekka, d = this.paikallinen(mk.kyynar.getWorldPosition(mk.apu));
    d.subVectors(w, d); d.z *= M.syvyysOsuus;
    const l = d.length();
    if (l < 1e-4) d.set(0, 1, 0); else d.divideScalar(l);
    const pysty = Math.max(0, 1 - l / M.pystyRaja);     // lyhyt (kameraa kohti) käsi -> terä ylös
    d.lerp(this.UP, pysty).normalize();
    mk.suunta.lerp(d, 1 - Math.exp(-dt * M.kaantoNopeus)).normalize();
    mk.mesh.quaternion.setFromUnitVectors(this.UP, mk.suunta);
    mk.mesh.position.copy(w).addScaledVector(mk.suunta, M.kahvaKohta);
    mk.mesh.visible = true;
    mk.mesh.updateMatrixWorld(true);
  }

  // Maailman piste pelin omiin koordinaatteihin (peilinäkymässä x kääntyy)
  paikallinen(v) { return this.ctx.scene.worldToLocal(v); }

  start() { this.t = 0; }

  onEvent() {}

  // ---------- Pääsilmukka ----------
  update(dt) {
    dt = Math.min(dt, 0.05); this.t += dt;
    this.paivitaKadet(dt);
    this.syotto(dt);
    this.paivitaKohteet(dt);
    this.paivitaPuolikkaat(dt);
    this.hiukkaset.update(dt);
    for (const m of [this.renkaat, this.varjot]) m.instanceMatrix.needsUpdate = true;
    for (const n of NIMET) this.meshit[n].instanceMatrix.needsUpdate = true;
    for (const n of PUOLIKKAAT) this.puolimeshit[n].instanceMatrix.needsUpdate = true;
    if (this.maailma) this.maailma.update(dt, 0);
  }

  paivitaKadet(dt) {
    const av = this.ctx.avatar, st = this.ctx.motion.state, O = A.osuma;
    for (const H of this.kadet) {
      const w0 = av.ready ? av.hand(H.puoli === 'oikea' ? 'right' : 'left') : null;
      const mk = this.miekka && this.miekka.puoli === H.puoli ? this.miekka : null;
      if (!w0) { H.on = false; H.slash = false; H.vana.update(dt); if (mk) mk.mesh.visible = false; continue; }
      const w = this.paikallinen(w0);
      H.miekka = !!mk;
      if (mk) this.asetaMiekka(mk, w, dt);
      if (H.on) { H.ox = H.x; H.oy = H.y; H.oz = H.z; } else { H.ox = w.x; H.oy = w.y; H.oz = w.z; }
      H.x = w.x; H.y = w.y; H.z = w.z;
      H.nopeus = H.on ? Math.hypot(H.x - H.ox, H.y - H.oy) / Math.max(dt, 1e-3) : 0;
      let kNopeus = H.nopeus;
      if (mk) {                                         // miekan kärki ja tyvi pelin koordinaateissa
        const p = this.paikallinen(mk.mesh.localToWorld(mk.w.copy(mk.karki)));
        if (H.on) { H.okx = H.kx; H.oky = H.ky; H.okz = H.kz; } else { H.okx = p.x; H.oky = p.y; H.okz = p.z; }
        H.kx = p.x; H.ky = p.y; H.kz = p.z;
        const t = this.paikallinen(mk.mesh.localToWorld(mk.w.copy(mk.tyvi)));
        H.tx = t.x; H.ty = t.y; H.tz = t.z;
        kNopeus = H.on ? Math.hypot(H.kx - H.okx, H.ky - H.oky) / Math.max(dt, 1e-3) : 0;
      }
      const hs = st.hands[H.kasi], oli = H.slash, nk = mk ? A.miekka.nopeusKerroin : 1;
      H.slash = H.on && kNopeus < O.maxNopeus * nk && ((hs.slashing && hs.visible) || kNopeus >= O.minNopeus * nk);
      H.on = true;
      if (H.slash) {
        if (mk) H.vana.lisaa(H.kx, H.ky, H.kz); else H.vana.lisaa(H.x, H.y, H.z);
        if (!oli && this.t - this.viimeViuh > O.viuhAika) { this.viimeViuh = this.t; this.ctx.audio.soita('viuh'); }
      } else this.kadenZ += (H.z - this.kadenZ) * Math.min(1, dt * 2);
      H.vana.update(dt);
    }
  }

  // ---------- Syöttö ----------
  aktiivisia() { let n = 0; for (const it of this.kaikki) if (it.on && it.nimi !== 'pommi') n++; for (const j of this.jono) if (j.on && j.laji !== 'pommi') n++; return n; }
  lasku(nimi) { let n = 0; for (const it of this.kaikki) if (it.on && it.nimi === nimi) n++; return n; }

  syotto(dt) {
    const v = this.ctx.round.vaikeus, S = A.syotto;
    for (const j of this.jono) if (j.on) { j.t -= dt; if (j.t <= 0) { j.on = false; this.laukaise(j.laji); } }
    if (this.t >= this.kultaAika) {
      if (this.lasku('kulta') === 0 && this.jonoon('kulta', 0)) this.kultaAika = this.t + rnd(...A.kulta.vali);
      else this.kultaAika = this.t + 1;
    }
    this.valiAjastin -= dt;
    if (this.valiAjastin > 0) return;
    const kerr = A.vaikeusKerroin[this.ctx.asetukset.vaikeus] || 1;
    this.valiAjastin = lerp(S.valiAlku, S.valiLoppu, v) / kerr * rnd(0.85, 1.15);
    const maxYht = Math.round(lerp(S.yhtaikaaAlku, S.yhtaikaaLoppu, v) * Math.min(1.2, kerr));
    let n = 1;
    if (Math.random() < v * S.ryhmaTodLoppu) n = 2;
    if (v > 0.55 && Math.random() < S.kolmeTod) n = 3;
    n = Math.min(n, maxYht - this.aktiivisia());
    let pommia = 0;
    for (let i = 0; i < n; i++) {
      const pom = this.t > A.pommit.alkaen && pommia === 0 && this.lasku('pommi') < A.pommit.max && this.pommiPutki < 2 && Math.random() < lerp(A.pommit.todAlku, A.pommit.todLoppu, v);
      if (pom) { pommia++; this.pommiPutki++; } else if (i === 0) this.pommiPutki = 0;
      this.jonoon(pom ? 'pommi' : 'hedelma', i * S.ryhmaVali);
    }
  }
  jonoon(laji, viive) { for (const j of this.jono) if (!j.on) { j.on = true; j.t = viive; j.laji = laji; return true; } return false; }

  vapaa(nimi) { for (const it of this.kaikki) if (!it.on && it.nimi === nimi) return it; return null; }

  valitseLaji() {
    let sum = 0; for (const n of NIMET) sum += A.lajit[n].paino;
    let x = Math.random() * sum;
    for (const n of NIMET) { x -= A.lajit[n].paino; if (x <= 0 && A.lajit[n].paino > 0) return n; }
    return 'omena';
  }

  laukaise(laji) {
    const ctx = this.ctx, v = ctx.round.vaikeus, Ta = A.tahtain, Lf = A.lento;
    const nimi = laji === 'hedelma' ? this.valitseLaji() : laji;
    const it = this.vapaa(nimi); if (!it) return;
    const ax = ctx.avatar.root.position.x;
    let ta = lerp(Lf.huippuAlku, Lf.huippuLoppu, v) + rnd(-Lf.huippuHajonta, Lf.huippuHajonta);
    const tyyppi = nimi === 'kulta' ? 'nousu' : ['sivu', 'sivu', 'syvyys', 'nousu'][Math.floor(Math.random() * 4)];
    if (tyyppi === 'syvyys') ta *= Lf.syvyysKerroin;
    if (nimi === 'kulta') ta *= A.kulta.huippuKerroin;
    // Huipun paikka: vältetään yhtä aikaa samaan paikkaan tulevat
    let tx = 0, ty = 1.5;
    for (let k = 0; k < 8; k++) {
      tx = rnd(-Ta.xMax, Ta.xMax); ty = rnd(Ta.yMin, Ta.yMax);
      if (Math.abs(tx) < Ta.nalleEsto) ty = Math.max(ty, Ta.nalleYla);
      let ok = true;
      for (const o of this.kaikki) if (o.on && Math.abs(o.tHuippu - (this.t + ta)) < 0.7 && Math.abs(o.tx - tx) < Ta.erillaan) { ok = false; break; }
      if (ok) break;
    }
    const X = ax + tx, Z = this.kadenZ + Ta.zKadesta + rnd(-Ta.zHajonta, Ta.zHajonta);
    let x0, y0, z0;
    if (tyyppi === 'sivu') { x0 = ax + (Math.random() < 0.5 ? -1 : 1) * rnd(...Lf.sivuX); y0 = 0.25; z0 = Z + rnd(-0.3, 0.3); }
    else if (tyyppi === 'syvyys') { x0 = ax + tx * 1.4; y0 = 0.4; z0 = rnd(...Lf.syvyysZ) * this.kameraPuoli; }
    else { x0 = ax + tx * 0.9; y0 = 0.2; z0 = Z - 0.9; }
    it.on = true; it.age = 0; it.hitT = 9; it.kulta = 0; it.puoli = ''; it.rengas = false;
    it.x = x0; it.y = y0; it.z = z0; it.tx = tx; it.tHuippu = this.t + ta;
    it.g = 2 * (ty - y0) / (ta * ta);
    it.vx = (X - x0) / ta; it.vy = it.g * ta; it.vz = (Z - z0) / ta;
    it.rx = rnd(0, 6); it.ry = rnd(0, 6); it.rz = rnd(0, 6);
    const w = nimi === 'pommi' ? 0 : Lf.pyoriminen;
    it.wx = rnd(-w, w) * 0.5; it.wy = rnd(-w, w) * 0.5; it.wz = rnd(-w, w);
    // Oikea/vasen-merkki: ei pommille eikä kultaiselle
    if (nimi !== 'pommi' && nimi !== 'kulta' && this.t >= this.merkkiAika) {
      it.puoli = Math.random() < 0.5 ? 'oikea' : 'vasen';
      this.merkkiAika = this.t + rnd(...A.merkki.vali);
      ctx.audio.puhu(it.puoli === 'oikea' ? 'Oikea käsi!' : 'Vasen käsi!');
      if (ctx.asetukset.vaikeus !== 'vaikea') this.asetaRengas(it, it.puoli);
    }
    if (nimi === 'kulta') ctx.audio.puhu('Kultainen! Molemmilla käsillä!');
  }

  asetaRengas(it, puoli) {
    it.rengas = true; it.rengasPuoli = puoli;
    this.renkaat.setColorAt(it.id, this.c.set(puoli === 'oikea' ? this.ctx.cfg.varit.oikea : this.ctx.cfg.varit.vasen));
    this.renkaat.instanceColor.needsUpdate = true;
  }

  // ---------- Hedelmät ----------
  paivitaKohteet(dt) {
    const { m4, p3, s3, q, eul } = this, E = A.tehoste, O = A.osuma, P = A.pommit;
    for (const it of this.kaikki) {
      if (!it.on) continue;
      it.age += dt; it.hitT += dt;
      it.vy -= it.g * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
      it.rx += it.wx * dt; it.ry += it.wy * dt; it.rz += it.wz * dt;

      // Viipalointi: käsi nopea ja lähellä (2D-jana edellisestä paikasta, Z-ikkuna)
      for (const H of this.kadet) {
        if (!H.slash || !it.on) continue;
        if (H.miekka) {                                 // miekka: koko terä ja kärjen liike
          if (Math.abs(it.z - (H.tz + H.kz) / 2) > O.syvyys + A.miekka.syvyysLisa) continue;
          const r = it.r + A.miekka.lisaSade;
          if (segDist2(H.tx, H.ty, 0, H.kx, H.ky, 0, it.x, it.y, 0) < r * r ||
              segDist2(H.okx, H.oky, 0, H.kx, H.ky, 0, it.x, it.y, 0) < r * r) this.viipaloi(it, H, true);
          continue;
        }
        if (Math.abs(it.z - H.z) > O.syvyys) continue;
        const r = it.r + O.lisaSade;
        if (segDist2(H.ox, H.oy, 0, H.x, H.y, 0, it.x, it.y, 0) < r * r) this.viipaloi(it, H);
      }
      if (!it.on) continue;

      // Huti: osui maahan tai lensi liian taakse
      if ((it.y < 0.12 && it.vy < 0) || it.z * this.kameraPuoli > A.lento.maxZ) {
        if (it.nimi !== 'pommi') { this.ctx.round.huti(); this.hiukkaset.purske(it.x, 0.05, it.z, 0xD8C9A8, 6, 1.2, 0.035, 0.45, 0.8); }
        this.sammuta(it); continue;
      }

      // Squash/stretch: pomppaa esiin ja elastinen heilahdus
      const a = it.age < E.ilmaantuminen ? Math.max(0, easeBack(it.age / E.ilmaantuminen)) : 1;
      let wob = Math.exp(-it.age * 7) * Math.cos(it.age * 28) * E.heilahdus;
      if (it.hitT < 0.5) wob += Math.exp(-it.hitT * 9) * Math.cos(it.hitT * 40) * 0.25;
      const base = (it.nimi === 'kulta' ? A.lajit.kulta.koko : 1) * A.kokoKerroin;
      s3.set(base * a * (1 - wob * 0.6), base * a * (1 + wob), base * a * (1 - wob * 0.6));
      p3.set(it.x, it.y, it.z);
      if (it.nimi === 'pommi') { eul.set(0, 0, Math.sin(it.age * 5) * 0.12); } else eul.set(it.rx, it.ry, it.rz);
      q.setFromEuler(eul);
      it.mesh.setMatrixAt(it.i, m4.compose(p3, q, s3));

      // Varjo maassa: pienenee korkeuden mukana
      const vs = it.r * 1.1 / (1 + it.y * 0.5);
      p3.set(it.x, 0.015, it.z); s3.set(vs, 1, vs); q.identity();
      this.varjot.setMatrixAt(it.id, m4.compose(p3, q, s3));
      // Rengas
      if (it.rengas) {
        const rs = it.r * A.merkki.rengasKoko * (1 + 0.06 * Math.sin(this.t * 8)) * a;
        p3.set(it.x, it.y, it.z); s3.set(rs, rs, rs);
        this.renkaat.setMatrixAt(it.id, m4.compose(p3, q, s3));
      }
      // Pommin sulake: kipinät + varoitusvälke
      if (it.nimi === 'pommi') {
        if (Math.random() < dt * P.kipinaTahti) {
          const k = A.kokoKerroin;
          this.hiukkaset.emit(it.x + P.sulakeX * k, it.y + P.sulakeY * k, it.z, rnd(-0.6, 0.6), rnd(0.8, 2), rnd(-0.3, 0.3), 0.028, Math.random() < 0.5 ? 0xFFD23F : 0xFF7A1F, 0.3, 3);
        }
        const f = 0.5 + 0.5 * Math.sin(this.t * 14);
        this.matPommi.emissive.setRGB(0.35 * f, 0.03 * f, 0.03 * f);
      }
    }
    // Kullan hohde
    const kk = this.kaikki.find((o) => o.on && o.nimi === 'kulta');
    if (kk) { const f = 0.6 + 0.4 * Math.sin(this.t * 9); this.matKulta.emissive.setRGB(0.45 * f, 0.3 * f, 0); }
  }

  sammuta(it) {
    it.on = false; it.rengas = false;
    it.mesh.setMatrixAt(it.i, this.nolla); this.renkaat.setMatrixAt(it.id, this.nolla); this.varjot.setMatrixAt(it.id, this.nolla);
  }

  viipaloi(it, H, miekalla = false) {
    const ctx = this.ctx, E = A.tehoste, round = ctx.round, hp = this.hiukkaset;
    let dx = miekalla ? H.kx - H.okx : H.x - H.ox, dy = miekalla ? H.ky - H.oky : H.y - H.oy; const l = Math.hypot(dx, dy);
    if (l < 1e-3) { dx = 1; dy = 0; } else { dx /= l; dy /= l; }
    if (it.nimi === 'pommi') {
      hp.purske(it.x, it.y, it.z, 0xFF7A1F, 16, 4.5, 0.07, 0.6, 1, 4);
      hp.purske(it.x, it.y, it.z, 0xFFD23F, 10, 5.5, 0.045, 0.45, 1, 4);
      hp.purske(it.x, it.y, it.z, 0x2A2E48, 12, 3.5, 0.08, 0.7, 1, 6);
      this.p3.set(it.x, it.y, it.z); round.virhe({ paikka: this.p3.clone() });
      this.veto = 0; this.sammuta(it); return;
    }
    const L = A.lajit[it.nimi], bit = H.puoli === 'oikea' ? 1 : 2;
    if (it.nimi === 'kulta') {
      if (it.kulta & bit) return;                      // sama käsi uudestaan ei riitä
      it.kulta |= bit; it.hitT = 0;
      if (it.kulta !== 3) {                            // ensimmäinen isku: kuoriutuu, vaatii toisen käden
        hp.purske(it.x, it.y, it.z, 0xFFEB7A, 10, 3, 0.04, 0.4, 1.2, 3);
        ctx.audio.soita('napsu');
        this.asetaRengas(it, H.puoli === 'oikea' ? 'vasen' : 'oikea');
        return;
      }
    }
    // Pisteet
    let pist = it.nimi === 'kulta' ? A.pisteet.kulta : A.pisteet.perus;
    if (it.nimi !== 'kulta') {
      this.veto = this.t - this.viimeViilto < A.pisteet.vetoAika ? this.veto + 1 : 1;
      this.viimeViilto = this.t;
      if (this.veto >= 2) pist += this.veto - 1;       // monta yhdellä vedolla
      if (it.puoli && it.puoli === H.puoli) { pist += A.merkki.bonus; ctx.audio.soita('napsu'); }
    }
    this.p3.set(it.x, it.y, it.z);
    round.osuma(pist, { paikka: this.p3.clone(), puoli: H.puoli });
    // Mehuroiske ja puolikkaat
    const sp = L.mehu;
    hp.purske(it.x, it.y, it.z, sp, E.mehuMaara, E.mehuNopeus, E.mehuKoko, E.mehuElo, 1.2, E.kulmaPaino);
    hp.purske(it.x, it.y, it.z, 0xFFFFFF, 5, 4, E.mehuKoko * 0.6, 0.3, 1, 2);
    for (let i = 0; i < 6; i++) hp.emit(it.x, it.y, it.z, dx * rnd(2, 5) + rnd(-1, 1), dy * rnd(2, 5) + rnd(-1, 1), rnd(-1, 1), E.mehuKoko, sp, E.mehuElo, E.kulmaPaino);
    this.halkaise(it, dx, dy);
    this.sammuta(it);
  }

  halkaise(it, dx, dy) {
    const E = A.tehoste, k = (it.nimi === 'kulta' ? A.lajit.kulta.koko : 1) * A.kokoKerroin;
    for (let sg = 1; sg >= -1; sg -= 2) {
      const h = this.puolet.find((o) => !o.on && o.nimi === it.nimi); if (!h) return;
      h.on = true; h.t = 0; h.lepo = 0; h.s = k;
      const nx = -dy * sg, ny = dx * sg;
      h.x = it.x + nx * 0.03; h.y = it.y + ny * 0.03; h.z = it.z;
      h.vx = it.vx * 0.6 + nx * E.erkaantuminen + dx * 1.0; h.vy = it.vy * 0.6 + ny * E.erkaantuminen + dy * 1.0 + 1.0; h.vz = it.vz * 0.6;
      this.n3.set(nx, ny, 0); h.q.setFromUnitVectors(this.UP, this.n3);
      h.wz = -sg * rnd(2, 5);
    }
  }

  paivitaPuolikkaat(dt) {
    const E = A.tehoste, { m4, p3, s3, qs } = this;
    for (const h of this.puolet) {
      if (!h.on) continue;
      h.t += dt;
      if (h.y <= 0.05 && h.vy <= 0) { h.y = 0.05; h.vy *= -0.25; h.vx *= 0.5; h.vz *= 0.5; h.wz *= 0.5; h.lepo += dt; }
      else { h.vy -= E.puolikasPaino * dt; }
      h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt;
      qs.setFromAxisAngle(this.Z, h.wz * dt); h.q.premultiply(qs);
      const f = Math.min(1, (E.puolikasElo - h.t) / 0.3, 1 - 0 * h.lepo);
      if (f <= 0) { h.on = false; h.mesh.setMatrixAt(h.i, this.nolla); continue; }
      p3.set(h.x, h.y, h.z); s3.set(h.s * f, h.s * f, h.s * f);
      h.mesh.setMatrixAt(h.i, m4.compose(p3, h.q, s3));
    }
  }

  dispose() {
    this.ctx.scene.remove(this.grp);
    for (const m of [...Object.values(this.meshit), ...Object.values(this.puolimeshit), this.renkaat, this.varjot]) m.dispose();
    for (const g of [...this.geot, this.rengasGeo, this.varjoGeo]) g.dispose();
    for (const m of [...this.matSnippet, this.rengasMat, this.varjoMat]) m.dispose();
    this.hiukkaset.dispose(this.grp);
    for (const H of this.kadet) H.vana.dispose(this.grp);
    if (this.miekka) { this.miekka.geo.dispose(); this.miekka.mat.dispose(); }
    if (this.maailma) { try { this.maailma.dispose(); } catch (e) { console.warn(e); } }
    else if (this.ctx.world.path) this.ctx.world.path.visible = true;
  }
}
