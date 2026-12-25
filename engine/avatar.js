// 3D-hahmo: lataa valitun hahmon (assets/*.glb) ja kääntää sen luita lapsen asennon mukaan.
//
// Kaikilla hahmoilla on sama luuranko (tyokalut/yhteiset.py). Luiden pääte on hahmon oma puoli:
// _O = oikea, _V = vasen. Luu osoittaa aina oman paikallisen Y-akselinsa suuntaan.
//
// Toimintaperiaate: jokaiselle luulle lasketaan suunta lapsen nivelpisteistä (esim. olkapää -> kyynärpää),
// ja luu käännetään osoittamaan sinne. Hahmon mittasuhteet saavat olla erilaiset kuin lapsella,
// koska vain suunnat siirretään, ei pituuksia. Jalat pidetään lattiassa, joten kyykky laskee hahmoa.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LM } from './pose.js';
import { pueJoulu } from './joulu.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), RIGHT = V(1, 0, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Ohjattavat luut järjestyksessä vanhemmasta lapseen
const ORDER = ['Lantio', 'Selka', 'Rinta', 'Paa',
  'Olkavarsi_O', 'Kyynarvarsi_O', 'Olkavarsi_V', 'Kyynarvarsi_V',
  'Reisi_O', 'Saari_O', 'Jalkatera_O', 'Reisi_V', 'Saari_V', 'Jalkatera_V'];
const EXTRA = ['Juuri', 'Kaula', 'Kasi_O', 'Kasi_V', 'Hanta', 'Korva_O', 'Korva_V'];
const SIDES = { _O: 1, _V: -1 };   // hahmon oikea on +X

// Raajat: luu -> [mistä, mihin] lapsen pisteinä. Lapsen oikea (R) ohjaa hahmon oikeaa (_O).
const LIMBS = {
  Olkavarsi_O: [LM.R_SHOULDER, LM.R_ELBOW], Kyynarvarsi_O: [LM.R_ELBOW, LM.R_WRIST],
  Olkavarsi_V: [LM.L_SHOULDER, LM.L_ELBOW], Kyynarvarsi_V: [LM.L_ELBOW, LM.L_WRIST],
  Reisi_O: [LM.R_HIP, LM.R_KNEE], Saari_O: [LM.R_KNEE, LM.R_ANKLE],
  Reisi_V: [LM.L_HIP, LM.L_KNEE], Saari_V: [LM.L_KNEE, LM.L_ANKLE],
};
// Rento asento, jos raaja ei näy kuvassa
const RELAXED = {
  Olkavarsi_O: V(0.35, -1, 0), Kyynarvarsi_O: V(0.2, -1, 0), Olkavarsi_V: V(-0.35, -1, 0), Kyynarvarsi_V: V(-0.2, -1, 0),
  Reisi_O: V(0, -1, 0), Saari_O: V(0, -1, 0), Reisi_V: V(0, -1, 0), Saari_V: V(0, -1, 0),
};

export class Avatar {
  constructor(cfg, scene) {
    this.cfg = cfg;
    this.root = new THREE.Group();          // sijainti ja hyppy
    this.body = new THREE.Group();          // venytys ja litistys
    this.root.add(this.body);
    scene.add(this.root);
    this.ready = false;
    this.name = null;
    this.stretch = 0; this.stretchV = 0;
    this.lift = 0; this.groundY = 0; this.x = 0;
    this.earA = 0; this.prevLift = 0; this.hopT = -1; this.tuck = 0;
    this.t = 0;
    this.loader = new GLTFLoader();
  }

  async load(url) {
    const H = this.cfg.hahmo;
    const gltf = await this.loader.loadAsync(url);
    if (this.model) {                        // vanha hahmo pois
      this.body.remove(this.model);
      this.model.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((m) => m.dispose()); } });
    }
    const model = this.model = gltf.scene;
    model.rotation.y = Math.PI;              // hahmo katsoo poispäin katsojasta
    model.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; }
    });
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(H.korkeus / (box.max.y - box.min.y));
    this.body.add(model);
    this.root.updateMatrixWorld(true);

    this.bones = {};
    for (const n of [...ORDER, ...EXTRA]) {
      const b = model.getObjectByName(n);
      if (!b) throw new Error('Hahmosta puuttuu luu ' + n);
      this.bones[n] = b;
    }
    // Lepoasento talteen: paikallinen kierto ja "hahmon oikea" kunkin luun omassa koordinaatistossa
    this.rest = {}; this.right = {}; this.smooth = {}; this.target = {};
    const q = new THREE.Quaternion();
    for (const n in this.bones) {
      const b = this.bones[n];
      this.rest[n] = b.quaternion.clone();
      this.smooth[n] = b.quaternion.clone();
      this.target[n] = b.quaternion.clone();
      b.getWorldQuaternion(q);
      this.right[n] = RIGHT.clone().applyQuaternion(q.invert());
    }
    const ankle = this.bones.Jalkatera_O.getWorldPosition(V());
    this.ankleRest = ankle.y;                // nilkan korkeus lattiasta seistessä
    this.hipRest = this.bones.Lantio.getWorldPosition(V()).y;
    this.legRest = this.bones.Reisi_O.getWorldPosition(V()).y - ankle.y;   // jalan pituus pystyssä
    this.footDir = {};                       // jalkaterien lepoasennon suunta: pidetään vaakatasossa
    for (const n of ['Jalkatera_O', 'Jalkatera_V']) this.footDir[n] = UP.clone().applyQuaternion(this.bones[n].getWorldQuaternion(q));
    // Häntä piiloon: hännän luu kutistetaan (malli ja luuranko pysyvät ennallaan, config hahmo.hanta)
    if (!H.hanta) this.bones.Hanta.scale.setScalar(1e-4);
    this.jouluvaatteet = pueJoulu(this.bones);
    this.joulu(this.jouluPaalla);
    this.ready = true;
  }

  // Jouluteema päälle tai pois (asetuksista)
  joulu(paalla) {
    this.jouluPaalla = paalla;
    for (const o of this.jouluvaatteet || []) o.visible = !!paalla;
  }

  // Hyppy: loikka ja venytys. Laskeutuminen: litistys.
  bounce(kind) {
    this.stretchV += kind === 'jump' ? 9 : -11;
    if (kind === 'jump') this.hopT = 0;
  }

  // pose: PoseTrackerin tulos (tai null), motion: MotionDetector (kalibroitu) tai null
  update(pose, motion, dt) {
    if (!this.ready) return;
    const H = this.cfg.hahmo;
    this.t += dt;
    const st = motion && motion.cal ? motion.state : null;
    const present = !!pose && (!st || st.present);

    // --- 1. Kohdeasento: lasketaan jokaiselle luulle kierto lepoasennosta ---
    const pts = present ? this.points(pose) : null;
    for (const n of ORDER) this.bones[n].quaternion.copy(this.rest[n]);
    this.model.updateMatrixWorld(true);
    if (pts) {
      const P = (i) => pts[i];
      const mid = (a, b) => P(a).clone().add(P(b)).multiplyScalar(0.5);
      const hip = mid(LM.L_HIP, LM.R_HIP), sh = mid(LM.L_SHOULDER, LM.R_SHOULDER);
      const torso = sh.clone().sub(hip).normalize();
      const hipR = P(LM.R_HIP).clone().sub(P(LM.L_HIP));
      const shR = P(LM.R_SHOULDER).clone().sub(P(LM.L_SHOULDER));
      this.aim('Lantio', UP.clone().lerp(torso, H.nojaus).normalize(), hipR);
      this.aim('Selka', UP.clone().lerp(torso, 0.6).normalize(), hipR.clone().add(shR));
      this.aim('Rinta', torso, shR);
      const ears = mid(LM.L_EAR, LM.R_EAR);
      const head = ears.clone().sub(sh).normalize().lerp(torso, 0.5).normalize();
      if (pose.pts[LM.L_EAR].v > 0.3 && pose.pts[LM.R_EAR].v > 0.3) {
        this.aim('Paa', head, P(LM.R_EAR).clone().sub(P(LM.L_EAR)));
      }
      // Kyykyssä ylävartalo kumartuu eteen ja pää painuu: näyttää selvästi väistöltä
      if (st && st.present && st.hipOffset < 0) {
        const f = clamp(-st.hipOffset * this.metersPerS(motion) * H.kyykkyKerroin / (this.legRest * H.maxKyykky), 0, 1);
        const a = -THREE.MathUtils.degToRad(H.kumarrus) * f;
        this.lean('Selka', a * 0.55);
        this.lean('Rinta', a * 0.45);
        this.lean('Paa', -THREE.MathUtils.degToRad(H.kumarrusPaa) * f);
      }
      const vis = this.cfg.pehmennys.nakyvyysRaja;
      for (const n in LIMBS) {
        const [a, b] = LIMBS[n];
        const ok = pose.pts[a].v >= vis && pose.pts[b].v >= vis;
        this.aim(n, ok ? P(b).clone().sub(P(a)).normalize() : RELAXED[n].clone().normalize());
      }
    }

    // Loikka: jokainen tunnistettu hyppy näkyy selvänä hyppynä, vaikka lapsen oma hyppy olisi pieni
    let hop = 0;
    if (this.hopT >= 0) {
      this.hopT += dt;
      // Peli voi antaa oman loikan (avatar.hyppyKorkeus / hyppyKesto), muuten config hahmo
      // Nopea ponnistus ylös (hyppyNousu = osuus kestosta), sitten hidas lasku: nalle on heti korkealla
      const p = this.hopT / (this.hyppyKesto ?? H.hyppyKesto), r = H.hyppyNousu;
      const kaari = p < r ? 1 - (1 - p / r) ** 2 : 1 - ((p - r) / (1 - r)) ** 2;
      if (p >= 1) this.hopT = -1; else hop = kaari * (this.hyppyKorkeus ?? H.hyppyKorkeus);
    }
    // Kyykky: vartalo laskee korostetusti, polvet koukistuvat. Ilmassa jalat vedetään koukkuun.
    let squat = 0;
    if (pts && st && st.present) {
      const want = Math.max(0, -st.hipOffset) * this.metersPerS(motion) * H.kyykkyKerroin;
      const drop = (n) => this.legRest - (this.bones['Reisi' + n].getWorldPosition(V()).y - this.bones['Jalkatera' + n].getWorldPosition(V()).y);
      squat = clamp(want - Math.min(drop('_O'), drop('_V')), 0, this.legRest * H.maxKyykky);
    }
    const tuck = hop * H.hyppyPolvet;
    this.tuck = tuck;
    if (squat + tuck > 0.002) for (const n in SIDES) this.legIK(n, squat + tuck);
    for (const n in this.footDir) this.aim(n, this.footDir[n]);
    // --- 2. Pehmennys: nykyinen asento liukuu kohti kohdeasentoa ---
    const k = 1 - Math.exp(-dt * H.seurantaNopeus);
    for (const n of ORDER) {
      const b = this.bones[n];
      this.target[n].copy(b.quaternion);
      this.smooth[n].slerp(this.target[n], k);
      b.quaternion.copy(this.smooth[n]);
    }
    this.secondary(dt, st);
    this.model.updateMatrixWorld(true);

    // --- 3. Paikka: sivuttain kaistan mukaan, jalat lattiassa, hyppy nostaa ---
    const lw = this.cfg.maailma.kaistaLeveys;
    const xGoal = st && st.present ? clamp(st.laneOffset / H.askelS, -1.4, 1.4) * lw : 0;
    this.x += (xGoal - this.x) * k;
    const jumpGoal = st && st.jump.active ? Math.max(0, st.hipOffset) * this.metersPerS(motion) * H.hyppyKerroin : 0;
    this.lift += (jumpGoal - this.lift) * k;
    const lowest = Math.min(this.bones.Jalkatera_O.getWorldPosition(V()).y, this.bones.Jalkatera_V.getWorldPosition(V()).y);
    this.groundY += ((this.ankleRest - (lowest - this.root.position.y)) - this.groundY) * k;
    // Ilmassa koukistetut jalat eivät saa laskea vartaloa: lisätään koukistus takaisin korkeuteen
    this.root.position.set(this.x, this.groundY + Math.max(this.lift, hop) + this.tuck, 0);

    // --- 4. Venytys ja litistys (jousi) ---
    this.stretchV += (-this.stretch * 120 - this.stretchV * 2 * H.venytysPalautuminen) * dt;
    this.stretch += this.stretchV * dt;
    const s = clamp(this.stretch * H.venytys, -0.35, 0.35);
    this.body.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
  }

  // Lapsen pisteet hahmon maailmassa: x = oikealle, y = ylös, z = poispäin katsojasta (lapsen eteen = -z)
  points(pose) {
    const d = this.cfg.hahmo.syvyys;
    if (pose.world) return pose.world.map((p) => V(p.x, p.y, p.z * d));
    return pose.pts.map((p) => V(p.x, -p.y, 0));   // simulaattori: vain kuvan taso
  }

  // Lapsen hartialeveys (S) hahmon metreinä: lapsen pituus (nenästä nilkkoihin) suhteessa hahmon pituuteen
  metersPerS(motion) {
    const c = motion.cal;
    return this.cfg.hahmo.korkeus * 0.85 / Math.max(1, c.bodyH / c.S);
  }

  // Kallistaa luuta eteen (negatiivinen kulma) tai taakse hahmon oman sivuakselin ympäri
  lean(n, ang) {
    const b = this.bones[n];
    const axis = this.right.Lantio.clone().applyQuaternion(this.bones.Lantio.getWorldQuaternion(new THREE.Quaternion()));
    const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
    const q = new THREE.Quaternion().setFromAxisAngle(axis, ang);
    b.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq));
    b.updateMatrixWorld(true);
  }

  // Jalan koukistus: nilkka nostetaan lantiota kohti määrän 'raise' verran (kahden luun IK).
  // Polvet menevät eteen ja hieman ulospäin, jotta koukistus näkyy myös takaa.
  legIK(n, raise) {
    const A = this.bones['Reisi' + n].getWorldPosition(V());
    const B = this.bones['Saari' + n].getWorldPosition(V());
    const C = this.bones['Jalkatera' + n].getWorldPosition(V());
    const l1 = A.distanceTo(B), l2 = B.distanceTo(C);
    const T = C.add(V(0, raise, 0));
    const dir = T.clone().sub(A);
    const d = clamp(dir.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
    dir.normalize();
    const bend = V(SIDES[n] * this.cfg.hahmo.polvetUlos, 0, -1).projectOnPlane(dir).normalize();
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const knee = A.clone().addScaledVector(dir, cosA * l1).addScaledVector(bend, Math.sqrt(1 - cosA * cosA) * l1);
    const ankle = A.clone().addScaledVector(dir, d);
    this.aim('Reisi' + n, knee.clone().sub(A).normalize());
    this.aim('Saari' + n, ankle.sub(knee).normalize());
  }

  // Kääntää luun osoittamaan suuntaan dir. right = mihin hahmon oikean pitäisi osoittaa (kierto luun ympäri).
  aim(n, dir, right = null) {
    const b = this.bones[n];
    const wq = b.getWorldQuaternion(new THREE.Quaternion());
    const cur = UP.clone().applyQuaternion(wq);
    const delta = new THREE.Quaternion().setFromUnitVectors(cur, dir);
    if (right && right.lengthSq() > 1e-8) {
      const r0 = this.right[n].clone().applyQuaternion(wq).applyQuaternion(delta).projectOnPlane(dir);
      const r1 = right.clone().projectOnPlane(dir);
      if (r0.lengthSq() > 1e-6 && r1.lengthSq() > 1e-6) {
        r0.normalize(); r1.normalize();
        const ang = Math.atan2(r0.clone().cross(r1).dot(dir), r0.dot(r1));
        delta.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, ang));
      }
    }
    const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
    b.quaternion.premultiply(pq.clone().invert().multiply(delta).multiply(pq));
    b.updateMatrixWorld(true);
  }

  // Häntä heiluu ja korvat heilahtavat hypyissä
  secondary(dt, st) {
    const H = this.cfg.hahmo;
    const run = st && st.run.active ? 2 : 1;
    const wag = THREE.MathUtils.degToRad(H.hantaKulma) * run * Math.sin(this.t * H.hantaNopeus * run);
    this.turn('Hanta', UP, wag);
    const vy = (this.lift - this.prevLift) / Math.max(dt, 1e-3);
    this.prevLift = this.lift;
    this.earA += (-vy * H.korvaJousto - this.earA) * (1 - Math.exp(-dt * 10));
    this.turn('Korva_O', V(0, 0, 1), -this.earA);
    this.turn('Korva_V', V(0, 0, 1), this.earA);
  }

  // Kiertää luuta maailman akselin ympäri lepoasennosta (vanhemman nykyisen asennon suhteen)
  turn(n, axis, ang) {
    const b = this.bones[n];
    b.quaternion.copy(this.rest[n]);
    if (!ang) return;
    const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
    const q = new THREE.Quaternion().setFromAxisAngle(axis, ang);
    b.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq));
  }

  // Maailmankoordinaatit efekteille (käsien vanat, hyppytähdet, taukorengas)
  hand(side) { return this.ready ? this.bones[side === 'right' ? 'Kasi_O' : 'Kasi_V'].getWorldPosition(V()) : null; }
  foot(side) { return this.ready ? this.bones[side === 'right' ? 'Jalkatera_O' : 'Jalkatera_V'].getWorldPosition(V()) : null; }
  get korkeus() { return this.cfg.hahmo.korkeus; }
  get headTop() { return this.ready ? this.root.position.clone().add(V(0, this.cfg.hahmo.korkeus * 1.05, 0)) : null; }
  point(y) { return V(0, y, 0); }
  get feet() { return this.ready ? V(this.root.position.x, this.root.position.y, 0) : null; }
}
