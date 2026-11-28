// Juoksija: nalle juoksee kolmikaistaista metsäpolkua. Aidat yli (hyppy), palkit alta (kyykky), kivet väistetään (sivuaskel).
// Napit (pelin kolikot) kerätään käsillä. Juoksu paikallaan = turbo. Lisävoimat: magneetti ja kilpi.
// Pelaa vain ctx.motion.state-tilaa ja tapahtumia. Kaikki oliot poolissa (ei uusia olioita ruudun aikana).
import { CONFIG } from '../config.js';
import { createWorld, osa, yhdista, mykky } from '../engine/environment.js';
import { Hiukkaset } from './peliosat.js';

export const ASETUKSET = CONFIG.juoksija; // säätöarvot: config.js

const A = ASETUKSET;
const TAU = Math.PI * 2;
const PI = Math.PI;

export default class Juoksija {
  static id = 'juoksija';
  static nimi = 'Juoksija';
  static kuvake = '🏃';
  static kamera = 'takaa';

  constructor(ctx) {
    this.ctx = ctx;
    const T = this.T = ctx.THREE;
    this.maailma = createWorld({ THREE: T, world: ctx.world, scene: ctx.scene, cfg: ctx.cfg }, { tyyppi: 'polku' });
    this.ryhma = new T.Group();
    ctx.scene.add(this.ryhma);
    this.vapaa = [];
    this.rnd = Math.random;
    this.perusFov = ctx.cfg.kamera3d.kuvakulma;
    ctx.world.setCamera({ ...A.kamera });             // kauempaa ja ylempää: nalle pienempi ja alempana
    ctx.avatar.hyppyKorkeus = A.hyppyKorkeus;         // korkeampi ja pidempi loikka: nalle ylittää aidan selvästi
    ctx.avatar.hyppyKesto = A.hyppyKesto;

    const seuraa = (o) => (this.vapaa.push(o), o);
    const lambert = seuraa(new T.MeshLambertMaterial({ vertexColors: true }));
    const mesh = (geo, mat, n) => {
      const m = new T.InstancedMesh(seuraa(geo), mat, n);
      m.count = 0; m.frustumCulled = false;
      m.setColorAt(0, new T.Color(1, 1, 1));
      this.ryhma.add(m);
      return m;
    };
    // Geometriat
    const aita = (() => {
      const o = [];
      for (const x of [-0.36, 0.36]) o.push(osa(T, new T.BoxGeometry(0.09, 0.62, 0.09).translate(x, 0.31, 0), '#FFF3D6', '#FFF3D6'));
      for (const y of [0.2, 0.46]) o.push(osa(T, new T.BoxGeometry(0.82, 0.11, 0.07).translate(0, y, 0), '#FF8A1F', '#FFB347'));
      for (const x of [-0.25, 0, 0.25]) o.push(osa(T, new T.BoxGeometry(0.12, 0.12, 0.08).translate(x, 0.46, 0), '#FFFFFF', '#FFFFFF'));
      return yhdista(T, o);
    })();
    const palkki = (() => {
      const o = [], v = ['#8E4BE0', '#FFD23C', '#8E4BE0'];
      v.forEach((c, i) => o.push(osa(T, new T.BoxGeometry(0.3, 0.2, 0.2).translate((i - 1) * 0.3, 1.15, 0), c, c)));
      for (const x of [-0.35, 0.35]) o.push(osa(T, new T.BoxGeometry(0.04, 2.3, 0.04).translate(x, 2.3, 0), '#A8703C', '#A8703C'));
      o.push(osa(T, new T.BoxGeometry(0.95, 0.14, 0.14).translate(0, 3.45, 0), '#8A5A34', '#8A5A34'));
      return yhdista(T, o);
    })();
    const kivi = yhdista(T, [
      osa(T, mykky(T, 0.55, 1.25, 1.0, 1.05, 0, 0.4, 0, 0.35), '#7F78A8', '#D5CFF0'),
      osa(T, mykky(T, 0.3, 1, 0.8, 1, 0.5, 0.2, 0.3, 0.3, 0), '#7F78A8', '#D5CFF0'),
    ]);
    const nappi = (() => {
      const o = [osa(T, new T.CylinderGeometry(0.3, 0.3, 0.09, 16).rotateX(PI / 2), '#FFF0D0', '#FFF0D0')];
      for (const s of [1, -1]) {
        o.push(osa(T, new T.CylinderGeometry(0.22, 0.22, 0.03, 16).rotateX(PI / 2).translate(0, 0, s * 0.055), '#FFFFFF', '#FFFFFF'));
        for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
          o.push(osa(T, new T.CylinderGeometry(0.035, 0.035, 0.03, 8).rotateX(PI / 2).translate(dx * 0.07, dy * 0.07, s * 0.075), '#6E4020', '#6E4020'));
        }
      }
      return yhdista(T, o);
    })();
    const magneetti = yhdista(T, [
      osa(T, new T.TorusGeometry(0.2, 0.07, 6, 12, PI).translate(0, 0.22, 0), '#FF3B4E', '#FF3B4E'),
      ...[-0.2, 0.2].map((x) => osa(T, new T.BoxGeometry(0.14, 0.24, 0.14).translate(x, 0.1, 0), '#F4F4F4', '#FF3B4E')),
    ]);
    const kilpi = osa(T, new T.IcosahedronGeometry(0.3, 1).translate(0, 0.3, 0), '#59C8FF', '#D6F4FF');
    // Timantti: kaksi kartiota (8 tahkoa), kirkas ja harvinaisempi kuin nappi
    const timantti = yhdista(T, [
      osa(T, new T.ConeGeometry(0.26, 0.16, 8).translate(0, 0.08, 0), A.varit.timanttiYla, A.varit.timanttiYla),
      osa(T, new T.ConeGeometry(0.26, 0.36, 8).rotateX(PI).translate(0, -0.18, 0), A.varit.timanttiAla, A.varit.timanttiYla),
    ]);

    this.obM = [mesh(aita, lambert, 12), mesh(palkki, lambert, 12), mesh(kivi, lambert, 8)];
    this.nappiM = mesh(nappi, lambert, 56);
    this.timanttiMat = seuraa(new T.MeshLambertMaterial({ vertexColors: true, emissive: A.varit.timanttiHohde }));
    this.timanttiM = mesh(timantti, this.timanttiMat, 56);
    this.hiukkaset = new Hiukkaset(T, this.ryhma, A.hiukkasia);
    this.voimaM = [mesh(magneetti, lambert, 2), mesh(kilpi, lambert, 2)];

    // Maamerkit esteiden edessä: väritetty polku ja nuolet kohti nallea
    const [c, g] = [document.createElement('canvas')];
    c.width = 64; c.height = 128;
    const g2 = c.getContext('2d');
    g2.fillStyle = 'rgba(255,255,255,0.3)'; g2.fillRect(4, 0, 56, 128);
    g2.strokeStyle = '#fff'; g2.lineWidth = 8; g2.lineJoin = 'round'; g2.lineCap = 'round';
    for (const y of [14, 54, 94]) { g2.beginPath(); g2.moveTo(10, y); g2.lineTo(32, y + 22); g2.lineTo(54, y); g2.stroke(); }
    const tex = seuraa(new T.CanvasTexture(c));
    tex.colorSpace = T.SRGBColorSpace;
    const merkkiMat = seuraa(new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    this.merkkiM = mesh(seuraa(new T.PlaneGeometry(1, 1)), merkkiMat, 20);
    this.merkkiVarit = [A.varit.merkkiAita, A.varit.merkkiPalkki, A.varit.merkkiKivi].map((x) => new T.Color(x));

    // Kilpikupla, magneettirengas ja nopeusviivat
    const kuplaMat = seuraa(new T.MeshBasicMaterial({ color: A.varit.kilpi, transparent: true, opacity: 0.25, depthWrite: false }));
    this.kupla = new T.Mesh(seuraa(new T.SphereGeometry(1, 14, 10)), kuplaMat);
    this.kupla.scale.set(0.95, 1.15, 0.95); this.kupla.visible = false;
    const rengasMat = seuraa(new T.MeshBasicMaterial({ color: A.varit.magneetti, transparent: true, opacity: 0.7, depthWrite: false }));
    this.rengas = new T.Mesh(seuraa(new T.TorusGeometry(1, 0.04, 6, 28).rotateX(PI / 2)), rengasMat);
    this.rengas.visible = false;
    this.ryhma.add(this.kupla, this.rengas);
    this.viivaMat = seuraa(new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false }));
    this.viivaM = mesh(seuraa(new T.BoxGeometry(0.025, 0.025, 1)), this.viivaMat, A.viivat);
    this.viivaM.count = A.viivat;
    this.viivaX = new Float32Array(A.viivat); this.viivaY = new Float32Array(A.viivat); this.viivaZ = new Float32Array(A.viivat);
    for (let i = 0; i < A.viivat; i++) this.arvoViiva(i, true);

    // Apuoliot (ei uusia ruudun aikana)
    this.Q = new T.Quaternion(); this.E = new T.Euler(); this.P = new T.Vector3(); this.S = new T.Vector3(); this.M = new T.Matrix4();
    this.C = new T.Color(); this.tmp = new T.Vector3(); this.hO = new T.Vector3(); this.hV = new T.Vector3();
    this.Qmerkki = new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, 0, 0));
    this.cNappi = new T.Color(A.varit.nappi); this.cVasen = new T.Color(A.varit.vasen); this.cOikea = new T.Color(A.varit.oikea);

    // Esteet (kind 0 aita, 1 palkki, 2 kivi), napit ja lisävoimat: taulukot, poisto vaihtamalla viimeisen kanssa
    this.on = 0; this.ox = new Float32Array(20); this.oz = new Float32Array(20); this.ok = new Uint8Array(20); this.os = new Uint8Array(20);
    this.bn = 0; this.bx = new Float32Array(56); this.by = new Float32Array(56); this.bz = new Float32Array(56);
    this.bs = new Int8Array(56); this.bp = new Float32Array(56); this.bk = new Uint8Array(56); // bk 1 = timantti
    this.vn = 0; this.vx = new Float32Array(2); this.vz = new Float32Array(2); this.vk = new Uint8Array(2);
    this.ilm = [];      // tulevat puheilmoitukset

    this.kesk = 0; this.aika = 0; this.vauhti = 0; this.turbo = 0;
    this.matka = 0; this.kohta = A.alkuMatka; this.vuoro = 0; this.edEste = -1; this.seuraavaVoima = A.voimaVali;
    this.suoja = 0; this.kompastus = 0; this.magneetti = 0; this.kilpi = 0;
    this.puheCd = 0; this.sinceJump = 9; this.sinceSquat = 9;
    this.edElamat = ctx.round.elamat;
    this.aktiivinen = false;
  }

  start() { this.aktiivinen = true; }

  onEvent(e) {
    if (e.type === 'jump' || e.type === 'land') this.sinceJump = 0;
    else if (e.type === 'squat' || e.type === 'squatEnd') this.sinceSquat = 0;
  }

  // ---------- Sisällön luonti ----------
  lisaaEste(kind, x, s) {
    if (this.on >= 20) return;
    const i = this.on++;
    this.ox[i] = x; this.oz[i] = -(s - this.matka); this.ok[i] = kind; this.os[i] = 0;
  }
  lisaaNappi(x, y, s, puoli) {
    if (this.bn >= 56) return;
    const i = this.bn++;
    this.bx[i] = x; this.by[i] = y; this.bz[i] = -(s - this.matka); this.bs[i] = puoli; this.bp[i] = this.rnd() * TAU;
    this.bk[i] = !puoli && y >= A.timanttiKorkeus ? 1 : 0; // korkealla (hypyn tai kurotuksen takana) on timantti
  }
  lisaaVoima(kind, x, s) {
    if (this.vn >= 2) return;
    const i = this.vn++;
    this.vx[i] = x; this.vz[i] = -(s - this.matka); this.vk[i] = kind;
  }
  jono(x, y, s0, n, puoli = 0) { for (let k = 0; k < n; k++) this.lisaaNappi(x, y, s0 + k * A.nappiVali, puoli); }
  kaista() { return Math.floor(this.rnd() * 3); }

  seuraavaSegmentti() {
    const d = this.ctx.round.vaikeus, r = this.rnd(), s0 = this.kohta, X = A.kaistaX;
    if (this.vuoro++ % 2 === 0) {
      // Keräysosuus
      if (s0 > this.seuraavaVoima) {
        this.seuraavaVoima = s0 + A.voimaVali;
        const L = this.kaista();
        this.lisaaVoima(this.rnd() < 0.5 ? 0 : 1, X[L], s0 + 2);
        this.jono(X[L], A.nappiKorkeus, s0 + 5, 4);
        this.kohta = s0 + 12;
      } else if (r < 0.4) {
        this.jono(X[this.kaista()], A.nappiKorkeus, s0, 6);
        this.kohta = s0 + 6 * A.nappiVali + 3;
      } else if (r < 0.65) {
        this.jono(X[this.kaista()], A.nappiKorkeaY, s0, 4);
        this.kohta = s0 + 4 * A.nappiVali + 3;
      } else {
        const puoli = this.rnd() < 0.5 ? -1 : 1;
        const x = Math.max(-1.75, Math.min(1.75, this.ctx.avatar.x + puoli * A.sivuX));
        this.jono(x, A.nappiKorkeus + 0.2, s0 + 2, 5, puoli);
        if (d < A.puheRaja && this.rnd() < A.sivuPuheTodennakoisyys) this.ilm.push({ s: s0 + 2, t: 'puoli', puoli });
        this.kohta = s0 + 5 * A.nappiVali + 4;
      }
      return;
    }
    // Estesuoritus: ei samaa kahta kertaa peräkkäin
    const valinnat = [0, 2];
    if (d >= A.palkkiRaja) valinnat.push(1);
    if (d >= A.kivi2Raja) valinnat.push(3);
    let k = valinnat[Math.floor(r * valinnat.length)];
    if (k === this.edEste && valinnat.length > 1) k = valinnat[(valinnat.indexOf(k) + 1) % valinnat.length];
    this.edEste = k;
    const s = s0 + 3, L = this.kaista();
    if (k === 0) {                 // aita: kolme yksikköä kaistojen yli, napit kaarena
      for (let i = 0; i < 3; i++) this.lisaaEste(0, X[i], s);
      this.lisaaNappi(X[L], 1.1, s - 1, 0); this.lisaaNappi(X[L], 1.55, s, 0); this.lisaaNappi(X[L], 1.1, s + 1, 0);
      this.ilm.push({ s, t: 'aita' });
    } else if (k === 1) {          // palkki: kyykkää alta, matalat napit
      for (let i = 0; i < 3; i++) this.lisaaEste(1, X[i], s);
      this.jono(X[L], 0.5, s - 0.9, 3);
      this.ilm.push({ s, t: 'palkki' });
    } else {                       // kivi: yksi tai kaksi kaistaa, vapaalle kaistalle napit
      let lanes, G;
      if (k === 3) { G = L; lanes = [0, 1, 2].filter((i) => i !== G); }
      else { lanes = [L]; G = L === 1 ? (this.rnd() < 0.5 ? 0 : 2) : 1; }
      for (const i of lanes) this.lisaaEste(2, X[i], s);
      this.jono(X[G], A.nappiKorkeus, s - 2.4, 5);
      this.ilm.push({ s, t: 'kivi', lanes, g: G });
    }
    this.kohta = s + A.esteVali;
  }

  // ---------- Pääsilmukka ----------
  update(dt, aika) {
    if (!this.aktiivinen) return;
    dt = Math.min(dt, 0.1);
    const ctx = this.ctx, st = ctx.motion.state, av = ctx.avatar, R = ctx.round;
    this.sinceJump += dt; this.sinceSquat += dt;
    this.puheCd -= dt; this.suoja -= dt;

    // Vauhti: perusvauhti nousee vaikeuden mukana, juoksu paikallaan on turbo
    const d = R.vaikeus, base = A.vauhtiAlku + (A.vauhtiLoppu - A.vauhtiAlku) * d;
    const juoksu = st.run.active ? st.run.speed : 0;
    this.turbo += (juoksu - this.turbo) * (1 - Math.exp(-dt * A.turboPehmennys));
    const auto = ctx.asetukset.automaattiJuoksu !== false;
    const tavoite = auto ? base * (1 + A.turboKerroin * this.turbo) : base * A.juoksuVauhtiKerroin * this.turbo;
    this.vauhti += (tavoite - this.vauhti) * (1 - Math.exp(-dt * 3));
    const v = this.vauhti, dz = v * dt;
    this.matka += dz;
    ctx.world.camera.fov = this.perusFov + A.turboKuvakulma * this.turbo;
    ctx.world.camera.updateProjectionMatrix();
    this.maailma.update(dt, v);

    // Jatka-valinnan jälkeen: raivaa edestä ja anna suoja
    if (R.elamat > this.edElamat) { this.suoja = 2.5; this.tyhjennaLahella(3); }
    this.edElamat = R.elamat;

    while (this.kohta - this.matka < A.syntyEtaisyys) this.seuraavaSegmentti();

    const ax = av.x, ay = av.ready ? av.root.position.y : 0;
    const ilmassa = st.jump.active || ay > A.ilmassaKorkeus || this.sinceJump < A.liikeAnteeksi;
    const kyykyssa = st.squat.active || this.sinceSquat < A.liikeAnteeksi;

    // Esteet: liiku, törmäys, poisto
    let osuttu = false;
    for (let i = 0; i < this.on;) {
      this.oz[i] += dz;
      const z = this.oz[i];
      if (z > A.poistoZ) { this.poistaEste(i); continue; }
      if (!this.os[i] && z + A.osumaSyvyys > -A.osumaLeveys && z - dz - A.osumaSyvyys < A.osumaLeveys) {
        const k = this.ok[i];
        const selvia = k === 0 ? ilmassa : k === 1 ? kyykyssa
          : (Math.abs(this.ox[i] - ax) > A.kiviLeveys || ay > A.kiviHyppyKorkeus);
        if (selvia) { this.os[i] = 1; if (k < 2) this.ylitetty(k, ax, ay); } else if (this.suoja <= 0) osuttu = true;
      }
      i++;
    }
    if (osuttu) this.tormays();

    // Kädet
    let lahella = false;
    for (let i = 0; i < this.bn; i++) if (this.bz[i] > -1.5 && this.bz[i] < 1.5) { lahella = true; break; }
    let hO = null, hV = null;
    if (lahella || this.vn) {
      const b = av.bones;
      if (b && b.Kasi_O && b.Kasi_V) { hO = b.Kasi_O.getWorldPosition(this.hO); hV = b.Kasi_V.getWorldPosition(this.hV); }
    }
    const r = A.nappiSade + this.turbo * 0.2, t = this.aika += dt;

    // Napit
    const veto = (1 - Math.exp(-dt * A.magneettiVeto));
    for (let i = 0; i < this.bn;) {
      this.bz[i] += dz;
      const z = this.bz[i];
      if (z > A.poistoZ) { this.poistaNappi(i); continue; }
      const sivu = this.bs[i];
      if (!sivu && z > -A.magneettiMatka) {
        let k = 0;
        if (this.magneetti > 0) k = veto;
        else if (this.turbo > A.turboRaja && z > -3) k = veto * this.turbo * 0.6;
        if (k) { this.bx[i] += (ax - this.bx[i]) * k; this.by[i] += (1.0 - this.by[i]) * k; }
      }
      let kerattu = 0, puoli;
      if (z > -1.2 && z - dz < 1.2) {
        const bx = this.bx[i], by = this.by[i], rr = r * r;
        if (hO && sivu !== -1 && (bx - hO.x) ** 2 + (by - hO.y) ** 2 < rr) { kerattu = 1; puoli = 'oikea'; }
        else if (hV && sivu !== 1 && (bx - hV.x) ** 2 + (by - hV.y) ** 2 < rr) { kerattu = 1; puoli = 'vasen'; }
        else if (!sivu && by < 1.0 && Math.abs(bx - ax) < A.vartaloSade && Math.abs(z) < 0.6) kerattu = 1;
      }
      if (kerattu) {
        let p = sivu ? A.nappiSivuPisteet : this.bk[i] ? A.timanttiPisteet : A.nappiPisteet;
        if (this.bk[i]) this.hiukkaset.purske(this.bx[i], this.by[i], z, A.varit.timanttiKipina, A.timanttiKipinat, 3, 0.05, 0.5, 1, 4);
        if (this.turbo > A.turboRaja) p += A.turboPisteLisa;
        this.tmp.set(this.bx[i], this.by[i], z);
        ctx.audio.soita('napsu');
        R.osuma(p, { paikka: this.tmp, puoli });
        this.poistaNappi(i); continue;
      }
      i++;
    }

    // Lisävoimat: kosketus vartaloon
    for (let i = 0; i < this.vn;) {
      this.vz[i] += dz;
      const z = this.vz[i];
      if (z > A.poistoZ) { this.poistaVoima(i); continue; }
      if (Math.abs(z) < 0.8 && Math.abs(this.vx[i] - ax) < 0.7) {
        if (this.vk[i] === 0) { this.magneetti = A.magneettiAika; this.puhu('Magneetti!', true); }
        else { this.kilpi = A.kilpiAika; this.puhu('Kilpi!', true); }
        ctx.audio.soita('combo');
        this.poistaVoima(i); continue;
      }
      i++;
    }
    this.magneetti = Math.max(0, this.magneetti - dt); this.kilpi = Math.max(0, this.kilpi - dt);

    // Puheilmoitukset ennen esteitä (opettaa oikean ja vasemman)
    for (let i = 0; i < this.ilm.length;) {
      const n = this.ilm[i];
      if (n.s - this.matka < v * A.puheEtu + 4) { this.ilmoita(n, d); this.ilm.splice(i, 1); } else i++;
    }

    this.hiukkaset.update(dt);
    this.piirra(t, dt, ax);
  }

  // Este ylitetty (aita hypyllä, palkki kyykyllä): pisteet, ääni ja tähtipurske nallen jalkojen alta
  ylitetty(k, ax, ay) {
    const H = this.hiukkaset;
    H.purske(ax, ay + 0.2, 0, A.varit.ylitysKipina, A.ylitysKipinat, 3.5, 0.06, 0.6, 1.2, 5);
    H.purske(ax, ay + 0.2, 0, 0xFFFFFF, 6, 2.5, 0.04, 0.4, 1, 3);
    this.tmp.set(ax, ay + 1.2, 0);
    this.ctx.round.osuma(A.ylitysPisteet, { paikka: this.tmp });
    this.ctx.audio.soita(k === 0 ? 'hyppy' : 'kyykky');
  }

  puhu(teksti, pakko) {
    if (this.puheCd > 0 && !pakko) return;
    this.ctx.audio.puhu(teksti); this.puheCd = A.puheTauko;
  }
  ilmoita(n, d) {
    if (n.t === 'puoli') { this.puhu(n.puoli === 1 ? 'Oikea käsi!' : 'Vasen käsi!'); return; }
    if (d >= A.puheRaja) return;
    if (n.t === 'aita') this.puhu('Hyppää!');
    else if (n.t === 'palkki') this.puhu('Kyykisty!');
    else {
      const l = Math.max(0, Math.min(2, Math.round(this.ctx.avatar.x / A.kaistaX[2])) + 1);
      if (n.lanes.includes(l)) this.puhu(n.g > l ? 'Astu oikealle!' : 'Astu vasemmalle!');
    }
  }

  tormays() {
    const R = this.ctx.round;
    this.tyhjennaLahella(1.2);
    if (this.kilpi > 0) { this.kilpi = 0; this.suoja = 0.8; this.ctx.audio.soita('pomppu'); return; }
    this.suoja = A.suoja; this.kompastus = A.kompastusKesto;
    R.virhe({ paikka: this.ctx.avatar.headTop });
  }
  tyhjennaLahella(rj) {
    for (let i = 0; i < this.on;) { if (Math.abs(this.oz[i]) < rj) this.poistaEste(i); else i++; }
  }

  poistaEste(i) {
    const n = --this.on;
    this.ox[i] = this.ox[n]; this.oz[i] = this.oz[n]; this.ok[i] = this.ok[n]; this.os[i] = this.os[n];
  }
  poistaNappi(i) {
    const n = --this.bn;
    this.bx[i] = this.bx[n]; this.by[i] = this.by[n]; this.bz[i] = this.bz[n]; this.bs[i] = this.bs[n]; this.bp[i] = this.bp[n]; this.bk[i] = this.bk[n];
  }
  poistaVoima(i) {
    const n = --this.vn;
    this.vx[i] = this.vx[n]; this.vz[i] = this.vz[n]; this.vk[i] = this.vk[n];
  }

  asetaM(m, i, x, y, z, ry, sx, sy, sz) {
    this.E.set(0, ry, 0); this.Q.setFromEuler(this.E);
    m.setMatrixAt(i, this.M.compose(this.P.set(x, y, z), this.Q, this.S.set(sx, sy, sz)));
  }

  arvoViiva(i, alku) {
    const a = this.rnd() * TAU, r = 1.4 + this.rnd() * 4.5;
    this.viivaX[i] = Math.cos(a) * r; this.viivaY[i] = 0.3 + this.rnd() * 3.5;
    this.viivaZ[i] = alku ? -30 + this.rnd() * 32 : -30;
  }

  // Päivittää piirtopuskurit ja tehosteet
  piirra(t, dt, ax) {
    const kappaleita = [0, 0, 0], K = this.obM;
    for (let i = 0; i < this.on; i++) {
      const k = this.ok[i], n = kappaleita[k]++;
      this.asetaM(K[k], n, this.ox[i], 0, this.oz[i], 0, 1, 1, 1);
      const pit = k === 2 ? A.merkkiPituus * 0.8 : A.merkkiPituus;
      this.E.set(0, 0, 0); this.Q.copy(this.Qmerkki);
      this.merkkiM.setMatrixAt(i, this.M.compose(this.P.set(this.ox[i], 0.03, this.oz[i] + pit / 2 + 0.3), this.Q, this.S.set(A.merkkiLeveys, pit, 1)));
      this.merkkiM.setColorAt(i, this.merkkiVarit[k]);
    }
    for (let k = 0; k < 3; k++) { K[k].count = kappaleita[k]; K[k].instanceMatrix.needsUpdate = true; }
    this.merkkiM.count = this.on; this.merkkiM.instanceMatrix.needsUpdate = true;
    if (this.merkkiM.instanceColor) this.merkkiM.instanceColor.needsUpdate = true;

    let nn = 0, nt = 0;
    for (let i = 0; i < this.bn; i++) {
      const y = this.by[i] + Math.sin(t * 3 + this.bp[i]) * 0.05;
      if (this.bk[i]) { const s = 1 + 0.08 * Math.sin(t * 7 + this.bp[i]); this.asetaM(this.timanttiM, nt++, this.bx[i], y, this.bz[i], t * 3 + this.bp[i], s, s, s); continue; }
      this.asetaM(this.nappiM, nn, this.bx[i], y, this.bz[i], t * 2.6 + this.bp[i], 1, 1, 1);
      this.nappiM.setColorAt(nn++, this.bs[i] === 1 ? this.cOikea : this.bs[i] === -1 ? this.cVasen : this.cNappi);
    }
    this.timanttiM.count = nt; this.timanttiM.instanceMatrix.needsUpdate = true;
    this.nappiM.count = nn; this.nappiM.instanceMatrix.needsUpdate = true;
    if (this.nappiM.instanceColor) this.nappiM.instanceColor.needsUpdate = true;

    const vm = [0, 0];
    for (let i = 0; i < this.vn; i++) {
      const k = this.vk[i];
      this.asetaM(this.voimaM[k], vm[k]++, this.vx[i], 0.6 + Math.sin(t * 3 + i) * 0.1, this.vz[i], t * 2, 1.4, 1.4, 1.4);
    }
    for (let k = 0; k < 2; k++) { this.voimaM[k].count = vm[k]; this.voimaM[k].instanceMatrix.needsUpdate = true; }

    // Kompastus: nalle kallistuu taakse ja horjuu, vilkkuu suoja-aikana
    const av = this.ctx.avatar;
    if (av.ready) {
      if (this.kompastus > 0) {
        this.kompastus -= dt;
        const p = Math.max(0, this.kompastus) / A.kompastusKesto;
        av.root.rotation.x = -Math.sin((1 - p) * PI) * A.kompastusKallistus;
        av.root.rotation.z = Math.sin((1 - p) * 16) * A.kompastusHorjunta * p;
      } else av.root.rotation.set(0, 0, 0);
      av.root.visible = !(this.suoja > 0 && this.kilpi <= 0 && Math.floor(t * 14) % 2 === 0);
    }
    // Kilpi ja magneetti
    this.kupla.visible = this.kilpi > 0 && (this.kilpi > 2 || Math.floor(t * 8) % 2 === 0);
    this.kupla.position.set(ax, 0.85, 0);
    this.rengas.visible = this.magneetti > 0;
    if (this.rengas.visible) {
      const s = 1.1 + Math.sin(t * 6) * 0.08;
      this.rengas.scale.set(s, 1, s); this.rengas.position.set(ax, 0.06, 0); this.rengas.rotation.y = t * 2;
    }
    // Nopeusviivat turbossa
    const o = Math.max(0, (this.turbo - 0.1) / 0.9) * 0.55;
    this.viivaMat.opacity = o; this.viivaM.visible = o > 0.02;
    if (this.viivaM.visible) {
      const vz = this.vauhti * 1.6 * dt;
      for (let i = 0; i < A.viivat; i++) {
        this.viivaZ[i] += vz;
        if (this.viivaZ[i] > 3) this.arvoViiva(i, false);
        this.asetaM(this.viivaM, i, this.viivaX[i], this.viivaY[i], this.viivaZ[i], 0, 1, 1, A.viivaPituus * (0.6 + this.turbo));
      }
      this.viivaM.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    const ctx = this.ctx, av = ctx.avatar;
    ctx.scene.remove(this.ryhma);
    for (const m of this.ryhma.children) if (m.isInstancedMesh) m.dispose();
    for (const o of this.vapaa) if (o.dispose) o.dispose();
    this.maailma.dispose();
    if (av.root) { av.root.rotation.set(0, 0, 0); av.root.visible = true; }
    av.hyppyKorkeus = undefined; av.hyppyKesto = undefined;
    this.hiukkaset.dispose(this.ryhma);
    ctx.world.setCamera();
  }
}
