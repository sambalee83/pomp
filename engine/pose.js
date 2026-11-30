// Asennon tunnistus: MediaPipen lataus, pisteiden pehmennys ja peilaus.

// Kehon pisteiden numerot (MediaPipe Pose, 33 pistettä). L = lapsen vasen, R = lapsen oikea.
export const LM = {
  NOSE: 0, L_EYE: 2, R_EYE: 5, L_EAR: 7, R_EAR: 8,
  L_SHOULDER: 11, R_SHOULDER: 12, L_ELBOW: 13, R_ELBOW: 14, L_WRIST: 15, R_WRIST: 16,
  L_HIP: 23, R_HIP: 24, L_KNEE: 25, R_KNEE: 26, L_ANKLE: 27, R_ANKLE: 28,
  L_TOE: 31, R_TOE: 32,
};

// Luurangon viivat debug-näkymää varten
export const BONES = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [7, 8],
];

// One Euro -suodin: hidas liike pehmennetään vahvasti (ei tärinää),
// nopea liike kevyesti (ei viivettä).
class OneEuro {
  constructor(minCutoff, beta, dCutoff) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.x = null; this.dx = 0;
  }
  static alpha(dt, cutoff) { return 1 / (1 + 1 / (2 * Math.PI * cutoff * dt)); }
  reset() { this.x = null; this.dx = 0; }
  filter(x, dt) {
    if (this.x === null) { this.x = x; return x; }
    const dx = (x - this.x) / dt;
    this.dx += OneEuro.alpha(dt, this.dCutoff) * (dx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.alpha(dt, cutoff) * (x - this.x);
    return this.x;
  }
}

// Muuntaa mallin raakapisteet pelin käyttöön:
//  - peilaa vaakasuunnan, jotta lapsen oikea käsi on ruudulla oikealla
//  - pehmentää tärinän
//  - palauttaa pisteet videokuvan pikseleinä: { x, y, v } missä v = näkyvyys 0–1
//  - jos mallilta tulee myös 3D-pisteet (world), palauttaa ne metreinä lantion ympärillä:
//    x = lapsen oikealle, y = ylös, z = taaksepäin kamerasta poispäin (lapsen eteen = -z)
export class PoseTracker {
  constructor(cfg) {
    const p = cfg.pehmennys, f = () => new OneEuro(p.minCutoff, p.beta, p.dCutoff);
    this.fx = []; this.fy = []; this.v = []; this.w = [];
    for (let i = 0; i < 33; i++) {
      this.fx.push(f()); this.fy.push(f()); this.v.push(0);
      this.w.push([f(), f(), f()]);
    }
    this.lastT = null;
  }
  reset() {
    for (let i = 0; i < 33; i++) {
      this.fx[i].reset(); this.fy[i].reset(); this.v[i] = 0;
      for (const f of this.w[i]) f.reset();
    }
    this.lastT = null;
  }
  // landmarks: mallin 33 pistettä (x, y välillä 0–1) tai null jos ihmistä ei löytynyt
  // world: mallin 33 3D-pistettä metreinä (valinnainen, simulaattorilla ei ole)
  update(landmarks, vw, vh, tMs, world = null) {
    if (!landmarks || landmarks.length < 33) return null;
    if (this.lastT !== null && tMs - this.lastT > 400) this.reset(); // pitkä tauko: aloita puhtaalta
    const dt = this.lastT === null ? 1 / 30 : Math.max(0.001, (tMs - this.lastT) / 1000);
    this.lastT = tMs;
    const pts = new Array(33);
    for (let i = 0; i < 33; i++) {
      const p = landmarks[i];
      const vis = p.visibility === undefined ? 1 : p.visibility;
      this.v[i] += 0.5 * (vis - this.v[i]);
      pts[i] = {
        x: this.fx[i].filter(1 - p.x, dt) * vw, // 1 - x = peilaus
        y: this.fy[i].filter(p.y, dt) * vh,
        v: this.v[i],
      };
    }
    let w3 = null;
    if (world && world.length >= 33) {
      w3 = new Array(33);
      for (let i = 0; i < 33; i++) {
        const p = world[i], f = this.w[i];
        w3[i] = { x: f[0].filter(-p.x, dt), y: f[1].filter(-p.y, dt), z: f[2].filter(p.z, dt) }; // -x = peilaus
      }
    }
    return { t: tMs, vw, vh, pts, world: w3 };
  }
}

// Mikä malli käytetään: 'auto' = puhelimella kevyt lite, läppärillä tarkempi full
export function chooseModel(cfg) {
  const t = cfg.malli.tyyppi;
  if (t !== 'auto') return t;
  return matchMedia('(pointer: coarse)').matches ? 'lite' : 'full';
}

// Lataa MediaPipen ja tunnistusmallin. detect() palauttaa { landmarks, world } tai null.
export async function createPoseEngine(cfg, delegate, tyyppi = chooseModel(cfg)) {
  const m = cfg.malli;
  const vision = await import(m.kirjasto + '/vision_bundle.mjs');
  const fileset = await vision.FilesetResolver.forVisionTasks(m.kirjasto + '/wasm');
  const make = (d) => vision.PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: m.tiedostot[tyyppi], delegate: d },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: m.luottamus,
    minPosePresenceConfidence: m.luottamus,
    minTrackingConfidence: m.luottamus,
  });
  let used = delegate || m.kiihdytys;
  let landmarker;
  try {
    landmarker = await make(used);
  } catch (err) {
    if (used !== 'GPU') throw err;
    used = 'CPU'; // GPU ei käynnistynyt tällä laitteella
    landmarker = await make(used);
  }
  return {
    delegate: used,
    tyyppi,
    detect(video, tMs) {
      const r = landmarker.detectForVideo(video, tMs);
      if (!r || !r.landmarks || !r.landmarks[0]) return null;
      return { landmarks: r.landmarks[0], world: (r.worldLandmarks && r.worldLandmarks[0]) || null };
    },
    close() { try { landmarker.close(); } catch (e) { /* ei haittaa */ } },
  };
}

// Tunnistus erillisessä säikeessä: piirto jatkuu sujuvana, vaikka yksi tunnistus kestäisi kauan.
// Kuva pienennetään ennen lähetystä (malli.tunnistusLeveys), koska malli käyttää joka tapauksessa pientä kuvaa.
// Rajapinta: submit(video, t) lähettää kuvan, take() palauttaa uusimman tuloksen kerran, busy = tunnistus kesken.
export async function createPoseWorker(cfg, delegate, tyyppi = chooseModel(cfg)) {
  const m = cfg.malli;
  const worker = new Worker(new URL('./poseworker.js', import.meta.url));
  const ready = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Tunnistussäie ei käynnistynyt.')), m.saieAikaraja * 1000);
    worker.onmessage = (e) => {
      clearTimeout(timer);
      if (e.data.type === 'ready') resolve(e.data); else reject(new Error(e.data.message));
    };
    worker.onerror = (e) => { clearTimeout(timer); reject(new Error(e.message || 'Tunnistussäie kaatui.')); };
    worker.postMessage({ type: 'init', kirjasto: m.kirjasto, malli: m.tiedostot[tyyppi],
      delegate: delegate || m.kiihdytys, luottamus: m.luottamus });
  }).catch((err) => { worker.terminate(); throw err; });

  let busy = false, latest = null, canvas = null, g = null;
  worker.onmessage = (e) => {
    const d = e.data;
    busy = false;
    latest = d.type === 'result' ? d : { error: d.message };
    if (api.onResult) api.onResult();
  };
  const api = {
    delegate: ready.delegate, tyyppi, thread: true,
    get busy() { return busy; },
    submit(video, t) {
      const w = Math.min(m.tunnistusLeveys, video.videoWidth), h = Math.round(w * video.videoHeight / video.videoWidth);
      if (!canvas || canvas.width !== w || canvas.height !== h) { canvas = new OffscreenCanvas(w, h); g = canvas.getContext('2d'); }
      g.drawImage(video, 0, 0, w, h);
      const bitmap = canvas.transferToImageBitmap();
      busy = true;
      worker.postMessage({ type: 'detect', bitmap, t }, [bitmap]);
    },
    take() { const r = latest; latest = null; return r; },
    close() { worker.postMessage({ type: 'close' }); setTimeout(() => worker.terminate(), 500); },
    onResult: null, // main.js asettaa: kutsutaan heti, kun tulos on valmis
  };
  return api;
}
