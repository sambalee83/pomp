// Maalivahti: palloja lentää kohti maalia, nalle torjuu käsillä, jaloilla tai vartalolla.
// Matala pallo (vierii maata pitkin) torjutaan kyykystä, korkea pallo hypystä tai kädet ylhäällä.
// Pallon tulopaikka näkyy etukäteen renkaana maalin edessä: punainen = oikea puoli, sininen = vasen.
// Rajapinta: games/README.md. Koordinaatit metreinä, nalle origossa katsoo -Z, maali nallen takana (+Z).
import { CONFIG } from '../config.js';
import { createWorld } from '../engine/environment.js';
import { vari, yhdista, Hiukkaset, segDist2 } from './peliosat.js';

export const ASETUKSET = CONFIG.maalivahti; // säätöarvot: config.js

const A = ASETUKSET;
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const easeBack = (t) => { const c = 1.70158; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };

// Jalkapallo: valkoinen pinta, 12 tummaa laikkua (ikosaedrin kärjet)
function palloGeo(T) {
  const g = new T.IcosahedronGeometry(1, 3);
  const ico = new T.IcosahedronGeometry(1, 0), p = ico.attributes.position, karjet = [];
  for (let i = 0; i < p.count; i++) {
    const v = new T.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    if (!karjet.some((k) => k.distanceTo(v) < 0.01)) karjet.push(v);
  }
  ico.dispose();
  const w = new T.Vector3();
  vari(T, g, (x, y, z) => { w.set(x, y, z).normalize(); return karjet.some((k) => k.distanceTo(w) < 0.36) ? A.varit.laikku : A.varit.pallo; });
  return yhdista(T, [g]);
}

export default class Maalivahti {
  static id = 'maalivahti';
  static nimi = 'Maalivahti';
  static kuvake = '🧤';
  static kamera = 'takaa';

  constructor(ctx) {
    this.ctx = ctx;
    const T = this.T = ctx.THREE;
    this.grp = new T.Group(); this.grp.name = 'maalivahti'; ctx.scene.add(this.grp);
    this.maailma = null;
    try { this.maailma = createWorld({ THREE: T, world: ctx.world, scene: ctx.scene, cfg: ctx.cfg }, { tyyppi: A.maailma }); }
    catch (e) { console.warn('Ympäristöä ei voitu luoda:', e); if (ctx.world.path) ctx.world.path.visible = false; }
    ctx.world.setCamera({ ...A.kamera });

    const n = A.pallo.maara, r = A.pallo.sade;
    this.nolla = new T.Matrix4().makeScale(0, 0, 0);
    this.c = new T.Color();
    const inst = (geo, mat) => {
      const m = new T.InstancedMesh(geo, mat, n);
      m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (let i = 0; i < n; i++) m.setMatrixAt(i, this.nolla);
      this.grp.add(m); return m;
    };
    // Pallot
    this.palloGeo = palloGeo(T); this.palloGeo.scale(r, r, r);
    this.palloMat = new T.MeshLambertMaterial({ vertexColors: true });
    this.pallot = inst(this.palloGeo, this.palloMat);
    this.pallot.castShadow = true;
    // Varjot maassa
    this.varjoGeo = new T.CircleGeometry(1, 14); this.varjoGeo.rotateX(-Math.PI / 2);
    this.varjoMat = new T.MeshBasicMaterial({ color: A.varit.varjo, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    this.varjot = inst(this.varjoGeo, this.varjoMat); this.varjot.renderOrder = 1;
    // Tähtäysrenkaat (tulopaikka) ja nuolet (↓ kyykky, ↑ hyppy)
    this.rengasGeo = new T.TorusGeometry(1, 0.09, 6, 24);
    this.rengasMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
    this.renkaat = inst(this.rengasGeo, this.rengasMat); this.renkaat.renderOrder = 4;
    this.nuoliGeo = new T.ConeGeometry(0.12, 0.22, 4); this.nuoliGeo.rotateY(Math.PI / 4);
    this.nuoliMat = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
    this.nuolet = inst(this.nuoliGeo, this.nuoliMat);
    for (let i = 0; i < n; i++) { this.renkaat.setColorAt(i, this.c.setHex(0xffffff)); this.nuolet.setColorAt(i, this.c.setHex(0xffffff)); }

    this.hiukkaset = new Hiukkaset(T, this.grp, 120);
    this.lista = Array.from({ length: n }, (_, i) => ({
      i, tila: 'pois', // 'pois' | 'odottaa' (näkyy lähtöpaikalla) | 'lentaa' | 'torjuttu' | 'maali'
      tyyppi: 'kasi', t: 0, ennakko: 0, lentoaika: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0,
      ox: 0, oy: 0, oz: 0, tx: 0, ty: 0, puoli: '', merkitty: false, q: new T.Quaternion(), hitT: 9,
    }));

    // Työolioita (ei varauksia ruutua kohden)
    this.m4 = new T.Matrix4(); this.p3 = new T.Vector3(); this.s3 = new T.Vector3(); this.q = new T.Quaternion();
    this.qr = new T.Quaternion(); this.ax3 = new T.Vector3(); this.UP = new T.Quaternion();
    this.ALAS = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI);
    this.MAAHAN = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);

    this.t = 0; this.ajastin = A.syotto.alkuViive; this.pari = 0;
    this.merkkiAika = rnd(...A.merkki.vali); this.puheAika = -99;
    this.kyykkyT = -99; this.hyppyT = -99;
  }

  start() { this.t = 0; }

  onEvent(e) {
    if (e.type === 'squat') this.kyykkyT = this.t;
    else if (e.type === 'jump') this.hyppyT = this.t;
  }

  update(dt) {
    dt = Math.min(dt, 0.05); this.t += dt;
    this.syotto(dt);
    this.paivitaPallot(dt);
    this.hiukkaset.update(dt);
    for (const m of [this.pallot, this.varjot, this.renkaat, this.nuolet]) m.instanceMatrix.needsUpdate = true;
    if (this.maailma) this.maailma.update(dt, 0);
  }

  // ---------- Syöttö ----------
  kerroin() { return A.vaikeusKerroin[this.ctx.asetukset.vaikeus] || 1; }

  syotto(dt) {
    const S = A.syotto, v = this.ctx.round.vaikeus;
    this.ajastin -= dt;
    if (this.ajastin > 0) return;
    // Pari: toinen pallo pian ensimmäisen perään
    if (this.pari > 0) { this.pari--; this.ajastin = lerp(S.valiAlku, S.valiLoppu, v) / this.kerroin(); this.potkaise(); return; }
    if (v >= S.kaksiAlkaen && Math.random() < S.kaksiTod) { this.pari = 1; this.ajastin = S.pariVali; }
    else this.ajastin = lerp(S.valiAlku, S.valiLoppu, v) / this.kerroin() * rnd(0.85, 1.15);
    this.potkaise();
  }

  valitseTyyppi() {
    const sallitut = Object.entries(A.tyypit).filter(([, o]) => this.t >= o.alkaen);
    let sum = 0; for (const [, o] of sallitut) sum += o.paino;
    let x = Math.random() * sum;
    for (const [nimi, o] of sallitut) { x -= o.paino; if (x <= 0) return nimi; }
    return 'kasi';
  }

  potkaise() {
    const b = this.lista.find((o) => o.tila === 'pois'); if (!b) return;
    const v = this.ctx.round.vaikeus, L = A.lento, Ta = A.tahtain, k = this.kerroin();
    const tyyppi = this.valitseTyyppi(), o = A.tyypit[tyyppi];
    // Tulopaikka maalin keskeltä mitattuna: lopussa kauemmas sivuille
    const xMax = lerp(Ta.xAlku, Ta.xLoppu, v), puoli = Math.random() < 0.5 ? -1 : 1;
    const tx = puoli * rnd(Ta.xMin, xMax);
    const ty = tyyppi === 'matala' ? o.y : rnd(o.yMin, o.yMax);
    b.tyyppi = tyyppi; b.tila = 'odottaa'; b.t = 0; b.hitT = 9;
    b.ennakko = lerp(L.ennakkoAlku, L.ennakkoLoppu, v) / k;
    b.lentoaika = lerp(L.aikaAlku, L.aikaLoppu, v) / k * (tyyppi === 'matala' ? L.vierintaKerroin : 1);
    b.tx = tx; b.ty = ty;
    b.ox = Math.max(-L.lahtoX * 1.5, Math.min(L.lahtoX * 1.5, tx * 1.4 + rnd(-L.lahtoX, L.lahtoX) * 0.6));
    b.oy = A.pallo.sade; b.oz = L.lahtoZ;
    b.x = b.ox; b.y = b.oy; b.z = b.oz; b.q.identity();
    // Puoli: punainen oikealla, sininen vasemmalla, keskellä keltainen
    b.puoli = Math.abs(tx) < A.merkki.keskiRaja ? '' : tx > 0 ? 'oikea' : 'vasen';
    const C = this.ctx.cfg.varit;
    const hex = b.puoli === 'oikea' ? C.oikea : b.puoli === 'vasen' ? C.vasen : C.keltainen;
    this.renkaat.setColorAt(b.i, this.c.set(hex)); this.renkaat.instanceColor.needsUpdate = true;
    this.nuolet.setColorAt(b.i, this.c.set(C.keltainen)); this.nuolet.instanceColor.needsUpdate = true;
    // Puhe: oikea/vasen-merkki tai liikeohje
    b.merkitty = false;
    const au = this.ctx.audio;
    if (tyyppi === 'kasi' && b.puoli && this.t >= this.merkkiAika) {
      b.merkitty = true; this.merkkiAika = this.t + rnd(...A.merkki.vali);
      au.puhu(b.puoli === 'oikea' ? 'Oikea käsi!' : 'Vasen käsi!');
    } else if (tyyppi !== 'kasi' && this.t - this.puheAika > A.puheVali) {
      this.puheAika = this.t;
      au.puhu(tyyppi === 'matala' ? 'Kyykky!' : 'Hyppää!');
    }
  }

  // Lähtö: lasketaan nopeudet niin, että pallo on nallen kohdalla (z = 0) korkeudella ty lentoajan kuluttua
  laukaise(b) {
    const T = b.lentoaika;
    b.tila = 'lentaa'; b.t = 0;
    b.g = b.tyyppi === 'matala' ? 0 : A.pallo.painovoima;
    b.y = b.tyyppi === 'matala' ? b.ty : b.oy;
    b.vx = (b.tx - b.ox) / T; b.vz = (0 - b.oz) / T;
    b.vy = b.tyyppi === 'matala' ? 0 : (b.ty - b.y + 0.5 * b.g * T * T) / T;
    this.hiukkaset.purske(b.x, 0.05, b.z, A.varit.poly, A.tehoste.polyMaara, 1.5, 0.06, 0.5, 0.6);
    this.ctx.audio.soita('pomppu');
  }

  // ---------- Pallot ----------
  paivitaPallot(dt) {
    const { m4, p3, s3, q } = this, E = A.tehoste, r = A.pallo.sade, M = A.maali;
    for (const b of this.lista) {
      if (b.tila === 'pois') continue;
      b.t += dt; b.hitT += dt;
      const ox = b.x, oy = b.y, oz = b.z;

      if (b.tila === 'odottaa') {
        if (b.t >= b.ennakko) this.laukaise(b);
      } else {
        b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.y < r && b.vy < 0) { b.y = r; b.vy = Math.abs(b.vy) < 1 ? 0 : -b.vy * 0.45; b.vx *= 0.8; b.vz *= 0.8; }
        // Pyöriminen kulkusuunnan mukaan
        const vh = Math.hypot(b.vx, b.vz);
        if (vh > 0.05) { this.ax3.set(b.vz / vh, 0, -b.vx / vh); this.qr.setFromAxisAngle(this.ax3, vh / r * dt); b.q.premultiply(this.qr); }
      }

      if (b.tila === 'lentaa') {
        if (b.z >= A.torjunta.tasoAlku && oz <= A.torjunta.tasoLoppu) this.tarkistaTorjunta(b, ox, oy, oz);
        if (b.tila === 'lentaa' && b.z > M.z) this.paasiOhi(b);
      } else if (b.tila === 'maali') {
        // Verkko pysäyttää pallon
        b.vx *= Math.exp(-dt * 6); b.vz *= Math.exp(-dt * 6);
        if (b.t > E.haivytys + 0.4) { this.sammuta(b); continue; }
      } else if (b.tila === 'torjuttu' && b.t > E.haivytys) { this.sammuta(b); continue; }

      // Piirto: pomppaa esiin, litistyy osumassa, torjuttu häviää lopussa
      let sk = 1;
      if (b.tila === 'odottaa') sk = b.t < E.ilmaantuminen ? Math.max(0, easeBack(b.t / E.ilmaantuminen)) : 1 + 0.06 * Math.sin(b.t * 18);
      if (b.tila === 'torjuttu' || b.tila === 'maali') sk = Math.min(1, (E.haivytys + (b.tila === 'maali' ? 0.4 : 0) - b.t) / 0.25);
      const wob = b.hitT < 0.4 ? Math.exp(-b.hitT * 10) * Math.cos(b.hitT * 45) * 0.3 : 0;
      p3.set(b.x, b.y, b.z); s3.set(sk * (1 + wob), sk * (1 - wob), sk * (1 + wob));
      this.pallot.setMatrixAt(b.i, m4.compose(p3, b.q, s3));
      const vs = r * 1.2 / (1 + b.y * 0.6) * sk;
      p3.set(b.x, 0.016, b.z); s3.set(vs, 1, vs); q.identity();
      this.varjot.setMatrixAt(b.i, m4.compose(p3, q, s3));
      this.paivitaRengas(b);
    }
  }

  // Rengas näyttää tulopaikan nallen kohdalla (z = 0). Kutistuu, kun pallo lähestyy.
  paivitaRengas(b) {
    const { m4, p3, s3 } = this, E = A.tehoste, r = A.pallo.sade;
    if (b.tila !== 'odottaa' && b.tila !== 'lentaa') {
      this.renkaat.setMatrixAt(b.i, this.nolla); this.nuolet.setMatrixAt(b.i, this.nolla); return;
    }
    const kulunut = b.tila === 'odottaa' ? b.t : b.ennakko + b.t, koko = b.ennakko + b.lentoaika;
    const f = Math.min(1, kulunut / koko), ilm = Math.min(1, kulunut / 0.25);
    const s = r * E.rengasKoko * lerp(E.rengasAlku, 1, f) * (1 + 0.07 * Math.sin(this.t * 10)) * ilm;
    const matala = b.tyyppi === 'matala';
    p3.set(b.tx, matala ? 0.03 : b.ty, E.rengasZ); s3.set(s, s, s);
    this.renkaat.setMatrixAt(b.i, m4.compose(p3, matala ? this.MAAHAN : this.UP, s3));
    if (b.tyyppi === 'kasi') { this.nuolet.setMatrixAt(b.i, this.nolla); return; }
    // Nuoli: matala ↓ renkaan yläpuolella, korkea ↑ renkaan yläpuolella; pomppii
    const hyp = 0.06 * Math.abs(Math.sin(this.t * 7));
    const ny = matala ? 0.03 + E.nuoliKorkeus + 0.1 + hyp : b.ty + s + E.nuoliKorkeus * 0.6 + hyp;
    p3.set(b.tx, ny, E.rengasZ); s3.set(ilm, ilm, ilm);
    this.nuolet.setMatrixAt(b.i, m4.compose(p3, matala ? this.ALAS : this.UP, s3));
  }

  // Torjunta: pallon kulkema jana (edellinen -> nykyinen paikka) käsien, jalkojen tai vartalon lähellä
  tarkistaTorjunta(b, ox, oy, oz) {
    const av = this.ctx.avatar, Tj = A.torjunta, r = A.pallo.sade;
    if (!av.ready) return;
    const lahella = (p, sade) => p && segDist2(ox, oy, oz, b.x, b.y, b.z, p.x, p.y, p.z) < (r + sade) * (r + sade);
    for (const [puoli, side] of [['oikea', 'right'], ['vasen', 'left']]) {
      if (lahella(av.hand(side), Tj.kasiSade)) return this.torju(b, puoli, false);
    }
    for (const side of ['right', 'left']) if (lahella(av.foot(side), Tj.jalkaSade)) return this.torju(b, '', false);
    const ax = av.root.position.x, ay = av.root.position.y;
    // Vartalo: pystyjana nilkoista rintaan (pallon kulkema jana vs. vartalon jana, lähin piste karkeasti)
    if (b.z >= 0 - r && oz <= 0 + r && Math.abs(b.x - ax) < r + Tj.vartaloSade && b.y > ay && b.y < ay + Tj.vartaloYla) return this.torju(b, '', false);
    // Kyykky (matala) tai hyppy (korkea) torjuu, kun pallo tulee lähelle nallea ja liike on tehty juuri nyt
    if (b.z >= -0.3 && Math.abs(b.x - ax) < Tj.liikeUlottuma) {
      const st = this.ctx.motion.state;
      if (b.tyyppi === 'matala' && (st.squat.active || this.t - this.kyykkyT < Tj.liikeIkkuna)) return this.torju(b, '', true);
      if (b.tyyppi === 'korkea' && (st.jump.active || this.t - this.hyppyT < Tj.liikeIkkuna)) return this.torju(b, '', true);
    }
  }

  torju(b, puoli, liike) {
    const E = A.tehoste, round = this.ctx.round;
    let pist = liike || b.tyyppi !== 'kasi' ? A.pisteet.liike : A.pisteet.perus;
    if (b.merkitty && puoli && puoli === b.puoli) pist += A.merkki.bonus;
    this.p3.set(b.x, b.y, b.z);
    round.osuma(pist, { paikka: this.p3.clone(), puoli: puoli || undefined });
    this.ctx.audio.soita('torjunta');
    this.hiukkaset.purske(b.x, b.y, b.z, A.varit.tahti, E.tahtiMaara, E.tahtiNopeus, E.tahtiKoko, E.tahtiElo, 1.2, 5);
    this.hiukkaset.purske(b.x, b.y, b.z, 0xFFFFFF, 6, 4, E.tahtiKoko * 0.7, 0.3, 1, 2);
    // Kimpoaa takaisin kentälle ja sivuun nallesta poispäin
    const ulos = b.x >= this.ctx.avatar.root.position.x ? 1 : -1;
    b.tila = 'torjuttu'; b.t = 0; b.hitT = 0; b.g = A.pallo.painovoima;
    b.vz = -E.torjuntaVauhti; b.vy = E.torjuntaNousu; b.vx = ulos * rnd(1, 2.5);
  }

  paasiOhi(b) {
    const M = A.maali;
    b.tila = 'maali'; b.t = 0; b.hitT = 0;
    b.vz = Math.min(b.vz, 4);
    this.p3.set(b.x, b.y, M.z);
    if (Math.abs(b.x) <= M.puoliLeveys && b.y <= M.korkeus) {
      this.ctx.round.virhe({ paikka: this.p3.clone() });
      this.hiukkaset.purske(b.x, b.y, M.z + 0.3, A.varit.verkko, 10, 2, 0.04, 0.5, 1, 4);
    } else this.ctx.round.huti();
  }

  sammuta(b) {
    b.tila = 'pois';
    for (const m of [this.pallot, this.varjot, this.renkaat, this.nuolet]) m.setMatrixAt(b.i, this.nolla);
  }

  dispose() {
    this.ctx.scene.remove(this.grp);
    for (const m of [this.pallot, this.varjot, this.renkaat, this.nuolet]) m.dispose();
    for (const g of [this.palloGeo, this.varjoGeo, this.rengasGeo, this.nuoliGeo]) g.dispose();
    for (const m of [this.palloMat, this.varjoMat, this.rengasMat, this.nuoliMat]) m.dispose();
    this.hiukkaset.dispose(this.grp);
    if (this.maailma) { try { this.maailma.dispose(); } catch (e) { console.warn(e); } }
    else if (this.ctx.world.path) this.ctx.world.path.visible = true;
  }
}
