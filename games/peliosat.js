// Pelien yhteiset rakennuspalikat (hedelma.js, maalivahti.js): värjätyt geometriat, hiukkaset, viiltojälki, etäisyyslaskut.
// Ei omia säätöarvoja: kutsuja antaa määrät ja värit.

// Lisää geometrialle värit (vertex colors). v = hex-luku tai funktio (x, y, z) => hex.
export function vari(T, g, v) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new T.Color();
  for (let i = 0; i < p.count; i++) {
    col.setHex(typeof v === 'function' ? v(p.getX(i), p.getY(i), p.getZ(i)) : v);
    c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  return g;
}

// Yhdistää värjätyt geometriat yhdeksi (position, normal, color). Alkuperäiset vapautetaan.
export function yhdista(T, lista) {
  let nv = 0, ni = 0;
  for (const g of lista) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const idx = nv > 65000 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const g of lista) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3); col.set(g.attributes.color.array, vo * 3);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo;
    else for (let i = 0; i < n; i++) idx[io++] = vo + i;
    vo += n; g.dispose();
  }
  const r = new T.BufferGeometry();
  r.setAttribute('position', new T.BufferAttribute(pos, 3));
  r.setAttribute('normal', new T.BufferAttribute(nor, 3));
  r.setAttribute('color', new T.BufferAttribute(col, 3));
  r.setIndex(new T.BufferAttribute(idx, 1));
  return r;
}

// Pisteen (px,py,pz) etäisyyden neliö janasta a-b.
export function segDist2(ax, ay, az, bx, by, bz, px, py, pz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 1e-9 ? ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = ax + dx * t - px, ey = ay + dy * t - py, ez = az + dz * t - pz;
  return ex * ex + ey * ey + ez * ez;
}

// Hiukkaset: yksi InstancedMesh (yksi piirtokutsu), esilaskettu pooli, ei varauksia ruutua kohden.
export class Hiukkaset {
  constructor(T, parent, n) {
    this.T = T; this.n = n; this.i = 0; this.elossa = 0;
    this.geo = new T.IcosahedronGeometry(1, 0);
    this.mat = new T.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new T.InstancedMesh(this.geo, this.mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vz = new Float32Array(n);
    this.t = new Float32Array(n); this.kesto = new Float32Array(n); this.koko = new Float32Array(n); this.paino = new Float32Array(n);
    this.m = new T.Matrix4(); this.p = new T.Vector3(); this.q = new T.Quaternion(); this.s = new T.Vector3();
    this.c = new T.Color(); this.nolla = new T.Matrix4().makeScale(0, 0, 0);
    for (let k = 0; k < n; k++) { this.mesh.setColorAt(k, this.c.setHex(0xffffff)); this.mesh.setMatrixAt(k, this.nolla); this.t[k] = 1e9; this.kesto[k] = 1; }
    parent.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, koko, hex, kesto, paino = 9) {
    const k = this.i; this.i = (this.i + 1) % this.n;
    this.px[k] = x; this.py[k] = y; this.pz[k] = z; this.vx[k] = vx; this.vy[k] = vy; this.vz[k] = vz;
    this.koko[k] = koko; this.kesto[k] = kesto; this.t[k] = 0; this.paino[k] = paino;
    this.mesh.setColorAt(k, this.c.setHex(hex)); this.mesh.instanceColor.needsUpdate = true;
    this.elossa++;
  }
  // Pallomainen purske: n hiukkasta, nopeus m/s, ylös-painotus
  purske(x, y, z, hex, n, nopeus, koko, kesto, ylos = 1.2, paino = 9) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, b = Math.random() * 2 - 0.6, s = nopeus * (0.4 + Math.random() * 0.8);
      const r = Math.sqrt(Math.max(0, 1 - b * b));
      this.emit(x, y, z, Math.cos(a) * r * s, (b * ylos + 0.3) * s, Math.sin(a) * r * s * 0.7, koko * (0.5 + Math.random() * 0.7), hex, kesto * (0.6 + Math.random() * 0.6), paino);
    }
  }
  update(dt) {
    if (!this.elossa) return;
    const { m, p, q, s } = this; let ela = 0;
    for (let k = 0; k < this.n; k++) {
      if (this.t[k] >= this.kesto[k]) continue;
      this.t[k] += dt;
      if (this.t[k] >= this.kesto[k]) { this.mesh.setMatrixAt(k, this.nolla); continue; }
      ela++;
      this.vy[k] -= this.paino[k] * dt;
      this.px[k] += this.vx[k] * dt; this.py[k] += this.vy[k] * dt; this.pz[k] += this.vz[k] * dt;
      if (this.py[k] < 0.02) { this.py[k] = 0.02; this.vy[k] *= -0.3; this.vx[k] *= 0.6; this.vz[k] *= 0.6; }
      const f = 1 - this.t[k] / this.kesto[k], sz = this.koko[k] * (f < 0.4 ? f / 0.4 : 1);
      p.set(this.px[k], this.py[k], this.pz[k]); s.set(sz, sz, sz);
      this.mesh.setMatrixAt(k, m.compose(p, q, s));
    }
    this.elossa = ela;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(parent) { parent.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose(); }
}

// Viiltojälki: litteä nauha, joka kapenee ja himmenee (additiivinen). Pisteet ruudun tasossa (XY).
export class Vana {
  constructor(T, parent, n, hex, kesto, leveys) {
    this.T = T; this.n = n; this.kesto = kesto; this.leveys = leveys; this.cnt = 0;
    this.pts = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, a: 0 }));
    this.pos = new Float32Array(n * 6); this.col = new Float32Array(n * 6);
    const idx = [];
    for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.geo = new T.BufferGeometry();
    this.geo.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
    this.geo.setAttribute('color', new T.BufferAttribute(this.col, 3).setUsage(T.DynamicDrawUsage));
    this.geo.setIndex(idx);
    this.mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    this.mesh = new T.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5;
    this.rgb = new T.Color(hex);
    parent.add(this.mesh);
  }
  lisaa(x, y, z) {
    const P = this.pts;
    if (this.cnt > 0 && Math.abs(P[0].x - x) + Math.abs(P[0].y - y) < 0.015) return;
    for (let i = this.n - 1; i > 0; i--) { const a = P[i], b = P[i - 1]; a.x = b.x; a.y = b.y; a.z = b.z; a.a = b.a; }
    P[0].x = x; P[0].y = y; P[0].z = z; P[0].a = 0;
    this.cnt = Math.min(this.cnt + 1, this.n);
  }
  update(dt) {
    const P = this.pts, n = this.n;
    for (let i = 0; i < this.cnt; i++) P[i].a += dt;
    while (this.cnt > 0 && P[this.cnt - 1].a > this.kesto) this.cnt--;
    this.mesh.visible = this.cnt > 1;
    if (this.cnt < 2) return;
    for (let i = 0; i < n; i++) {
      const j = Math.min(i, this.cnt - 1), pt = P[j];
      const a = P[Math.max(j - 1, 0)], b = P[Math.min(j + 1, this.cnt - 1)];
      let dx = a.x - b.x, dy = a.y - b.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const f = i < this.cnt ? Math.max(0, 1 - pt.a / this.kesto) : 0, w = this.leveys * f * (1 - 0.6 * (j / n));
      const o = i * 6;
      this.pos[o] = pt.x - dy * w; this.pos[o + 1] = pt.y + dx * w; this.pos[o + 2] = pt.z;
      this.pos[o + 3] = pt.x + dy * w; this.pos[o + 4] = pt.y - dx * w; this.pos[o + 5] = pt.z;
      const r = this.rgb.r * f, g = this.rgb.g * f, bl = this.rgb.b * f;
      this.col[o] = r; this.col[o + 1] = g; this.col[o + 2] = bl; this.col[o + 3] = r; this.col[o + 4] = g; this.col[o + 5] = bl;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
  dispose(parent) { parent.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}
