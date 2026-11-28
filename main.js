// Pomp! – vaihe 1b: 3D-testikenttä.
// Kulku: aloitusruutu -> kamera ja mallin lataus -> kalibrointi -> testikenttä.
// Piirto kahdessa kerroksessa: alla 3D-näkymä (three.js), päällä ohjeet, mittarit ja tehosteet (2D).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { startCamera, keepAwake } from './engine/camera.js';
import { createPoseEngine, createPoseWorker, chooseModel, PoseTracker } from './engine/pose.js';
import { Calibrator } from './engine/calibrate.js';
import { MotionDetector } from './engine/motion.js';
import { Avatar } from './engine/avatar.js';
import { Scene3D } from './engine/scene3d.js';
import { Simulator, attachSimControls, SIM_HELP } from './engine/simulator.js';
import { drawDebug } from './engine/debug.js';

const $ = (id) => document.getElementById(id);
const video = $('cam'), canvas = $('stage'), ctx = canvas.getContext('2d');
const FONT = 'Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
const C = { minttu: '#3DE0B0', kerma: '#FFF4D6', paneeli: 'rgba(21, 11, 56, 0.72)', ...CONFIG.varit };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const params = new URLSearchParams(location.search);

// --- 3D-näkymä ja hahmo ---
const world = new Scene3D($('scene'), CONFIG);
const avatar = new Avatar(CONFIG, world.scene);
avatar.load(CONFIG.hahmo.tiedosto).catch((err) => { console.error(err); message('Hahmon lataus epäonnistui.', err.message, true); });

// Päällyskerros: korkeus on aina 720 yksikköä, leveys venyy näytön muodon mukaan (16:9 -> 1280).
const view = { w: 1280, h: 720, scale: 1 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.laatu.maxDpr);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  view.scale = canvas.height / view.h;
  view.w = canvas.width / view.scale;
  world.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();
const toView = (v) => world.project(v, view.w, view.h);

// --- Tila ---
let mode = 'start';           // 'start' | 'loading' | 'calibrate' | 'lab'
let facing = CONFIG.kamera.oletus;
let engine = null, sim = null, pose = null;
let debug = params.has('debug'), paused = false, doneAt = 0;
const tracker = new PoseTracker(CONFIG);
const calib = new Calibrator(CONFIG);
const motion = new MotionDetector(CONFIG);
const stats = { fps: 60, poseFps: 0, inferMs: 0, delegate: '–', model: '–' };
const flash = { jump: 0, squat: 0, step: 0 };
const trails = { left: [], right: [] };
let particles = [];
let lastFrame = performance.now(), lastDetect = 0, lastVideoTime = -1, detectErrors = 0, slowPoseS = 0;
let map = null; // ruudun pisteet -> videon pikselit (simulaattorin hiirtä varten)

// --- Käyttöliittymän apurit ---
function show(id, on) { $(id).hidden = !on; }
function message(text, extra = '', retry = false) {
  $('viestiTeksti').textContent = text; $('viestiLisa').textContent = extra;
  show('btnUudelleen', retry); show('viesti', true);
}
function enter(next) {
  mode = next;
  show('alku', mode === 'start');
  show('viesti', mode === 'loading');
  show('tyokalut', mode === 'calibrate' || mode === 'lab');
  show('simohje', !!sim && (mode === 'calibrate' || mode === 'lab'));
  $('btnKamera').hidden = !!sim; $('btnKiihdytys').hidden = !!sim;
}
function startCalibration() {
  calib.reset(); paused = false; doneAt = 0;
  enter('calibrate');
}
function setEngine(e) {
  engine = e;
  stats.delegate = e.delegate + (e.thread ? ' · säie' : '');
  stats.model = e.tyyppi === 'lite' ? 'Lite' : 'Full';
  $('btnKiihdytys').textContent = e.delegate;
}
// Tunnistus omaan säikeeseen. Jos se ei onnistu tällä laitteella, käytetään vanhaa tapaa (sama säie kuin piirto).
async function makeEngine(delegate, tyyppi) {
  if (CONFIG.malli.erillinenSaie && typeof OffscreenCanvas !== 'undefined') {
    try { return await createPoseWorker(CONFIG, delegate, tyyppi); }
    catch (err) { console.warn('Tunnistussäie ei toiminut, käytetään vanhaa tapaa:', err); }
  }
  return createPoseEngine(CONFIG, delegate, tyyppi);
}

async function startWithCamera() {
  enter('loading');
  message('Käynnistetään kamera');
  try {
    if (matchMedia('(pointer: coarse)').matches) {
      // Puhelimella: koko näyttö ja vaakasuunta, jos selain sallii. Epäonnistuminen ei haittaa.
      try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch (e) { /* ei tuettu */ }
    }
    await startCamera(video, CONFIG, facing);
    keepAwake();
    if (!engine) {
      message('Ladataan asennon tunnistusta', 'Ensimmäisellä kerralla tämä voi kestää puoli minuuttia.');
      setEngine(await makeEngine());
    }
    tracker.reset();
    startCalibration();
  } catch (err) {
    console.error(err);
    message(err.message || 'Käynnistys epäonnistui.', 'Tarkista verkkoyhteys ja kameran lupa.', true);
  }
}

// Vaihtaa tunnistusmallin tai laskentatavan lennosta ja kalibroi uudelleen
async function switchEngine(delegate, tyyppi, text) {
  enter('loading'); message(text);
  try { engine.close(); setEngine(await makeEngine(delegate, tyyppi)); }
  catch (err) { message('Vaihto epäonnistui: ' + err.message, '', true); engine = null; return; }
  startCalibration();
}

function startSimulator() {
  sim = new Simulator();
  stats.delegate = 'simulaattori'; stats.model = '–';
  $('simohje').textContent = SIM_HELP;
  attachSimControls(sim, canvas, (cx, cy) => {
    if (!map) return null;
    const r = canvas.getBoundingClientRect();
    return map((cx - r.left) / r.width * view.w, (cy - r.top) / r.height * view.h);
  });
  tracker.reset();
  startCalibration();
}

$('versio').textContent = 'versio ' + CONFIG.versio;
$('btnAloita').onclick = startWithCamera;
$('btnUudelleen').onclick = startWithCamera;
$('btnSim').onclick = startSimulator;
$('btnKalibroi').onclick = startCalibration;
$('btnDebug').onclick = () => { debug = !debug; $('btnDebug').setAttribute('aria-pressed', String(debug)); };
$('btnDebug').setAttribute('aria-pressed', String(debug));
$('btnKamera').onclick = async () => {
  facing = facing === 'environment' ? 'user' : 'environment';
  await startWithCamera();
};
$('btnKiihdytys').onclick = () => {
  if (!engine) return;
  const next = engine.delegate === 'GPU' ? 'CPU' : 'GPU';
  switchEngine(next, engine.tyyppi, 'Vaihdetaan laskentatapaa: ' + next);
};

// --- Piirtoapurit ---
function text(str, x, y, size, color, align = 'center', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// --- Kalibrointi: ohje ruudun yläreunassa, hahmo matkii jo taustalla ---
const HINTS = {
  none: 'Tule kameran eteen', feet: 'Jalat eivät näy. Astu kauemmas.', near: 'Astu kauemmas', far: 'Tule lähemmäs',
  left: 'Siirry vasemmalle', right: 'Siirry oikealle', still: 'Seiso paikallaan', hold: 'Hyvä! Pysy paikallaan', done: 'Valmista!',
};
function drawCalibration() {
  map = null;
  const st = calib.status;
  const tone = st === 'left' ? C.vasen : st === 'right' ? C.oikea : (st === 'hold' || st === 'done') ? C.minttu : C.kerma;
  ctx.fillStyle = C.paneeli; rrect(view.w / 2 - 330, 28, 660, 112, 56); ctx.fill();
  const arrow = st === 'left' ? '←  ' : '', arrowR = st === 'right' ? '  →' : '';
  text(arrow + HINTS[st] + arrowR, view.w / 2, 70, 40, tone, 'center', 700);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)'; rrect(view.w / 2 - 250, 104, 500, 16, 8); ctx.fill();
  if (calib.progress > 0) { ctx.fillStyle = C.minttu; rrect(view.w / 2 - 250, 104, Math.max(16, 500 * calib.progress), 16, 8); ctx.fill(); }
}

// --- Testikenttä: mittarit ja tehosteet 3D-näkymän päällä ---
function drawLab(dt) {
  const s = motion.state, cal = motion.cal;

  // Simulaattorin hiiri: ruudun piste -> videon pikseli. Mittakaava hahmon lantion ja pään väliltä.
  if (avatar.ready) {
    const a = toView(avatar.point(avatar.hipRest)), b = toView(avatar.point(CONFIG.hahmo.korkeus));
    const childS = (cal.bodyH - (cal.ankleL + cal.ankleR) / 2) / cal.S + 0.5;
    const px = Math.max(1, (a.y - b.y) / childS), S = motion.S;
    map = (x, y) => ({ x: cal.centerX + (x - a.x) / px * S, y: motion.baseY + (y - a.y) / px * S });
  }

  // Käsien vanat nopeassa liikkeessä
  for (const name of ['left', 'right']) {
    const hd = s.hands[name], tr = trails[name], color = name === 'left' ? C.vasen : C.oikea;
    const hw = avatar.hand(name);
    if (hw && hd.visible && s.present && hd.speed > CONFIG.kadet.viiltoNopeus * 0.6) {
      const q = toView(hw); tr.push({ x: q.x, y: q.y, life: 1, hot: hd.slashing });
    }
    for (const t of tr) t.life -= dt * 4;
    while (tr.length && tr[0].life <= 0) tr.shift();
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      if (Math.hypot(tr[i].x - tr[i - 1].x, tr[i].y - tr[i - 1].y) > 200) continue;
      ctx.strokeStyle = tr[i].hot ? '#fff' : color; ctx.globalAlpha = tr[i].life * 0.8; ctx.lineWidth = 4 + tr[i].life * 18;
      ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Hypyn tähdet
  particles = particles.filter((p) => (p.life -= dt * 1.6) > 0);
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt;
    ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Taukoeleen rengas pään päällä
  if (s.pauseProgress > 0 && avatar.headTop) {
    const n = toView(avatar.headTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(n.x, n.y - 40, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = C.minttu;
    ctx.beginPath(); ctx.arc(n.x, n.y - 40, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.pauseProgress); ctx.stroke();
  }

  // Mittarit oikeassa laidassa
  const px = view.w - 300, pw = 268;
  const lamp = (y, label, value, on, color) => {
    ctx.fillStyle = on ? color : 'rgba(21, 11, 56, 0.55)'; rrect(px, y, pw, 62, 31); ctx.fill();
    text(label, px + 26, y + 32, 28, on ? C.tumma : C.kerma, 'left');
    text(String(value), px + pw - 26, y + 32, 30, on ? C.tumma : C.kerma, 'right', 700);
  };
  for (const k in flash) flash[k] = Math.max(0, flash[k] - dt * 3);
  lamp(84, 'Hyppy', s.counters.jumps, s.jump.active || flash.jump > 0, C.minttu);
  lamp(156, 'Kyykky', s.counters.squats, s.squat.active || flash.squat > 0, C.minttu);
  lamp(228, 'Juoksu', s.counters.steps, s.run.active, C.minttu);
  ctx.fillStyle = 'rgba(21, 11, 56, 0.55)'; rrect(px, 298, pw, 12, 6); ctx.fill();
  if (s.run.speed > 0) { ctx.fillStyle = C.keltainen; rrect(px, 298, Math.max(12, pw * s.run.speed), 12, 6); ctx.fill(); }
  const meter = (y, label, hd, color) => {
    const full = CONFIG.kadet.viiltoNopeus * 2, f = clamp(hd.speed / full, 0, 1);
    text(label, px + 4, y, 24, hd.visible ? color : 'rgba(255,255,255,0.35)', 'left');
    if (hd.slashing) text('Viuh!', px + pw - 4, y, 26, '#fff', 'right', 700);
    ctx.fillStyle = 'rgba(21, 11, 56, 0.55)'; rrect(px, y + 20, pw, 14, 7); ctx.fill();
    if (f > 0.02) { ctx.fillStyle = hd.slashing ? '#fff' : color; rrect(px, y + 20, Math.max(14, pw * f), 14, 7); ctx.fill(); }
    ctx.fillStyle = C.kerma; ctx.fillRect(px + pw / 2 - 1, y + 16, 3, 22); // viipaloinnin raja
  };
  meter(352, 'Vasen käsi', s.hands.left, C.vasen);
  meter(418, 'Oikea käsi', s.hands.right, C.oikea);

  if (!s.present) banner('Tule takaisin kuvaan');
  else if (paused) banner('Tauko', 'Nosta molemmat kädet ylös, niin jatketaan');
  else text('Hyppää, kyykisty, astu sivulle, juokse paikallaan ja huitaise käsillä', view.w / 2, view.h - 44, 20, 'rgba(255, 244, 214, 0.8)', 'center', 500);
}
function banner(title, sub) {
  ctx.fillStyle = 'rgba(21, 11, 56, 0.78)'; ctx.fillRect(0, 0, view.w, view.h);
  text(title, view.w / 2, view.h / 2 - (sub ? 24 : 0), 76, C.keltainen, 'center', 700);
  if (sub) text(sub, view.w / 2, view.h / 2 + 44, 28, C.kerma, 'center', 500);
}

// Tehomittari vasemmassa yläkulmassa: vihreä = tavoite täyttyy, punainen = ei täyty
function drawPerf() {
  const T = CONFIG.testi, x = 16, y = 16;
  const okDraw = stats.fps >= T.piirtoTavoite, okPose = sim || stats.poseFps >= T.tunnistusTavoite;
  ctx.fillStyle = C.paneeli; rrect(x, y, 284, 78, 22); ctx.fill();
  const dot = (cx, ok) => { ctx.fillStyle = ok ? C.minttu : C.oikea; ctx.beginPath(); ctx.arc(cx, y + 26, 9, 0, Math.PI * 2); ctx.fill(); };
  dot(x + 22, okDraw);
  text(`Piirto ${stats.fps.toFixed(0)}`, x + 38, y + 27, 21, C.kerma, 'left', 600);
  dot(x + 142, okPose);
  text(`Tunnistus ${sim ? '–' : stats.poseFps.toFixed(0)}`, x + 158, y + 27, 21, C.kerma, 'left', 600);
  text(`${stats.model} ${stats.delegate} · ${world.qualityText}`, x + 14, y + 58, 15, 'rgba(255,244,214,0.75)', 'left', 500);
}

function handleEvents() {
  for (const e of motion.takeEvents()) {
    if (e.type === 'pauseGesture') { paused = !paused; continue; }
    if (paused) continue;
    if (e.type === 'jump') {
      flash.jump = 1; avatar.bounce('jump');
      const f = avatar.feet;
      if (f) {
        const h = toView(f);
        for (let i = 0; i < 14; i++) {
          const a = Math.PI + Math.random() * Math.PI;
          particles.push({ x: h.x, y: h.y, vx: Math.cos(a) * (120 + Math.random() * 260), vy: Math.sin(a) * (200 + Math.random() * 300), life: 1, size: 5 + Math.random() * 7, color: [C.keltainen, C.minttu, '#fff'][i % 3] });
        }
      }
    } else if (e.type === 'land') avatar.bounce('land');
    else if (e.type === 'squat') flash.squat = 1;
    else if (e.type === 'step') flash.step = 1;
  }
}

// --- Pääsilmukka ---
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (dt > 0) stats.fps += 0.05 * (1 / dt - stats.fps);
  const active = mode === 'calibrate' || mode === 'lab';

  // 1. Uusi asento kamerasta tai simulaattorista
  if (active) {
    let raw = null, got = false, vw = 0, vh = 0;
    const due = now - lastDetect >= 1000 / CONFIG.malli.maxFps - 2;
    if (sim) {
      sim.step(dt);
      if (due) { const l = sim.landmarks(); raw = l && { landmarks: l, world: null }; vw = sim.vw; vh = sim.vh; got = true; }
    } else if (engine && engine.thread) {
      // Säie: otetaan valmis tulos, ja lähetetään uusi kuva heti kun säie on vapaana
      const r = engine.take();
      if (r && r.error) {
        console.error(r.error);
        if (++detectErrors === 3 && engine.delegate === 'GPU') $('btnKiihdytys').onclick();
      } else if (r) {
        detectErrors = 0; raw = r; got = true; vw = video.videoWidth; vh = video.videoHeight;
        stats.inferMs += 0.1 * (r.ms - stats.inferMs);
      }
      if (!engine.busy && due && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        engine.submit(video, now);
      }
    } else if (engine && due && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      const t0 = performance.now();
      try { raw = engine.detect(video, now); detectErrors = 0; }
      catch (err) {
        console.error(err); raw = null;
        // Jos GPU-laskenta kaatuu toistuvasti tällä laitteella, vaihdetaan itse CPU:hun
        if (++detectErrors === 3 && engine.delegate === 'GPU') $('btnKiihdytys').onclick();
      }
      stats.inferMs += 0.1 * (performance.now() - t0 - stats.inferMs);
      vw = video.videoWidth; vh = video.videoHeight; got = true;
    }
    if (got) {
      if (lastDetect) stats.poseFps += 0.1 * (1000 / (now - lastDetect) - stats.poseFps);
      lastDetect = now;
      pose = tracker.update(raw && raw.landmarks, vw, vh, now, raw && raw.world);
      if (mode === 'calibrate') {
        if (calib.update(pose, now) === 'done' && !doneAt) { doneAt = now; motion.setCalibration(calib.result); }
      } else {
        motion.update(pose, now);
        handleEvents();
      }
    }
    if (mode === 'calibrate' && doneAt && now - doneAt > 700) { doneAt = 0; enter('lab'); }

    // Tarkka full-malli on liian raskas tälle laitteelle: vaihdetaan kevyeen
    slowPoseS = engine && engine.tyyppi === 'full' && mode === 'lab' && stats.poseFps < CONFIG.testi.tunnistusTavoite ? slowPoseS + dt : 0;
    if (slowPoseS > CONFIG.malli.vaihdaLiteen) { slowPoseS = 0; switchEngine(engine.delegate, 'lite', 'Vaihdetaan kevyempään tunnistukseen'); }
  }

  // 2. 3D: hahmo ja maailma
  const lab = mode === 'lab' && motion.cal;
  avatar.update(active ? pose : null, lab ? motion : null, dt);
  world.update(dt, avatar.x, lab && motion.state.present ? motion.state.lane : null, lab ? motion.state.run.speed : 0);
  world.render();

  // 3. Päällyskerros
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
  if (mode === 'calibrate') drawCalibration();
  else if (mode === 'lab') drawLab(dt);
  if (active) {
    drawPerf();
    if (debug) drawDebug(ctx, view, { video: sim ? null : video, pose, motion: mode === 'lab' ? motion : null, cfg: CONFIG, stats });
  }
}

// Testausta ja vianetsintää varten selaimen konsolista
window.pomp = { CONFIG, THREE, motion, calib, avatar, world, get sim() { return sim; }, get mode() { return mode; }, get engine() { return engine; }, chooseModel };

enter('start');
if (params.has('sim')) startSimulator();
requestAnimationFrame(frame);
