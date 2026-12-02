// 3D-näkymä: piirtäjä, kamera hahmon takana, valot, polku ja kaistat.
// Hahmo katsoo kohti -Z-suuntaa (poispäin katsojasta), kamera on hahmon takana +Z-puolella.
// Hahmon oikea puoli on ruudulla oikealla (+X).
import * as THREE from 'three';

export class Scene3D {
  constructor(canvas, cfg) {
    this.cfg = cfg;
    const L = cfg.laatu, W = cfg.maailma;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, L.maxDpr);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.shadowMap.enabled = L.varjot;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = this.scene = new THREE.Scene();
    // Kaikki pelimaailman sisältö tähän ryhmään: peilikuvanäkymässä ryhmä käännetään (scale.x = -1)
    this.content = new THREE.Group();
    scene.add(this.content);
    this.cam = { ...cfg.kamera3d, tila: 'takaa' };
    scene.background = taivas(W.taivas, W.horisontti);
    scene.fog = new THREE.Fog(W.horisontti, W.sumuAlku, W.sumuLoppu);

    const K = cfg.kamera3d;
    this.camera = new THREE.PerspectiveCamera(K.kuvakulma, 16 / 9, 0.1, 200);
    this.camX = 0;

    // Valot: taivaan ja maan sävy, päävalo kameran puolelta (valaisee hahmon selän) ja reunavalo edestä
    const LV = W.valot;
    const hemi = this.hemi = new THREE.HemisphereLight(LV.taivasVari, LV.maaVari, LV.taivas);
    scene.add(hemi);
    const key = this.key = new THREE.DirectionalLight(LV.paaVari, LV.paa);
    key.position.set(1.6, 4.5, 3.5);
    key.castShadow = L.varjot;
    key.shadow.mapSize.set(L.varjoKoko, L.varjoKoko);
    const sc = key.shadow.camera;
    sc.left = -1.6; sc.right = 1.6; sc.top = 2; sc.bottom = -1; sc.near = 0.5; sc.far = 12;
    key.shadow.bias = -0.0005;
    this.content.add(key, key.target);
    const rim = new THREE.DirectionalLight(LV.reunaVari, LV.reuna);
    rim.position.set(-1.5, 3, -4);
    scene.add(rim);
    this.rim = rim;

    this.buildPath();
  }

  buildPath() {
    const W = this.cfg.maailma, c = this.cfg.varit, lw = W.kaistaLeveys, len = W.polunPituus;
    const g = this.path = new THREE.Group();
    const plane = (w, l, mat, x, y) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, -len / 2 + 6);
      g.add(m); return m;
    };
    // Lattia ja polku
    plane(60, len, new THREE.MeshStandardMaterial({ color: W.taivas, roughness: 1 }), 0, -0.01).receiveShadow = true;
    plane(lw * 3 + 0.3, len, new THREE.MeshStandardMaterial({ color: W.polku, roughness: 0.9 }), 0, 0).receiveShadow = true;
    // Kaistat: vasen sininen, keski vaalea, oikea punainen. Aktiivinen kaista kirkastuu.
    this.lanes = [c.vasen, '#FFF4D6', c.oikea].map((col, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: W.kaistaHimmea, depthWrite: false });
      plane(lw - 0.08, len, mat, (i - 1) * lw, 0.002);
      return mat;
    });
    // Reunaviivat ja kaistojen rajat katkoviivoina, jotka liikkuvat juostessa
    const tex = viivakuvio();
    tex.repeat.set(1, len / 1.2);
    this.dash = tex;
    for (const x of [-1.5, -0.5, 0.5, 1.5]) {
      const edge = Math.abs(x) > 1;
      const mat = new THREE.MeshBasicMaterial({ color: edge ? W.reuna : '#FFF4D6', map: edge ? null : tex,
        transparent: true, opacity: edge ? 0.9 : 0.5, depthWrite: false });
      plane(edge ? 0.07 : 0.05, len, mat, x * lw, 0.004);
    }
    this.content.add(g);
  }

  // Pelin oma kamera: { taakse, korkeus, alas, kuvakulma, tila: 'takaa' | 'edesta' }. Ilman argumenttia oletukset.
  // 'edesta' = kamera nallen edessä ja kuva peilattu (lapsi näkee nallen kuin peilikuvansa).
  setCamera(opts = {}) {
    this.cam = { ...this.cfg.kamera3d, tila: 'takaa', ...opts };
    this.camera.fov = this.cam.kuvakulma;
    this.camera.updateProjectionMatrix();
    this.content.scale.x = this.cam.tila === 'edesta' ? -1 : 1;
    // Valot kameran puolelle: edestä kuvattaessa päävalo valaisee hahmon kasvot ja reunavalo tulee takaa
    this.valoPuoli = this.cam.tila === 'edesta' ? -1 : 1;
    this.rim.position.set(-1.5, 3, -4 * this.valoPuoli);
  }

  setSky(top, bottom) {
    if (this.scene.background && this.scene.background.dispose) this.scene.background.dispose();
    this.scene.background = taivas(top, bottom);
    this.scene.fog.color.set(bottom);
  }

  // Sumun etäisyydet (m). Ilman argumentteja config-oletukset.
  setFog(near, far) {
    const W = this.cfg.maailma;
    this.scene.fog.near = near ?? W.sumuAlku;
    this.scene.fog.far = far ?? W.sumuLoppu;
  }

  // Valot: { taivas, maa (värit), ymparisto (taivasvalon voimakkuus), aurinko (voimakkuus), aurinkoVari, reuna (voimakkuus), reunaVari }.
  // Puuttuvat kentät jäävät ennalleen. Kutsu resetLighting() palauttaa config-oletukset.
  setLighting(o = {}) {
    if (o.taivas !== undefined) this.hemi.color.set(o.taivas);
    if (o.maa !== undefined) this.hemi.groundColor.set(o.maa);
    if (o.ymparisto !== undefined) this.hemi.intensity = o.ymparisto;
    if (o.aurinko !== undefined) this.key.intensity = o.aurinko;
    if (o.aurinkoVari !== undefined) this.key.color.set(o.aurinkoVari);
    if (o.reuna !== undefined) this.rim.intensity = o.reuna;
    if (o.reunaVari !== undefined) this.rim.color.set(o.reunaVari);
  }

  resetLighting() {
    const LV = this.cfg.maailma.valot;
    this.setLighting({ taivas: LV.taivasVari, maa: LV.maaVari, ymparisto: LV.taivas, aurinko: LV.paa,
      aurinkoVari: LV.paaVari, reuna: LV.reuna, reunaVari: LV.reunaVari });
  }

  // Taivas, sumu ja valot takaisin config-oletuksiin
  resetSky() {
    const W = this.cfg.maailma;
    this.setSky(W.taivas, W.horisontti);
    this.setFog();
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // followX = hahmon sivuttaispaikka, lane = -1/0/1 tai null, run = juoksuvauhti 0–1
  update(dt, followX, lane, run) {
    const K = this.cam;
    this.camX += (followX * K.seuraaSivulle - this.camX) * (1 - Math.exp(-dt * 4));
    const a = THREE.MathUtils.degToRad(K.alas);
    if (K.tila === 'edesta') {               // nallen edessä, katse nalleen päin (peilattu sisältö)
      this.camera.position.set(-this.camX, K.korkeus, -K.taakse);
      this.camera.rotation.set(-a, Math.PI, 0, 'YXZ');
    } else {
      this.camera.position.set(this.camX, K.korkeus, K.taakse);
      this.camera.rotation.set(-a, 0, 0, 'YXZ');
    }
    this.key.target.position.set(followX, 0, 0);
    this.key.position.set(followX + 1.6, 4.5, 3.5 * (this.valoPuoli || 1));
    const W = this.cfg.maailma;
    this.lanes.forEach((m, i) => {
      const goal = lane === i - 1 ? W.kaistaKirkas : W.kaistaHimmea;
      m.opacity += (goal - m.opacity) * (1 - Math.exp(-dt * 10));
    });
    this.dash.offset.y += run * this.cfg.maailma.juoksuNopeus * dt / 1.2;
    this.quality(dt);
  }

  // Automaattinen laatutaso: jos piirto on pitkään hidasta, lasketaan tarkkuutta ja lopulta varjot pois
  quality(dt) {
    const L = this.cfg.laatu;
    if (dt <= 0) return;
    this.fps = this.fps ? this.fps + 0.05 * (1 / dt - this.fps) : 60;
    this.slow = this.fps < L.alaraja ? (this.slow || 0) + dt : 0;
    if (this.slow < L.odotus) return;
    this.slow = 0; this.fps = 60;
    if (this.dpr > L.minDpr) {
      this.dpr = Math.max(L.minDpr, this.dpr - 0.25);
      this.renderer.setPixelRatio(this.dpr);
      const s = this.renderer.getSize(new THREE.Vector2());
      this.renderer.setSize(s.x, s.y, false);
    } else if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = false;
      this.key.castShadow = false;
    }
  }

  get qualityText() {
    return `tarkkuus ${this.dpr.toFixed(2)}${this.renderer.shadowMap.enabled ? '' : ' · ei varjoja'}`;
  }

  render() { this.renderer.render(this.scene, this.camera); }

  // 3D-piste -> ruudun koordinaatit (w × h)
  project(v, w, h) {
    const p = v.clone().project(this.camera);
    return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h };
  }
}

// Taivas: pystysuuntainen liukuväri
function taivas(top, bottom) {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(0.55, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Katkoviiva: puolet valkoista, puolet läpinäkyvää, toistuu polun pituudelta
function viivakuvio() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 34);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
