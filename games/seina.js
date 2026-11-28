// Seinä tulee: värikäs paikkauskangasseinä lähestyy nallea, ja siinä on aukko, jonka muotoinen asento pitää tehdä.
// Kamera on nallen takana kuten muissakin peleissä: seinä tulee edestä (pakopisteestä) kohti nallea ja kameraa.
// Nalle muuttuu puoliläpinäkyväksi seinän lähestyessä, jotta aukon muoto näkyy nallen läpi.
// Asento tunnistetaan nallen luiden suunnista, joten raja-arvot ovat kulmia, ei pikseleitä.
// Seinä ja konfetti ovat ryhmässä "kaanto" (z peilattu): koodin z kasvaa nallesta poispäin, maailmassa se on -Z eli edessä.
// x = nallen oikea = ruudun oikea.

import { CONFIG } from '../config.js';

export const ASETUKSET = CONFIG.seina; // säätöarvot: config.js

// Asennot. ehdot: 'kasi'/'jalka' (suunta kuvatasossa [x, y] ja toleranssi asteina, x > 0 = nallen oikea),
// 'kyykky' (liikkeentunnistus), 'nosta' (kyseinen jalka ylempänä kuin toinen).
// reika: aukon luurankoon käytetyt suunnat. kasi: [olkavarsi+kyynärvarsi suunta], jalka: [reisi, sääri].
const S = (x, y) => ({ O: [x, y], V: [-x, y] });
const SUORA = { O: [[0.08, -1], [0.05, -1]], V: [[-0.08, -1], [-0.05, -1]] };
const ALAS = S(0.2, -1);
const POSET = [
  { id: 'ylos', ikoni: '🙌', teksti: 'Kädet ylös!', puhe: 'Kädet ylös!',
    ehdot: [{ k: 'kasi', p: 'O', d: [0.15, 1], tol: 40 }, { k: 'kasi', p: 'V', d: [-0.15, 1], tol: 40 }],
    reika: { kasi: S(0.15, 1), jalka: SUORA } },
  { id: 'tahti', ikoni: '⭐', teksti: 'Tähti!', puhe: 'Tähti!',
    ehdot: [{ k: 'kasi', p: 'O', d: [0.75, 0.75], tol: 35 }, { k: 'kasi', p: 'V', d: [-0.75, 0.75], tol: 35 },
      { k: 'jalka', p: 'O', d: [0.4, -1], tol: 17 }, { k: 'jalka', p: 'V', d: [-0.4, -1], tol: 17 }],
    reika: { kasi: S(0.75, 0.75), jalka: { O: [[0.4, -1], [0.4, -1]], V: [[-0.4, -1], [-0.4, -1]] } } },
  { id: 'kyykky', ikoni: '🏋️', teksti: 'Kyykky!', puhe: 'Kyykky!',
    ehdot: [{ k: 'kyykky' }],
    reika: { kasi: S(0.55, -0.8), jalka: { O: [[0.8, -0.45], [-0.15, -1]], V: [[-0.8, -0.45], [0.15, -1]] } } },
  { id: 'sivu_O', ikoni: '✋', teksti: 'Nosta <b class="o">oikea</b> käsi sivulle!', puhe: 'Nosta oikea käsi sivulle!', puoli: 'oikea',
    ehdot: [{ k: 'kasi', p: 'O', d: [1, 0.05], tol: 35 }, { k: 'kasi', p: 'V', d: [-0.2, -1], tol: 45 }],
    reika: { kasi: { O: [1, 0.05], V: [-0.2, -1] }, jalka: SUORA } },
  { id: 'sivu_V', ikoni: '🤚', teksti: 'Nosta <b class="v">vasen</b> käsi sivulle!', puhe: 'Nosta vasen käsi sivulle!', puoli: 'vasen',
    ehdot: [{ k: 'kasi', p: 'V', d: [-1, 0.05], tol: 35 }, { k: 'kasi', p: 'O', d: [0.2, -1], tol: 45 }],
    reika: { kasi: { O: [0.2, -1], V: [-1, 0.05] }, jalka: SUORA } },
  { id: 'kone', ikoni: '✈️', teksti: 'Lentokone!', puhe: 'Lentokone!',
    ehdot: [{ k: 'kasi', p: 'O', d: [1, 0.05], tol: 30 }, { k: 'kasi', p: 'V', d: [-1, 0.05], tol: 30 }],
    reika: { kasi: S(1, 0.05), jalka: SUORA } },
  { id: 'flamingo_V', ikoni: '🦩', teksti: 'Seiso <b class="v">vasemmalla</b> jalalla!', puhe: 'Seiso vasemmalla jalalla!', puoli: 'vasen',
    ehdot: [{ k: 'nosta', p: 'O' }],
    reika: { kasi: ALAS, jalka: { O: [[0.8, -0.3], [-0.2, -1]], V: [[0, -1], [0, -1]] } } },
  { id: 'flamingo_O', ikoni: '🦩', teksti: 'Seiso <b class="o">oikealla</b> jalalla!', puhe: 'Seiso oikealla jalalla!', puoli: 'oikea',
    ehdot: [{ k: 'nosta', p: 'V' }],
    reika: { kasi: ALAS, jalka: { O: [[0, -1], [0, -1]], V: [[-0.8, -0.3], [0.2, -1]] } } },
];

const kulma = (ax, ay, bx, by) => {
  const l = Math.hypot(ax, ay) * Math.hypot(bx, by);
  return l < 1e-6 ? 180 : Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / l))) * 57.29578;
};

// Puhdas arviointi (testattavissa): n = { kasi:{O:[x,y],V:[x,y]}, jalka:{...}, jalkaY:{O,V}, kyykky }, tolK = toleranssin kerroin
export function tayttaa(pose, n, tolK = 1, A = ASETUKSET) {
  for (const e of pose.ehdot) {
    if (e.k === 'kyykky') { if (!n.kyykky) return false; }
    else if (e.k === 'nosta') {
      const toinen = e.p === 'O' ? 'V' : 'O';
      // Kelpaa, jos nallen jalka on ylempänä TAI liiketunnistus näkee lapsen jalan nousseen (toimii, vaikka nilkka ei näy hyvin)
      const nalle = n.jalkaY[e.p] - n.jalkaY[toinen] >= A.jalkaNosto;
      const lapsi = n.nosto && n.nosto[e.p] - n.nosto[toinen] >= A.jalkaNostoS;
      if (!nalle && !lapsi) return false;
    } else {
      const v = n[e.k][e.p];
      if (Math.hypot(v[0], v[1]) < A.kasiPieninPituus) return false;
      if (kulma(v[0], v[1], e.d[0], e.d[1]) > e.tol * tolK) return false;
    }
  }
  return true;
}

export default class Seina {
  static id = 'seina';
  static nimi = 'Seinä tulee';
  static kuvake = '🧱';
  static kamera = 'takaa';

  constructor(ctx) {
    this.ctx = ctx;
    const { THREE, scene, avatar } = ctx;
    this.THREE = THREE;
    this.scene = scene;
    this.av = avatar;
    const A = ASETUKSET;
    this.tolK = A.toleranssi[ctx.asetukset.vaikeus] || 1;

    this.faasi = 'odota'; this.t = -A.ensimmainenTauko; this.p = 0;
    this.meter = 0; this.ok = false; this.glow = 0;
    this.pose = null; this.edellinen = -1; this.pussi = [];
    this.tulos = null; this.nopeus = 0;
    this.kn = { z: 0, rot: 0, rotZ: 0, y: 0, t: 0, aktiivinen: false };
    this.world = null; this.piilotettuPolku = false; this.kuollut = false;
    this.kaanto = new THREE.Group(); this.kaanto.scale.z = -1; scene.add(this.kaanto); // seinä nallen eteen
    this.nakyvyys = 1;
    ctx.world.setCamera({ ...A.kamera });

    this.mitat();
    this.rakennaSeina();
    this.rakennaHehku();
    this.rakennaHiukkaset();
    this.rakennaDOM();
    this._v = new THREE.Vector3(); this._w = new THREE.Vector3();
    this.nimet = {};
    for (const p of ['O', 'V']) this.nimet[p] = { o: 'Olkavarsi_' + p, h: 'Kasi_' + p, r: 'Reisi_' + p, j: 'Jalkatera_' + p };
    this.nayte = { kasi: { O: [0, 0], V: [0, 0] }, jalka: { O: [0, 0], V: [0, 0] }, jalkaY: { O: 0, V: 0 }, kyykky: false };

    // Ympäristö (toisen tekijän tiedosto): jos puuttuu tai kaatuu, peli toimii ilman
    try {
      if (ctx.world.path) { ctx.world.path.visible = false; this.piilotettuPolku = true; }
      import('../engine/environment.js').then((m) => {
        if (this.kuollut) return;
        try { this.world = m.createWorld({ THREE, world: ctx.world, scene, cfg: ctx.cfg }, { tyyppi: 'aukio' }); }
        catch (err) { console.warn('Ympäristö ei käynnisty:', err); }
      }).catch((err) => console.warn('Ympäristöä ei löytynyt:', err));
    } catch (err) { console.warn(err); }
  }

  // Nallen mittasuhteet luiden välisistä etäisyyksistä (ei riipu asennosta)
  mitat() {
    const THREE = this.THREE, scene = this.scene, av = this.av;
    const B = av.bones;
    scene.updateMatrixWorld(true);
    const P = (n) => scene.worldToLocal(B[n].getWorldPosition(new THREE.Vector3()));
    const d = (a, b) => P(a).distanceTo(P(b));
    const g = this.g = {};
    g.ylaKasi = d('Olkavarsi_O', 'Kyynarvarsi_O'); g.alaKasi = d('Kyynarvarsi_O', 'Kasi_O');
    g.reisi = d('Reisi_O', 'Saari_O'); g.saari = d('Saari_O', 'Jalkatera_O');
    const lattia = Math.min(P('Jalkatera_O').y, P('Jalkatera_V').y);
    g.olkaY = (P('Olkavarsi_O').y + P('Olkavarsi_V').y) / 2 - lattia;
    g.lantioY = (P('Reisi_O').y + P('Reisi_V').y) / 2 - lattia;
    g.olkaX = Math.abs(P('Olkavarsi_O').x - P('Olkavarsi_V').x) / 2;
    g.lantioX = Math.abs(P('Reisi_O').x - P('Reisi_V').x) / 2;
    g.paaY = P('Paa').y - lattia + ASETUKSET.paaYlos;
    g.kasiPit = g.ylaKasi + g.alaKasi;
  }

  // --- Rakennus ---
  rakennaSeina() {
    const { THREE } = this, A = ASETUKSET;
    const W = A.seinaLeveys, H = A.seinaKorkeus;
    this.cv = document.createElement('canvas');
    this.cv.width = Math.round(W * A.kuvaPxMetri); this.cv.height = Math.round(H * A.kuvaPxMetri);
    this.g2 = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.seinaGeo = new THREE.PlaneGeometry(W, H); this.seinaGeo.translate(0, H / 2, 0);
    this.frontMat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide });
    this.backMat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide, color: A.takaVari });
    const etu = new THREE.Mesh(this.seinaGeo, this.frontMat);
    const taka = new THREE.Mesh(this.seinaGeo, this.backMat);
    taka.position.z = A.seinaSyvyys;
    // kehys: kolme palkkia (vasen, oikea, ylä) jaetulla materiaalilla
    const k = A.kehysPaksuus;
    this.kehysMat = new THREE.MeshBasicMaterial({ color: A.kehysVari });
    this.kehysGeoP = new THREE.BoxGeometry(k, H + k, A.seinaSyvyys + 0.1);
    this.kehysGeoY = new THREE.BoxGeometry(W + 2 * k, k, A.seinaSyvyys + 0.1);
    const kv = new THREE.Mesh(this.kehysGeoP, this.kehysMat), ko = new THREE.Mesh(this.kehysGeoP, this.kehysMat);
    const ky = new THREE.Mesh(this.kehysGeoY, this.kehysMat);
    const zc = A.seinaSyvyys / 2;
    kv.position.set(-W / 2 - k / 2, H / 2 + k / 2, zc); ko.position.set(W / 2 + k / 2, H / 2 + k / 2, zc);
    ky.position.set(0, H + k / 2, zc);
    this.seina = new THREE.Group();
    this.seina.add(etu, taka, kv, ko, ky);
    this.seina.visible = false;
    this.kaanto.add(this.seina);
  }

  rakennaHehku() {
    const { THREE } = this, A = ASETUKSET;
    this.rengasGeo = new THREE.RingGeometry(A.rengasSade * 0.7, A.rengasSade, 40);
    this.rengasMat = new THREE.MeshBasicMaterial({ color: A.hehkuVari, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.rengas = new THREE.Mesh(this.rengasGeo, this.rengasMat);
    this.rengas.rotation.x = -Math.PI / 2; this.rengas.position.y = 0.02;
    this.scene.add(this.rengas);
    // nallen materiaalit: tallennetaan alkuperäinen hehku, jotta se voidaan palauttaa
    this.mats = []; this.lapi = []; const nahty = new Set();
    this.av.model.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) {
        if (nahty.has(m)) continue;
        nahty.add(m);
        this.lapi.push({ m, transparent: m.transparent, opacity: m.opacity }); // läpinäkyvyys palautetaan lopussa
        if (m.emissive) this.mats.push({ m, e: m.emissive.clone() });
      }
    });
    this.hehkuVari = new THREE.Color(A.hehkuVari);
  }

  rakennaHiukkaset() {
    const { THREE } = this, A = ASETUKSET, N = A.hiukkasia;
    this.hp = new Float32Array(N * 3); this.hv = new Float32Array(N * 3); this.hl = new Float32Array(N);
    const col = new Float32Array(N * 3), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      c.set(A.varit[i % A.varit.length]); col.set([c.r, c.g, c.b], i * 3);
      this.hp[i * 3 + 1] = -50;
    }
    this.hGeo = new THREE.BufferGeometry();
    this.hGeo.setAttribute('position', new THREE.BufferAttribute(this.hp, 3).setUsage(THREE.DynamicDrawUsage));
    this.hGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.hMat = new THREE.PointsMaterial({ size: A.hiukkasKoko, vertexColors: true, transparent: true, depthWrite: false, fog: false });
    this.hPts = new THREE.Points(this.hGeo, this.hMat);
    this.hPts.frustumCulled = false;
    this.kaanto.add(this.hPts);
  }

  rakennaDOM() {
    const A = ASETUKSET, cfg = this.ctx.cfg;
    const st = document.createElement('style');
    st.textContent = `.seina-nimi b.o{color:${cfg.varit.oikea}}.seina-nimi b.v{color:${cfg.varit.vasen}}.seina-nimi b{font-weight:400}`;
    const nimi = this.nimiEl = document.createElement('div');
    nimi.className = 'nimi seina-nimi';
    Object.assign(nimi.style, { position: 'fixed', left: '50%', top: '13%', transform: 'translateX(-50%)', zIndex: 4, pointerEvents: 'none',
      fontSize: 'calc(var(--u, 1vw) * 5.6)', textAlign: 'center', maxWidth: '90vw', opacity: 0, whiteSpace: 'nowrap' });
    const mitta = this.mittaEl = document.createElement('div');
    Object.assign(mitta.style, { position: 'fixed', left: '50%', bottom: '7%', transform: 'translateX(-50%)', zIndex: 4, pointerEvents: 'none',
      width: 'calc(var(--u, 1vw) * 28)', height: 'calc(var(--u, 1vw) * 2.6)', borderRadius: '999px', background: 'rgba(75,42,18,.55)',
      boxShadow: '0 0 0 calc(var(--u, 1vw) * .35) var(--ruskea, #4B2A12)', overflow: 'hidden', opacity: 0, transition: 'opacity .25s' });
    const taytto = this.tayttoEl = document.createElement('div');
    Object.assign(taytto.style, { height: '100%', width: '0%', borderRadius: '999px', background: '#FFC83A' });
    mitta.appendChild(taytto);
    this.dom = [st, nimi, mitta];
    for (const e of this.dom) document.body.appendChild(e);
  }

  // --- Kierros ---
  start() { this.faasi = 'odota'; this.t = -ASETUKSET.ensimmainenTauko; }
  onEvent() {}

  valitsePose() {
    if (!this.pussi.length) {
      this.pussi = POSET.map((_, i) => i).sort(() => Math.random() - 0.5);
      if (this.pussi[this.pussi.length - 1] === this.edellinen) this.pussi.reverse();   // sama ei kahdesti peräkkäin
    }
    return this.edellinen = this.pussi.pop();
  }

  uusiSeina() {
    const A = ASETUKSET, r = this.ctx.round;
    const pose = this.pose = POSET[this.ensin ? this.valitsePose() : 0];
    this.ensin = true;
    this.piirraSeina(pose);
    const T = A.tulonAikaAlku + (A.tulonAikaLoppu - A.tulonAikaAlku) * r.vaikeus;
    this.nopeus = (A.alkuEtaisyys - A.ratkaisuZ) / T;
    this.z = A.alkuEtaisyys; this.seinaX = this.av.x;
    this.seina.visible = true; this.seina.scale.y = 1;
    this.seina.position.set(this.seinaX, 0, this.z);
    this.faasi = 'tulo'; this.tulos = null; this.meter = 0; this.tayta = 0;
    this.nayta(pose.ikoni + ' ' + pose.teksti, true);
    this.ctx.audio.puhu(pose.puhe);
    this.mittaEl.style.opacity = 1;
  }

  nayta(html, pysyva) {
    const el = this.nimiEl;
    el.innerHTML = html; el.style.opacity = 1;
    if (el.animate) el.animate([{ transform: 'translateX(-50%) scale(.4)' }, { transform: 'translateX(-50%) scale(1.15)', offset: 0.6 }, { transform: 'translateX(-50%) scale(1)' }],
      { duration: 380, easing: 'ease-out' });
    if (!pysyva) this.piilotusAika = 1.1; else this.piilotusAika = 0;
  }

  update(dt) {
    const A = ASETUKSET, r = this.ctx.round;
    if (this.world) this.world.update(dt, 0);
    const st = this.ctx.motion.state;

    if (this.faasi === 'odota') {
      this.t += dt;
      this.meter = Math.max(0, this.meter - dt / A.tyhjennysAika); this.ok = false;
      if (this.piilotusAika > 0 && (this.piilotusAika -= dt) <= 0) this.nimiEl.style.opacity = 0;
      if (this.t >= 0 && !this.kn.aktiivinen) this.uusiSeina();
    } else {
      // arviointi tulossa ja työnnön aikana vain tulovaiheessa
      if (this.faasi === 'tulo') {
        this.ok = st.present && this.arvioi(r.vaikeus);
        this.meter = Math.max(0, Math.min(1, this.meter + (this.ok ? dt / A.tayttoAika : -dt / A.tyhjennysAika)));
        this.z -= this.nopeus * dt;
        if (this.z <= A.ratkaisuZ) this.ratkaise();
      } else {    // 'ohi': seinä jatkaa läpi
        this.z -= this.nopeus * dt;
      }
      // jyrinä kasvaa lähestyessä
      const lahella = this.faasi === 'tulo' ? 1 - Math.min(1, this.z / A.alkuEtaisyys) : 0;
      const k = A.tarinaAmpl * lahella * lahella;
      const ph = this.ph = (this.ph || 0) + dt;
      const sink = Math.max(0, Math.min(1, (A.uppoaZ - this.z) / A.uppoamisMatka));
      this.seina.position.set(this.seinaX + Math.sin(ph * 47) * k, Math.abs(Math.sin(ph * 61)) * k * 0.7, this.z);
      this.seina.scale.y = Math.max(0.001, 1 - sink);
      if (this.faasi === 'ohi' && sink >= 1) {
        this.seina.visible = false; this.faasi = 'odota';
        this.t = -(A.taukoAlku + (A.taukoLoppu - A.taukoAlku) * r.vaikeus);
        this.mittaEl.style.opacity = 0; this.nimiEl.style.opacity = 0;
      }
    }

    // työntö: nalle liukuu seinän mukana ja palaa jousella
    this.tyonto(dt);
    this.paivitaHehku(dt);
    this.paivitaHiukkaset(dt);
    this.tayttoEl.style.width = (this.meter * 100).toFixed(0) + '%';
    this.tayttoEl.style.background = this.ok ? ASETUKSET.hehkuVari : '#FFC83A';
  }

  // Nallen luiden suunnat -> näyte -> arviointi
  arvioi(vaikeus) {
    const n = this.nayte, c = this.scene, B = this.av.bones, v = this._v, w = this._w;
    for (const p of ['O', 'V']) {
      const N = this.nimet[p];
      c.worldToLocal(B[N.o].getWorldPosition(v)); c.worldToLocal(B[N.h].getWorldPosition(w));
      n.kasi[p][0] = w.x - v.x; n.kasi[p][1] = w.y - v.y;
      c.worldToLocal(B[N.r].getWorldPosition(v)); c.worldToLocal(B[N.j].getWorldPosition(w));
      n.jalka[p][0] = w.x - v.x; n.jalka[p][1] = w.y - v.y; n.jalkaY[p] = w.y;
    }
    const st = this.ctx.motion.state;
    n.kyykky = !!st.squat.active;
    n.nosto = { O: st.legs.right.lift, V: st.legs.left.lift }; // lapsen oikea = nallen oikea
    return tayttaa(this.pose, n, this.tolK * (1 - ASETUKSET.vaikeusKiristys * vaikeus));
  }

  ratkaise() {
    const A = ASETUKSET, r = this.ctx.round, a = this.ctx.audio;
    this.faasi = 'ohi';
    const onnistui = this.ok || this.meter >= A.riittava;
    this.tulos = onnistui;
    const paikka = this.av.headTop;
    if (onnistui) {
      r.osuma(A.pisteet, { paikka, puoli: this.pose.puoli });
      a.soita('seina');
      this.av.bounce('jump');
      this.purske(this.av.x, this.g.olkaY, 0);
      this.nayta(A.kehut[(Math.random() * A.kehut.length) | 0], false);
    } else {
      this.kn.aktiivinen = true; this.kn.t = 0;
      r.virhe({ paikka });
      this.nayta(A.hups, false);
    }
  }

  tyonto(dt) {
    const A = ASETUKSET, kn = this.kn, b = this.av.body;
    if (!kn.aktiivinen) return;
    kn.t += dt;
    if (this.faasi === 'ohi' && this.tulos === false && this.z < A.ratkaisuZ) {
      // seinä työntää nallea edellään
      const goal = Math.max(-A.tyontoMax, Math.min(0, this.z - A.ratkaisuZ));
      kn.z = goal; kn.rot = -A.tyontoKallistus * Math.min(1, -goal / 0.5); kn.y = 0; kn.rotZ = 0; kn.vapaa = 0;
    } else {
      kn.vapaa = (kn.vapaa || 0) + dt;
      const f = 1 - Math.exp(-dt * A.palautusNopeus);
      kn.z -= kn.z * f; kn.rot -= kn.rot * f;
      kn.y = Math.abs(Math.sin(kn.vapaa * 9)) * 0.25 * Math.exp(-kn.vapaa * 3);
      kn.rotZ = Math.sin(kn.vapaa * 14) * 0.25 * Math.exp(-kn.vapaa * 3.5);
      if (kn.vapaa > 1.6) { kn.aktiivinen = false; kn.z = kn.rot = kn.y = kn.rotZ = 0; }
    }
    // z ja kallistus käännetään: seinä tulee edestä, joten nalle kaatuu selälleen kameraa kohti
    b.position.set(0, kn.y, -kn.z); b.rotation.set(-kn.rot, 0, kn.rotZ);
  }

  paivitaHehku(dt) {
    const A = ASETUKSET;
    const goal = this.faasi === 'tulo' ? Math.max(this.ok ? 1 : 0, this.meter) : (this.tulos ? 1 : 0);
    const f = 1 - Math.exp(-dt * 10);
    this.glow += (goal - this.glow) * f;
    const g = this.glow < 0.01 ? 0 : this.glow;
    for (const { m, e } of this.mats) {
      m.emissive.copy(e);
      if (g) m.emissive.r += this.hehkuVari.r * A.hehkuVoima * g, m.emissive.g += this.hehkuVari.g * A.hehkuVoima * g, m.emissive.b += this.hehkuVari.b * A.hehkuVoima * g;
    }
    this.rengasMat.opacity = g * 0.85;
    this.rengas.position.x = this.av.x;
    // Nalle puoliläpinäkyväksi, kun seinä tulee: aukon muoto näkyy nallen läpi
    const tavoite = this.faasi === 'tulo' ? A.nalleNakyvyys : 1;
    this.nakyvyys += (tavoite - this.nakyvyys) * (1 - Math.exp(-dt * A.nakyvyysNopeus));
    this.asetaNakyvyys(this.nakyvyys > 0.995 ? 1 : this.nakyvyys);
  }

  asetaNakyvyys(a) {
    if (a === this.edNakyvyys) return;
    this.edNakyvyys = a;
    for (const o of this.lapi) {
      const lapinakyva = o.transparent || a < 1;
      if (o.m.transparent !== lapinakyva) { o.m.transparent = lapinakyva; o.m.needsUpdate = true; }
      o.m.opacity = o.opacity * a;
    }
  }

  purske(x, y, z) {
    const N = ASETUKSET.hiukkasia;
    for (let i = 0; i < N; i++) {
      const a = Math.random() * 6.283, s = 1.5 + Math.random() * 2.5;
      this.hp[i * 3] = x + (Math.random() - 0.5) * 0.6; this.hp[i * 3 + 1] = y + Math.random() * 0.4 - 0.2; this.hp[i * 3 + 2] = z;
      this.hv[i * 3] = Math.cos(a) * s; this.hv[i * 3 + 1] = 2 + Math.random() * 3; this.hv[i * 3 + 2] = Math.sin(a) * s * 0.6 - 1.5;
      this.hl[i] = 1.1 + Math.random() * 0.5;
    }
  }
  paivitaHiukkaset(dt) {
    const N = ASETUKSET.hiukkasia, p = this.hp, v = this.hv;
    let elossa = false;
    for (let i = 0; i < N; i++) {
      if (this.hl[i] <= 0) continue;
      this.hl[i] -= dt; elossa = true;
      v[i * 3 + 1] -= 7 * dt;
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      if (this.hl[i] <= 0) p[i * 3 + 1] = -50;
    }
    if (elossa) this.hGeo.attributes.position.needsUpdate = true;
  }

  // --- Seinän ja aukon piirto (canvas) ---
  piirraSeina(pose) {
    const A = ASETUKSET, g = this.g2, px = A.kuvaPxMetri, W = A.seinaLeveys, H = A.seinaKorkeus;
    const cw = this.cv.width, ch = this.cv.height;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, cw, ch);
    g.fillStyle = A.sauma; g.fillRect(0, 0, cw, ch);
    // paikkapalat: kirkkaita kangaslappuja katkoviivaommelin, joka toinen rivi sivuun
    const bh = A.palaKorkeus * px, bw = A.palaLeveys * px, gap = 0.025 * px;
    for (let row = 0, y = ch - bh; y > -bh; row++, y -= bh) {
      for (let x = (row % 2 ? -bw / 2 : 0); x < cw; x += bw) {
        g.fillStyle = A.varit[(Math.random() * A.varit.length) | 0];
        g.beginPath(); g.roundRect(x + gap, y + gap, bw - 2 * gap, bh - 2 * gap, 0.05 * px); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + gap * 2, y + gap * 1.5, bw - gap * 4, bh * 0.14);
        g.setLineDash([0.05 * px, 0.04 * px]); g.lineWidth = 0.012 * px; g.strokeStyle = A.ommel;
        g.beginPath(); g.roundRect(x + 0.06 * px, y + 0.06 * px, bw - 0.12 * px, bh - 0.12 * px, 0.03 * px); g.stroke();
      }
    }
    g.setLineDash([]);
    const luuranko = this.reikaLuuranko(pose);
    g.lineCap = 'round'; g.lineJoin = 'round';
    this.muoto(g, luuranko, A.reunus * 2, A.reunusVari);   // vaalea reunus
    g.globalCompositeOperation = 'destination-out';
    this.muoto(g, luuranko, 0, '#000');                    // varsinainen aukko
    g.globalCompositeOperation = 'source-over';
    this.tex.needsUpdate = true;
  }

  // Aukon nivelpisteet metreinä (x oikealle, y ylös lattiasta) nallen omilla pituuksilla
  reikaLuuranko(pose) {
    const G = this.g, R = pose.reika, L = {};
    const norm = (d, len) => { const l = Math.hypot(d[0], d[1]); return [d[0] / l * len, d[1] / l * len]; };
    const runko = G.olkaY - G.lantioY;
    for (const [p, s] of [['O', 1], ['V', -1]]) {
      const hip = [s * G.lantioX, 0], sh = [s * G.olkaX, runko];
      const h1 = norm(R.jalka[p][0], G.reisi), h2 = norm(R.jalka[p][1], G.saari);
      const knee = [hip[0] + h1[0], hip[1] + h1[1]];
      const foot = [knee[0] + h2[0], knee[1] + h2[1]];
      const ad = norm(R.kasi[p], G.kasiPit);
      L[p] = { hip, knee, foot, sh, hand: [sh[0] + ad[0], sh[1] + ad[1]] };
    }
    const lattia = Math.min(L.O.foot[1], L.V.foot[1]);   // jalat lattiaan
    for (const p of ['O', 'V']) for (const k in L[p]) L[p][k] = [L[p][k][0], L[p][k][1] - lattia];
    L.paa = [0, G.paaY - G.lantioY - lattia];
    L.lantio = [0, -lattia]; L.olka = [0, runko - lattia];
    return L;
  }

  muoto(g, L, lisa, vari) {
    const A = ASETUKSET, px = A.kuvaPxMetri, W = A.seinaLeveys, H = A.seinaKorkeus;
    const X = (x) => (x + W / 2) * px, Y = (y) => (H - y) * px;
    g.strokeStyle = vari; g.fillStyle = vari;
    const viiva = (a, b, w) => { g.lineWidth = (w + lisa) * px; g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); };
    viiva(L.lantio, L.olka, A.vartaloLeveys);
    for (const p of ['O', 'V']) {
      const l = L[p];
      g.lineWidth = (A.jalkaLeveys + lisa) * px; g.beginPath(); g.moveTo(X(l.hip[0]), Y(l.hip[1])); g.lineTo(X(l.knee[0]), Y(l.knee[1])); g.lineTo(X(l.foot[0]), Y(l.foot[1])); g.stroke();
      viiva(l.sh, l.hand, A.kasiLeveys);
      viiva(L.olka, l.sh, A.kasiLeveys);
    }
    g.beginPath(); g.arc(X(L.paa[0]), Y(L.paa[1]), (A.paaSade + lisa / 2) * px, 0, 6.2832); g.fill();
  }

  dispose() {
    this.kuollut = true;
    for (const { m, e } of this.mats) m.emissive.copy(e);
    for (const o of this.lapi) { o.m.opacity = o.opacity; if (o.m.transparent !== o.transparent) { o.m.transparent = o.transparent; o.m.needsUpdate = true; } }
    const b = this.av.body; b.position.set(0, 0, 0); b.rotation.set(0, 0, 0);
    this.scene.remove(this.kaanto, this.rengas);
    this.seinaGeo.dispose(); this.kehysGeoP.dispose(); this.kehysGeoY.dispose(); this.rengasGeo.dispose(); this.hGeo.dispose();
    this.frontMat.dispose(); this.backMat.dispose(); this.kehysMat.dispose(); this.rengasMat.dispose(); this.hMat.dispose();
    this.tex.dispose();
    this.cv.width = this.cv.height = 1;
    for (const e of this.dom) e.remove();
    if (this.world) { try { this.world.dispose(); } catch (err) { console.warn(err); } this.world = null; }
    if (this.piilotettuPolku && this.ctx.world.path) this.ctx.world.path.visible = true;
  }
}
