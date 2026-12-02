// Pelien maailma: lelumainen satumetsä (nalle-teema). Kolme tyyppiä:
//   'polku'  = loputon metsäpolku Juoksijalle (maisema liikkuu kohti kameraa)
//   'aukio'  = metsäaukio (Hedelmäsamurai, Seinä tulee), näyttää hyvältä edestä ja takaa
//   'kentta' = pieni nurmikenttä maalin edessä (Maalivahti)
//   'rata'   = kuten kenttä (puut sivuilla ja takana), mutta ilman kenttää ja maalia: peli tuo oman radan (Keilailu)
// Kaikki koodilla: yhdistetyt geometriat, InstancedMesh, canvas-tekstuurit. Ei latauksia.
//
// Käyttö: const w = createWorld({ THREE, world, scene, cfg }, { tyyppi: 'polku' });
//   w.update(dt, nopeus)  // nopeus m/s (vain 'polku' liikkuu), kutsu joka ruutu
//   w.dispose()           // poistaa kaiken ja palauttaa taivaan/valot/sumun oletuksiin

import { CONFIG } from '../config.js';

export const ASETUKSET = CONFIG.ymparisto; // säätöarvot: config.js

const TAU = Math.PI * 2;

// Siemenellinen satunnaisluku (mulberry32)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Geometria ----------

// Värjää osan: pystysuunnassa liukuväri c0 (alhaalla) -> c1 (ylhäällä), palauttaa ei-indeksoidun geometrian
export function osa(T, g, c0, c1) {
  const q = g.index ? g.toNonIndexed() : g;
  if (q !== g) g.dispose();
  q.deleteAttribute('uv');
  const p = q.attributes.position, n = p.count;
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const a = new T.Color(c0), b = new T.Color(c1), c = new T.Color();
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    c.copy(a).lerp(b, y1 > y0 ? (p.getY(i) - y0) / (y1 - y0) : 0);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  q.setAttribute('color', new T.BufferAttribute(col, 3));
  return q;
}

export function yhdista(T, lista) {
  let n = 0;
  for (const g of lista) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of lista) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  return out;
}

// Pyöreä möykky: harjanne, jonka pinta vaihtelee hieman (käsintehty ilme). Normaalit säilyvät sileinä.
export function mykky(T, r, sx, sy, sz, x, y, z, epatasaisuus, detail = 1) {
  const g = new T.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
    const h = Math.sin(px * 127.1 + py * 311.7 + pz * 74.7) * 43758.5453;
    const k = 1 + ((h - Math.floor(h)) - 0.5) * epatasaisuus;
    p.setXYZ(i, px * k * sx, py * k * sy, pz * k * sz);
  }
  g.translate(x, y, z);
  return g;
}

function rakennaMuodot(T, v) {
  const m = {};
  // Pyöreä puu: lyhyt vakosamettirunko + neljä pehmeää lehvämöykkyä
  m.pyoreaPuu = yhdista(T, [
    osa(T, new T.CylinderGeometry(0.2, 0.3, 1.7, 7).translate(0, 0.85, 0), v.runko, v.runkoVaalea),
    osa(T, mykky(T, 1.45, 1, 0.9, 1, 0, 2.7, 0, 0.18), v.lehvaAla, v.lehvaYla),
    osa(T, mykky(T, 0.95, 1, 0.9, 1, 1.0, 2.2, 0.3, 0.18), v.lehvaAla, v.lehvaYla),
    osa(T, mykky(T, 1.05, 1, 0.9, 1, -0.9, 2.3, -0.4, 0.18), v.lehvaAla, v.lehvaYla),
    osa(T, mykky(T, 0.95, 1, 0.9, 1, 0.1, 3.7, 0.1, 0.18), v.lehvaAla, v.lehvaYla),
  ]);
  // Kuusi: kolme pyöreää kartiota
  m.kuusi = yhdista(T, [
    osa(T, new T.CylinderGeometry(0.17, 0.25, 1.2, 6).translate(0, 0.6, 0), v.runko, v.runkoVaalea),
    osa(T, new T.ConeGeometry(1.5, 1.8, 10).translate(0, 1.9, 0), v.kuusiAla, v.kuusiYla),
    osa(T, new T.ConeGeometry(1.15, 1.7, 10).translate(0, 2.9, 0), v.kuusiAla, v.kuusiYla),
    osa(T, new T.ConeGeometry(0.8, 1.5, 10).translate(0, 3.9, 0), v.kuusiAla, v.kuusiYla),
  ]);
  m.pensas = yhdista(T, [
    osa(T, mykky(T, 0.65, 1.1, 0.8, 1.0, 0, 0.35, 0, 0.2), v.lehvaAla, v.lehvaYla),
    osa(T, mykky(T, 0.4, 1, 0.9, 1, 0.55, 0.25, 0.25, 0.2, 0), v.lehvaAla, v.lehvaYla),
  ]);
  m.kivi = osa(T, mykky(T, 0.5, 1.2, 0.7, 1, 0, 0.2, 0, 0.5), v.kiviAla, v.kiviYla);
  // Sieni: kerma varsi, punainen hattu, valkoiset täplät
  const sp = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7, r = 0.2 + (i % 2) * 0.03, y = 0.32 + (i % 2) * 0.02;
    sp.push(osa(T, new T.IcosahedronGeometry(0.05, 0).translate(Math.cos(a) * r, y + 0.04, Math.sin(a) * r), v.sieniVarsi, v.sieniVarsi));
  }
  m.sieni = yhdista(T, [
    osa(T, new T.CylinderGeometry(0.07, 0.1, 0.3, 8).translate(0, 0.15, 0), v.sieniVarsi, v.sieniVarsi),
    osa(T, new T.SphereGeometry(0.3, 10, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.85, 1).translate(0, 0.28, 0), v.sieniHattu, v.sieniHattu),
    ...sp,
  ]);
  // Jättinappi: puinen, korotettu reuna ja neljä reikää
  const reiat = [];
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    reiat.push(osa(T, new T.CylinderGeometry(0.07, 0.07, 0.05, 8).translate(dx * 0.13, 0.17, dz * 0.13), v.nappiReika, v.nappiReika));
  }
  m.nappi = yhdista(T, [
    osa(T, new T.CylinderGeometry(0.55, 0.58, 0.14, 18).translate(0, 0.07, 0), v.nappi, v.nappi),
    osa(T, new T.CylinderGeometry(0.4, 0.44, 0.06, 18).translate(0, 0.16, 0), v.nappiYla, v.nappiYla),
    ...reiat,
  ]);
  // Pilvi: viisi möykkyä, litteä pohja
  m.pilvi = yhdista(T, [
    osa(T, mykky(T, 1.0, 1.2, 0.7, 1, -1.8, 0, 0, 0.1), v.pilviAla, v.pilviYla),
    osa(T, mykky(T, 1.3, 1.1, 0.8, 1, -0.5, 0.35, 0, 0.1), v.pilviAla, v.pilviYla),
    osa(T, mykky(T, 1.1, 1.1, 0.8, 1, 0.9, 0.3, 0.1, 0.1), v.pilviAla, v.pilviYla),
    osa(T, mykky(T, 0.8, 1.2, 0.7, 1, 2.0, 0, 0, 0.1), v.pilviAla, v.pilviYla),
  ]);
  m.kukkula = new T.SphereGeometry(1, 14, 6, 0, TAU, 0, Math.PI / 2);
  return m;
}

// ---------- Tekstuurit (canvas) ----------

function kuva(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tekstuuri(T, c, aniso, toisto) {
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = aniso;
  if (toisto) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

// Ruoho: tileable (reunat piirretään kierrettynä), pehmeitä laikkuja, heinänkorsia ja pieniä kukkia
function ruohoKuva(v, siemen) {
  const S = 256, [c, g] = kuva(S, S), r = rng(siemen);
  g.fillStyle = v.ruoho; g.fillRect(0, 0, S, S);
  const laikku = (x, y, rx, ry, vari, a) => {
    g.globalAlpha = a; g.fillStyle = vari;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, 0, 0, TAU); g.fill();
    }
  };
  for (let i = 0; i < 55; i++) laikku(r() * S, r() * S, 14 + r() * 22, 12 + r() * 18, r() < 0.5 ? v.ruohoVaalea : v.ruohoTumma, 0.22);
  for (let i = 0; i < 260; i++) laikku(r() * S, r() * S, 1.2, 3.5, r() < 0.5 ? v.ruohoTumma : v.ruohoVaalea, 0.55);
  for (let i = 0; i < 9; i++) {
    const x = r() * S, y = r() * S;
    laikku(x, y, 3, 3, v.kukkaA, 0.95); laikku(x, y, 1.2, 1.2, v.kukkaB, 1);
  }
  g.globalAlpha = 1;
  return c;
}

// Polku: hiekanvärinen huopa, sininen vasen ja punainen oikea kaista, katkoviivaommel kaistojen väleissä ja reunoilla
function polkuKuva(A, v) {
  const P = A.polku, PX = 50, W = Math.round(P.leveys * PX), H = Math.round(P.laattaPituus * PX);
  const [c, g] = kuva(W, H), r = rng(5);
  g.fillStyle = v.polku; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 220; i++) {
    g.globalAlpha = 0.12; g.fillStyle = r() < 0.5 ? '#fff' : v.polunReuna;
    g.fillRect(r() * W, r() * H, 2 + r() * 3, 1.5);
  }
  g.globalAlpha = 1;
  const reuna = 0.2 * PX;
  g.fillStyle = v.polunReuna; g.fillRect(0, 0, reuna, H); g.fillRect(W - reuna, 0, reuna, H);
  const kl = P.kaistaLeveys * PX, kx = (x) => W / 2 + x * PX;
  g.globalAlpha = P.kaistaTinttiAlpha;
  g.fillStyle = '#2D8CFF'; g.fillRect(kx(-1.5 * P.kaistaLeveys) + 3, 0, kl - 6, H);
  g.fillStyle = '#FF4057'; g.fillRect(kx(0.5 * P.kaistaLeveys) + 3, 0, kl - 6, H);
  g.globalAlpha = 1;
  g.strokeStyle = v.ommel; g.lineWidth = 3; g.lineCap = 'round'; g.setLineDash([14, 10]);
  for (const x of [-1.5 * P.kaistaLeveys, -0.5 * P.kaistaLeveys, 0.5 * P.kaistaLeveys, 1.5 * P.kaistaLeveys]) {
    g.beginPath(); g.moveTo(kx(x), -4); g.lineTo(kx(x), H + 4); g.stroke();
  }
  return c;
}

// Huopamatto: pyöreä, tikattu reuna
function huopaKuva(v) {
  const S = 256, [c, g] = kuva(S, S), r = rng(9), R = S / 2;
  g.beginPath(); g.arc(R, R, R - 1, 0, TAU); g.clip();
  g.fillStyle = v.huopa; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) {
    g.globalAlpha = 0.14; g.fillStyle = r() < 0.5 ? '#fff' : v.huopaOmmel;
    g.fillRect(r() * S, r() * S, 2, 2);
  }
  g.globalAlpha = 1;
  g.strokeStyle = v.huopaOmmel; g.lineWidth = 7; g.beginPath(); g.arc(R, R, R - 3, 0, TAU); g.stroke();
  g.lineWidth = 4; g.lineCap = 'round'; g.setLineDash([16, 12]);
  g.beginPath(); g.arc(R, R, R * 0.86, 0, TAU); g.stroke();
  g.globalAlpha = 0.35; g.setLineDash([]); g.lineWidth = 3;
  g.beginPath(); g.arc(R, R, R * 0.5, 0, TAU); g.stroke();
  return c;
}

// Nurmikenttä: leikkuuraidat ja valkoiset viivat. 56 px / m. Ylhäällä = kaukana (-Z).
function kenttaKuva(K, v) {
  const PX = 56, W = K.kentanLeveys * PX, H = K.kentanPituus * PX;
  const [c, g] = kuva(W, H);
  const zFar = K.kentanTakaraja - K.kentanPituus, raita = 1.5 * PX;
  for (let y = 0, i = 0; y < H; y += raita, i++) { g.fillStyle = v.kentta[i % 2]; g.fillRect(0, y, W, raita); }
  g.strokeStyle = v.kentanViiva; g.lineWidth = 6; g.lineJoin = 'round';
  const row = (z) => (z - zFar) * PX, col = (x) => W / 2 + x * PX;
  const gl = row(K.maaliZ);
  g.strokeRect(3, 3, W - 6, gl - 3);                              // reunat + maaliviiva
  g.beginPath(); g.moveTo(0, gl); g.lineTo(W, gl); g.stroke();
  g.strokeRect(col(-3.5), gl - 3.6 * PX, 7 * PX, 3.6 * PX);       // rangaistusalue
  g.strokeRect(col(-1.9), gl - 1.4 * PX, 3.8 * PX, 1.4 * PX);     // maalialue
  g.beginPath(); g.arc(col(0), gl - 2.4 * PX, 6, 0, TAU); g.fillStyle = v.kentanViiva; g.fill();
  return c;
}

function verkkoKuva() {
  const [c, g] = kuva(32, 32);
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(0, 0, 32, 32);
  return c;
}

// ---------- Maailma ----------

export function createWorld(ctx, opts = {}) {
  const { THREE: T, world, scene } = ctx;
  const A = ASETUKSET, V = A.varit;
  const tyyppi = opts.tyyppi || 'aukio';
  const TP = A.tyypit[tyyppi];
  if (!TP) throw new Error('Tuntematon maailman tyyppi: ' + tyyppi);
  const rnd = rng(A.siemen + tyyppi.length * 101);
  const aniso = Math.min(4, world.renderer.capabilities.getMaxAnisotropy());
  const group = new T.Group();
  group.name = 'ymparisto-' + tyyppi;
  scene.add(group);

  const vapautettavat = [];
  const seuraa = (o) => (vapautettavat.push(o), o);
  const polkuNakyi = world.path ? world.path.visible : false;
  if (world.path) world.path.visible = false;
  world.setSky(TP.taivasYla, TP.horisontti);
  world.setFog(TP.sumuAlku, TP.sumuLoppu);
  world.setLighting(TP.valot);

  // Taivaskupu: pystygradientti horisontista ylös. Oma kupu toimii mistä kamerasta tahansa (myös peilattu etunäkymä).
  {
    const R = A.taivasSade, g = new T.SphereGeometry(R, 16, 10);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const hor = new T.Color(TP.horisontti), yla = new T.Color(TP.taivasYla), c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const t = Math.pow(Math.min(1, Math.max(0, p.getY(i) / R / 0.5)), 0.8);
      c.copy(hor).lerp(yla, t);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false });
    const sky = new T.Mesh(g, mat);
    sky.renderOrder = -10; sky.frustumCulled = false;
    group.add(sky);
    seuraa(g); seuraa(mat);
  }

  // Maa
  const ruohoTex = seuraa(tekstuuri(T, ruohoKuva(V, 3), aniso, true));
  const maaMat = seuraa(new T.MeshLambertMaterial({ map: ruohoTex }));
  const maaGeo = seuraa(new T.PlaneGeometry(220, 220));
  const maa = new T.Mesh(maaGeo, maaMat);
  maa.rotation.x = -Math.PI / 2; maa.receiveShadow = true;
  ruohoTex.repeat.set(220 / A.ruohoLaatta, 220 / A.ruohoLaatta);
  group.add(maa);

  const skrollit = []; // tekstuurit, jotka liikkuvat: { tex, laatta }
  const PP = A.polku, polunPituus = PP.edessa + PP.takana;
  if (tyyppi === 'polku') {
    skrollit.push({ tex: ruohoTex, laatta: A.ruohoLaatta });
    const tex = seuraa(tekstuuri(T, polkuKuva(A, V), aniso, true));
    tex.repeat.set(1, polunPituus / PP.laattaPituus);
    const mat = seuraa(new T.MeshLambertMaterial({ map: tex }));
    const geo = seuraa(new T.PlaneGeometry(PP.leveys, polunPituus));
    const polku = new T.Mesh(geo, mat);
    polku.rotation.x = -Math.PI / 2;
    polku.position.set(0, 0.012, (PP.takana - PP.edessa) / 2);
    polku.receiveShadow = true;
    group.add(polku);
    skrollit.push({ tex, laatta: PP.laattaPituus });
  } else if (tyyppi === 'aukio') {
    const tex = seuraa(tekstuuri(T, huopaKuva(V), aniso, false));
    const mat = seuraa(new T.MeshLambertMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const geo = seuraa(new T.CircleGeometry(TP.huopaSade, 48));
    const matto = new T.Mesh(geo, mat);
    matto.rotation.x = -Math.PI / 2; matto.position.y = 0.012; matto.receiveShadow = true;
    group.add(matto);
  } else if (tyyppi === 'kentta') {
    const tex = seuraa(tekstuuri(T, kenttaKuva(TP, V), aniso, false));
    const mat = seuraa(new T.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const geo = seuraa(new T.PlaneGeometry(TP.kentanLeveys || TP.kentanLeveys, TP.kentanPituus));
    const kentta = new T.Mesh(geo, mat);
    kentta.rotation.x = -Math.PI / 2;
    kentta.position.set(0, 0.012, TP.kentanTakaraja - TP.kentanPituus / 2);
    kentta.receiveShadow = true;
    group.add(kentta);
    rakennaMaali();
  }

  // Maali (Maalivahti): valkoiset tolpat ja pehmeä verkko nallen takana
  function rakennaMaali() {
    const w = TP.maaliLeveys / 2, h = TP.maaliKorkeus, z0 = TP.maaliZ, s = TP.maaliSyvyys, hb = TP.maaliTakaKorkeus;
    const tolppa = (r, len) => osa(T, new T.CylinderGeometry(r, r, len, 8), V.maali, V.maali);
    const osat = [];
    for (const sx of [-1, 1]) {
      osat.push(tolppa(0.05, h).translate(sx * w, h / 2, z0));                         // etutolppa
      osat.push(tolppa(0.03, hb).translate(sx * w, hb / 2, z0 + s));                   // takatolppa
      const L = Math.hypot(s, h - hb);
      osat.push(tolppa(0.03, L).rotateX(Math.atan2(s, hb - h)).translate(sx * w, (h + hb) / 2, z0 + s / 2)); // sivuyläpuu
      osat.push(tolppa(0.025, s).rotateX(Math.PI / 2).translate(sx * w, 0.03, z0 + s / 2));                  // sivualapuu
    }
    osat.push(tolppa(0.05, 2 * w + 0.1).rotateZ(Math.PI / 2).translate(0, h, z0));    // rima
    osat.push(tolppa(0.03, 2 * w).rotateZ(Math.PI / 2).translate(0, hb, z0 + s));      // takayläpuu
    osat.push(tolppa(0.025, 2 * w).rotateZ(Math.PI / 2).translate(0, 0.03, z0 + s));    // takaalapuu
    const frameGeo = seuraa(yhdista(T, osat));
    const frameMat = seuraa(new T.MeshLambertMaterial({ vertexColors: true }));
    group.add(new T.Mesh(frameGeo, frameMat));

    // Verkko: neljä tasoa, uv maailmakoordinaateista -> tasainen silmäkoko
    const pos = [], uv = [], k = TP.verkkoRuutu;
    const quad = (a, b, c, d, f) => {
      for (const i of [a, b, c, a, c, d]) { pos.push(...i); uv.push(...f(i)); }
    };
    quad([-w, 0, z0 + s], [w, 0, z0 + s], [w, hb, z0 + s], [-w, hb, z0 + s], (p) => [p[0] / k, p[1] / k]);
    quad([-w, h, z0], [w, h, z0], [w, hb, z0 + s], [-w, hb, z0 + s], (p) => [p[0] / k, p[2] / k]);
    quad([-w, 0, z0], [-w, 0, z0 + s], [-w, hb, z0 + s], [-w, h, z0], (p) => [p[2] / k, p[1] / k]);
    quad([w, 0, z0], [w, 0, z0 + s], [w, hb, z0 + s], [w, h, z0], (p) => [p[2] / k, p[1] / k]);
    const ng = seuraa(new T.BufferGeometry());
    ng.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    ng.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const nt = seuraa(tekstuuri(T, verkkoKuva(), aniso, true));
    const nm = seuraa(new T.MeshBasicMaterial({ map: nt, transparent: true, opacity: TP.verkkoPeitto ?? 0.6, depthWrite: false, side: T.DoubleSide, color: '#F4F8FF' }));
    group.add(new T.Mesh(ng, nm));
  }

  // ---------- Esineet (InstancedMesh) ----------
  const muodot = rakennaMuodot(T, V);
  for (const k in muodot) seuraa(muodot[k]);
  const lambert = seuraa(new T.MeshLambertMaterial({ vertexColors: true }));
  const kukkulaMat = seuraa(new T.MeshLambertMaterial());
  const pilviMat = seuraa(new T.MeshBasicMaterial({ vertexColors: true, fog: false }));

  const Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), M = new T.Matrix4(), C = new T.Color();
  function ryhma(muoto, mat, n) {
    const m = new T.InstancedMesh(muoto, mat, Math.max(n, 1));
    m.count = n; m.frustumCulled = false;
    group.add(m);
    return m;
  }
  function aseta(m, i, x, y, z, ry, sx, sy, sz, tx = 0, tz = 0) {
    E.set(tx, ry, tz); Q.setFromEuler(E);
    m.setMatrixAt(i, M.compose(P.set(x, y, z), Q, S.set(sx, sy, sz)));
  }
  function savy(m, i) {
    const b = 1 - A.varianssi * rnd();
    m.setColorAt(i, C.setRGB(b, b * (0.93 + 0.07 * rnd()), b * (0.9 + 0.1 * rnd())));
  }
  const arvo = (r) => r[0] + (r[1] - r[0]) * rnd();

  const N = TP.maarat;
  const puut = ryhma(muodot.pyoreaPuu, lambert, N.pyoreaPuu);
  const kuuset = ryhma(muodot.kuusi, lambert, N.kuusi);
  const pensaat = ryhma(muodot.pensas, lambert, N.pensas);
  const kivet = ryhma(muodot.kivi, lambert, N.kivi);
  const sienet = ryhma(muodot.sieni, lambert, N.sieni);
  const napit = ryhma(muodot.nappi, lambert, N.nappi);
  const kukkulat = ryhma(muodot.kukkula, kukkulaMat, N.kukkula);
  const pilvet = ryhma(muodot.pilvi, pilviMat, N.pilvi);
  const kaikki = [puut, kuuset, pensaat, kivet, sienet, napit];
  for (const m of kaikki) for (let i = 0; i < m.count; i++) savy(m, i);

  // Kukkulat: kaukainen vihreä aallokko
  {
    const kulma = T.MathUtils.degToRad(TP.kukkulaKulma);
    for (let i = 0; i < kukkulat.count; i++) {
      const a = (-1 + 2 * (i + rnd() * 0.8) / kukkulat.count) * kulma, r = arvo(A.kukkulaSade), s = arvo(A.kukkulaKoko);
      aseta(kukkulat, i, Math.sin(a) * r, -1.5, -Math.cos(a) * r, rnd() * TAU, s, arvo(A.kukkulaKorkeus), s * (0.8 + 0.4 * rnd()));
      kukkulat.setColorAt(i, C.set(V.kukkulat[i % V.kukkulat.length]));
    }
  }
  // Pilvet: ajelehtivat, x-suunnassa
  const pilviX = new Float32Array(pilvet.count), pilviY = new Float32Array(pilvet.count),
    pilviZ = new Float32Array(pilvet.count), pilviS = new Float32Array(pilvet.count);
  for (let i = 0; i < pilvet.count; i++) {
    const kaikkiSuunnat = TP.kukkulaKulma > 150;
    pilviX[i] = -100 + 200 * (i + rnd() * 0.7) / pilvet.count;
    pilviZ[i] = -arvo(A.pilviEtaisyys) * (kaikkiSuunnat && rnd() < 0.4 ? -1 : 1);
    pilviY[i] = arvo(A.pilviKorkeus);
    pilviS[i] = arvo(A.pilviKoko);
  }
  function paivitaPilvet(dt) {
    for (let i = 0; i < pilvet.count; i++) {
      pilviX[i] += A.pilviNopeus * dt;
      if (pilviX[i] > 100) pilviX[i] -= 200;
      aseta(pilvet, i, pilviX[i], pilviY[i], pilviZ[i], 0, pilviS[i], pilviS[i], pilviS[i]);
    }
    pilvet.instanceMatrix.needsUpdate = true;
  }
  paivitaPilvet(0);

  // Esineiden sijoittelu tyypeittäin
  const puoli = (i) => (i % 2 ? 1 : -1);
  const pool = []; // vain 'polku': liikkuvat ryhmät
  if (tyyppi === 'polku') {
    const zEtu = -PP.edessa, zTaka = PP.takana, jakso = polunPituus;
    // Esine: x polun keskeltä sivulle (painotettu lähelle), z liikkuu +Z-suuntaan ja kierrätetään
    const tee = (m, xr, koko, y, kallistus = 0) => {
      const n = m.count, x = new Float32Array(n), z = new Float32Array(n), ry = new Float32Array(n), s = new Float32Array(n), tx = new Float32Array(n), tz = new Float32Array(n);
      const arvoo = (i) => {
        const t = rnd();
        x[i] = puoli(i) * (xr[0] + (xr[1] - xr[0]) * t * t);
        ry[i] = rnd() * TAU; s[i] = arvo(koko);
        tx[i] = (rnd() - 0.5) * kallistus; tz[i] = (rnd() - 0.5) * kallistus;
      };
      for (let i = 0; i < n; i++) { arvoo(i); z[i] = zEtu + jakso * (i + rnd() * 0.8) / n; }
      pool.push({ m, n, x, z, ry, s, tx, tz, y, arvoo });
    };
    tee(puut, TP.puuX, A.puuKoko, 0);
    tee(kuuset, TP.puuX, A.puuKoko, 0);
    tee(pensaat, TP.pensasX, A.pensasKoko, 0);
    tee(kivet, TP.kiviX, A.kiviKoko, 0);
    tee(sienet, TP.sieniX, A.sieniKoko, 0);
    tee(napit, TP.nappiX, A.nappiKoko, -0.03, 0.25);
    pool.zTaka = zTaka; pool.jakso = jakso;
    siirraPolku(0);
  } else {
    const rengas = (r) => { const a = rnd() * TAU, d = r[0] + (r[1] - r[0]) * Math.sqrt(rnd()); return [Math.sin(a) * d, -Math.cos(a) * d]; };
    const sijoita = (m, paikka, koko, y = 0, kallistus = 0) => {
      for (let i = 0; i < m.count; i++) {
        const [x, z] = paikka(i, m.count), s = arvo(koko);
        aseta(m, i, x, y, z, rnd() * TAU, s, s, s, (rnd() - 0.5) * kallistus, (rnd() - 0.5) * kallistus);
      }
      m.instanceMatrix.needsUpdate = true;
    };
    if (tyyppi === 'aukio') {
      sijoita(puut, () => rengas(TP.puuR), A.puuKoko);
      sijoita(kuuset, () => rengas(TP.puuR), A.puuKoko);
      sijoita(pensaat, () => rengas(TP.pensasR), A.pensasKoko);
      sijoita(kivet, () => rengas(TP.kiviR), A.kiviKoko);
      sijoita(sienet, () => rengas(TP.sieniR), A.sieniKoko);
      sijoita(napit, () => rengas(TP.nappiR), A.nappiKoko, -0.03, 0.25);
    } else {
      // Kenttä: puut sivuilla ja takana, pensasaita sivurajoilla
      const sivu = (xr, z0, z1) => (i) => [puoli(i) * (xr[0] + (xr[1] - xr[0]) * rnd()), z0 + (z1 - z0) * rnd()];
      sijoita(puut, (i, n) => i < n * 0.35 ? [(rnd() * 2 - 1) * 24, -22 - rnd() * 14] : sivu(TP.puuX, -34, 8)(i), A.puuKoko);
      sijoita(kuuset, (i, n) => i < n * 0.35 ? [(rnd() * 2 - 1) * 24, -22 - rnd() * 14] : sivu(TP.puuX, -34, 8)(i), A.puuKoko);
      const aita = Math.round(N.pensas * 0.75);
      sijoita(pensaat, (i) => i < aita
        ? [puoli(i) * arvo(TP.pensasX), -14.2 + (i >> 1) * (16.4 / (aita / 2)) + rnd() * 0.4]
        : sivu(TP.kiviX, -20, 6)(i), A.pensasKoko);
      sijoita(kivet, sivu(TP.kiviX, -20, 4), A.kiviKoko);
      sijoita(sienet, sivu(TP.sieniX, -14, 2), A.sieniKoko);
      sijoita(napit, sivu(TP.nappiX, -12, 0), A.nappiKoko, -0.03, 0.25);
    }
  }

  function siirraPolku(d) {
    for (const p of pool) {
      for (let i = 0; i < p.n; i++) {
        p.z[i] += d;
        if (p.z[i] > pool.zTaka) { p.z[i] -= pool.jakso; p.arvoo(i); }
        aseta(p.m, i, p.x[i], p.y, p.z[i], p.ry[i], p.s[i], p.s[i], p.s[i], p.tx[i], p.tz[i]);
      }
      p.m.instanceMatrix.needsUpdate = true;
    }
  }
  for (const m of [...kaikki, kukkulat]) if (m.instanceColor) m.instanceColor.needsUpdate = true;

  return {
    group,
    // nopeus: m/s, jolla maisema liikkuu kohti kameraa ('polku'); muissa tyypeissä vain pilvet liikkuvat
    update(dt, nopeus = 0) {
      if (!(dt > 0)) return;
      dt = Math.min(dt, 0.1);
      paivitaPilvet(dt);
      if (tyyppi === 'polku' && nopeus > 0) {
        const d = nopeus * dt;
        for (const s of skrollit) { s.tex.offset.y = (s.tex.offset.y + d / s.laatta) % 1; }
        siirraPolku(d);
      }
    },
    dispose() {
      scene.remove(group);
      for (const m of [...kaikki, kukkulat, pilvet]) m.dispose();
      for (const o of vapautettavat) if (o.dispose) o.dispose();
      if (world.path) world.path.visible = polkuNakyi;
      world.resetSky();
      world.resetLighting();
    },
  };
}
