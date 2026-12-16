import * as THREE from 'three';
import { KICKERS } from './parks.js';
import { makeRng, makeNoise, buildTrees, buildRocks, netTexture, glowTexture } from './nature.js';

export { makeRng };
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// ---------------------------------------------------------------- textures
function snowTextures() {
  const N = 256, r = makeRng(5), noise = makeNoise(9);
  const hgt = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const corduroy = 0.5 + 0.5 * Math.sin((x / N) * Math.PI * 2 * 14);
    hgt[y * N + x] = noise.fbm(x / 28, y / 28, 4) * 0.7 + corduroy * 0.22 + r() * 0.08;
  }
  const mk = (fill) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const img = g.createImageData(N, N); fill(img.data); g.putImageData(img, 0, 0); return c; };
  const colorC = mk((d) => {
    for (let i = 0; i < N * N; i++) {
      let v = 232 + hgt[i] * 26;
      if (r() < 0.0035) v = 262;
      d[i * 4] = Math.min(255, v - 4); d[i * 4 + 1] = Math.min(255, v - 1); d[i * 4 + 2] = 255; d[i * 4 + 3] = 255;
    }
  });
  const normC = mk((d) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const dx = (hgt[y * N + ((x + 1) % N)] - hgt[y * N + ((x + N - 1) % N)]) * 2.2;
      const dy = (hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x]) * 2.2;
      const l = Math.hypot(dx, dy, 1);
      d[i * 4] = (-dx / l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; d[i * 4 + 3] = 255;
    }
  });
  const map = new THREE.CanvasTexture(colorC), normalMap = new THREE.CanvasTexture(normC);
  for (const t of [map, normalMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap };
}

function textTexture(text, bg, fg = '#ffffff', sub = '', w = 1024, h = 160) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  for (let x = -h; x < w; x += 60) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 40, h); g.lineTo(x + 40 + h, 0); g.lineTo(x + h, 0); g.fill(); }
  g.fillStyle = fg;
  g.font = `italic 800 ${Math.round(h * 0.65)}px "Barlow Condensed", Impact, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, sub ? h * 0.44 : h * 0.53);
  if (sub) { g.font = `600 ${Math.round(h * 0.19)}px Inter, sans-serif`; g.fillText(sub, w / 2, h * 0.85); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- world
export class World {
  constructor(scene, park, opts = {}) {
    this.scene = scene;
    this.park = park;
    this.quality = opts.quality || 'high';
    this.root = new THREE.Group();
    scene.add(this.root);
    this.features = [];
    this.rails = [];
    this.treeGrid = new Map();
    this.cabins = [];
    this.rand = makeRng(park.seed);
    this.noise = makeNoise(park.seed);
    this.snow = snowTextures();
    this.startZ = -8;
    this.drops = [];
    this._buildPath();
    this._defineDrops();
    this._defineFeatures();
    this._gondolaPath();
    this._terrain();
    this._featureMeshes();
    this._railMeshes();
    this._trees();
    this._rocks();
    this._fences();
    this._scenery();
    this._village();
    this._mountains();
    this._gondola();
    if (park.lamps) this._lamps();
  }

  // ---------------- height functions ----------------
  // the run curves gently left and right; x = cx(z) is the middle of the course
  cx(z) {
    const P = this.path;
    if (!P) return 0;
    const t = (z - P.z0) / P.step;
    if (t <= 0) return P.x[0];
    if (t >= P.x.length - 1) return P.x[P.x.length - 1];
    const i = Math.floor(t), k = t - i;
    return P.x[i] + (P.x[i + 1] - P.x[i]) * k;
  }
  // The run bends hard between features but is dead straight through every jump,
  // rail and drop (a 250 m kicker can't sit on a curve). Heading changes only in the gaps.
  _buildPath() {
    const p = this.park, L = p.length, bend = (p.curve || 0) / 100;
    const busy = [];
    for (const def of p.features) {
      if (def[0] === 'k') { const k = KICKERS[def[1]]; busy.push([def[2] - (k.runIn || 60) * 0.85, def[2] + k.Lt + k.G + k.Ll + 15]); }
      else if (def[0] === 'd') { const D = def[3] || 4; busy.push([def[1] - 25, def[1] + Math.max(14, D * 4) + 8 + 50]); }
      else busy.push([def[1] - 15, def[1] + 4.4 + (def[3] || 14) + 10]);
    }
    busy.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const b of busy) { const m = merged[merged.length - 1]; if (m && b[0] <= m[1]) m[1] = Math.max(m[1], b[1]); else merged.push([...b]); }
    const gaps = [];
    let cur = 120;
    for (const m of merged) { if (m[0] - cur > 40) gaps.push([cur, m[0]]); cur = Math.max(cur, m[1]); }
    if (L - 220 - cur > 40) gaps.push([cur, L - 220]);
    // heading plan: in each gap ease from the current heading to a new one
    const rng = makeRng(p.seed * 7 + 3);
    const turns = [];
    let th = 0, side = rng() < 0.5 ? -1 : 1, x = 0;
    const R = 170; // tightest turn radius, metres
    for (let gi = 0; gi < gaps.length; gi++) {
      const [a, b] = gaps[gi], last = gi === gaps.length - 1;
      let target = last ? 0 : side * Math.min(0.62, bend * 0.5 * (0.65 + 0.35 * rng()));
      // steer back toward the middle of the mountain if we've wandered off
      if (!last && Math.abs(x) > 260 * bend + 60) target = -Math.sign(x) * bend * 0.5;
      const maxD = (b - a) / R;
      target = th + Math.max(-maxD, Math.min(maxD, target - th));
      turns.push([a, b, th, target]);
      x += Math.tan((th + target) / 2) * (b - a) + Math.tan(target) * 400;
      th = target; side = -side;
    }
    const step = 2, z0 = -420, z1 = L + 320, n = Math.round((z1 - z0) / step) + 1;
    const X = new Float32Array(n);
    let xi = 0, ti = 0, heading = 0;
    for (let i = 0; i < n; i++) {
      const z = z0 + i * step;
      while (ti < turns.length && z > turns[ti][1]) { heading = turns[ti][3]; ti++; }
      let h = heading;
      if (ti < turns.length && z >= turns[ti][0]) { const [a, b, h0, h1] = turns[ti]; h = h0 + (h1 - h0) * smooth((z - a) / (b - a)); }
      if (i > 0) xi += Math.tan(h) * step;
      X[i] = xi;
    }
    this.path = { z0, step, x: X };
  }

  // direction of the run at z (radians, 0 = straight down the hill)
  dir(z) { return Math.atan((this.cx(z + 3) - this.cx(z - 3)) / 6); }

  // jumps sit on stepped terrain: the hill drops away under each landing
  _defineDrops() {
    const list = [];
    for (const def of this.park.features) {
      if (def[0] === 'k') { const k = KICKERS[def[1]]; const th = this.dir(def[2] + (k.Lt + k.G + k.Ll) / 2); list.push({ z: def[2] + (k.Lt + k.G) * Math.cos(th), len: k.Ll * Math.cos(th), D: k.D }); }
      else if (def[0] === 'd') { const D = def[3] || 4, Lr = Math.max(14, D * 4); list.push({ z: def[1] + Lr + 6, len: 60, D: D * 3 }); }
    }
    list.sort((a, b) => a.z - b.z);
    for (const d of list) {
      const prev = this.drops[this.drops.length - 1];
      if (prev && Math.abs(prev.z - d.z) < 15) { if (d.D > prev.D) { prev.D = d.D; prev.len = d.len; prev.z = d.z; } }
      else this.drops.push({ ...d });
    }
    // steep in-runs: the slope pitches down before every kicker so you can build the speed it needs
    for (const def of this.park.features) {
      if (def[0] !== 'k' || !KICKERS[def[1]].inrun) continue;
      const k = KICKERS[def[1]], len = k.runIn * 0.8;
      this.drops.push({ z: def[2] - 10 - len, len, D: k.inrun });
    }
  }

  base(x, z) {
    const p = this.park, g = p.grade, L = p.length;
    x -= this.cx(z);
    let y;
    if (z < 0) {
      y = -g * 1.15 * z;
      if (z < -30) { const d = -30 - z; y += 0.004 * d * d; }
    } else if (z <= L) y = -g * z;
    else { const d = z - L; y = -g * L - g * 25 * (1 - Math.exp(-d / 25)); }
    const wave = smooth(z / 100) * (1 - smooth((z - (L - 80)) / 80));
    y += (2.5 * Math.sin(z * 0.021 + p.seed) + 6 * Math.sin(z / 330 + p.seed * 3)) * wave;
    for (let i = 0; i < this.drops.length; i++) { const d = this.drops[i]; if (z > d.z) y -= d.D * smooth((z - d.z) / d.len); }
    y += 0.0015 * x * x;
    const ax = Math.abs(x);
    if (ax > p.halfW) {
      // a snowy shoulder, then the mountain flank rising into ridges
      const d = ax - p.halfW, wx = x + this.cx(z);
      const ridge = 1 - Math.abs(this.noise.fbm(wx * 0.006, z * 0.006, 4) * 2 - 1);
      y += 0.09 * d + 0.0032 * d * d + ridge * ridge * Math.min(1, d / 70) ** 2 * 55 + (this.noise.fbm(wx * 0.03, z * 0.03, 3) - 0.4) * Math.min(1, d / 25) * 9;
    }
    y += 0.35 * Math.sin(x * 0.13 + z * 0.031) * Math.sin(z * 0.057 + x * 0.02);
    return y;
  }

  // height a feature adds on top of the slope; sides slope away at 45°
  extra(x, z) {
    let e = 0;
    for (let i = 0; i < this.features.length; i++) {
      const f = this.features[i];
      if (Math.abs(z - f.zc) > f.halfSpan) continue;
      const dx = x - f.ox, dz = z - f.oz;
      const u = dx * f.sn + dz * f.cs;
      if (u < 0 || u > f.len) continue;
      const av = Math.abs(dx * f.cs - dz * f.sn);
      if (av > f.reach) continue;
      let v = f.prof(u);
      if (v <= 0) continue;
      const hw = f.hwAt(u);
      if (av > hw) v -= (av - hw) * f.sideSlope;
      if (v > e) e = v;
    }
    return e;
  }

  height(x, z) { return this.base(x, z) + this.extra(x, z); }

  // One-sided differences (the flatter side wins) so a kicker lip never tilts
  // the surface normal while the rider is still on the ramp.
  normal(x, z, out = new THREE.Vector3()) {
    const e = 0.1, h = this.height(x, z);
    const sl = (h - this.height(x - e, z)) / e, sr = (this.height(x + e, z) - h) / e;
    const sb = (h - this.height(x, z - e)) / e, sf = (this.height(x, z + e) - h) / e;
    const dx = Math.abs(sl) < Math.abs(sr) ? sl : sr;
    const dz = Math.abs(sb) < Math.abs(sf) ? sb : sf;
    return out.set(-dx, 1, -dz).normalize();
  }

  treeHit(x, z, y) {
    const k = Math.floor(z / 8);
    for (let j = k - 1; j <= k + 1; j++) {
      const cell = this.treeGrid.get(j);
      if (!cell) continue;
      for (const t of cell) {
        const dx = x - t.x, dz = z - t.z;
        if (dx * dx + dz * dz < t.r * t.r && y < t.y + t.h) return true;
      }
    }
    return false;
  }

  // ---------------- features ----------------
  // place a feature of length len along the run, offset sideways by off, starting at z
  _place(f, z, off) {
    const th = this.dir(z + f.len / 2);
    f.th = th; f.sn = Math.sin(th); f.cs = Math.cos(th);
    const zm = z + (f.len / 2) * f.cs;
    const xc = this.cx(zm) + off * f.cs, zc = zm - off * f.sn;
    f.ox = xc - (f.len / 2) * f.sn; f.oz = zc - (f.len / 2) * f.cs;
    f.zc = zc; f.halfSpan = f.len / 2 + f.reach + 2;
    f.x = f.ox; f.z = f.oz;
    f.lipX = f.ox + f.lipU * f.sn; f.lipZ = f.oz + f.lipU * f.cs;
    return f;
  }
  // feature-local (u along, v across) to world
  toWorld(f, u, v) { return [f.ox + u * f.sn + v * f.cs, f.oz + u * f.cs - v * f.sn]; }

  _defineFeatures() {
    for (const def of this.park.features) {
      const t = def[0];
      if (t === 'k') {
        const s = KICKERS[def[1]], z = def[2], off = def[3] || 0;
        const { Lt, Ht, G, Ll } = s, Hd = Ht * 0.9;
        const prof = (u) => {
          if (u < 0) return 0;
          if (u <= Lt) { const k = u / Lt; return Ht * k * k; }
          if (u <= Lt + G) return Hd;
          const k = (u - Lt - G) / Ll;
          return k <= 1 ? Hd * (1 - smooth(k)) : 0;
        };
        const samples = [];
        for (let i = 0; i <= 24; i++) samples.push((Lt * i) / 24);
        samples.push(Lt + 0.002);
        for (let i = 1; i <= 6; i++) samples.push(Lt + (G * i) / 6);
        for (let i = 1; i <= 26; i++) samples.push(Lt + G + (Ll * i) / 26);
        const hw0 = s.w / 2;
        const hwAt = (u) => (u <= Lt ? hw0 : hw0 * (1 + 0.75 * smooth((u - Lt) / (G * 0.7 + 2))));
        this.features.push(this._place({ type: 'kicker', size: def[1], hw: hw0 * 1.75, hwAt, reach: hw0 * 1.75 + Ht, sideSlope: 1, len: Lt + G + Ll, prof, samples, lipU: Lt, knuckleU: Lt + G, Ht, Ll }, z, off));
      } else if (t === 'rail' || t === 'box') {
        const z = def[1], off = def[2] || 0, len = def[3] || 14;
        const Lt = 4, Ht = 0.8;
        const prof = (u) => (u >= 0 && u <= Lt ? Ht * (u / Lt) * (u / Lt) : 0);
        const samples = [];
        for (let i = 0; i <= 10; i++) samples.push((Lt * i) / 10);
        samples.push(Lt + 0.002);
        const hw = t === 'box' ? 0.95 : 0.8;
        const ramp = { type: 'onramp', hw, hwAt: () => hw, reach: hw + 1.2, sideSlope: 1.5, len: Lt + 0.4 + len, prof, samples, lipU: Lt, Ht };
        this._place(ramp, z, off);
        this.features.push(ramp);
        const [x0, z0] = this.toWorld(ramp, Lt + 0.4, 0), [x1, z1] = this.toWorld(ramp, Lt + 0.4 + len, 0);
        this.rails.push({ kind: t, x: (x0 + x1) / 2, x0, x1, z0, z1, y0: this.base(x0, z0) + 0.95, y1: this.base(x1, z1) + 0.95, hw: t === 'box' ? 0.42 : 0.16 });
      } else if (t === 'd') {
        const z = def[1], off = def[2] || 0, D = def[3] || 4;
        const Lr = Math.max(14, D * 4), T = 8;
        const prof = (u) => (u < 0 ? 0 : u <= Lr ? D * smooth(u / Lr) : u <= Lr + T ? D : 0);
        const samples = [];
        for (let i = 0; i <= 20; i++) samples.push((Lr * i) / 20);
        samples.push(Lr + T / 2, Lr + T, Lr + T + 0.002);
        this.features.push(this._place({ type: 'drop', hw: 9, hwAt: () => 9, reach: 9 + D, sideSlope: 1, len: Lr + T + 0.002, prof, samples, lipU: Lr + T, Ht: D }, z, off));
      }
    }
  }
  railX(r, z) { return r.x0 + ((r.x1 - r.x0) * (z - r.z0)) / (r.z1 - r.z0); }

  // ---------------- terrain mesh ----------------
  _terrain() {
    const p = this.park;
    const x0 = -p.halfW - 170, x1 = p.halfW + 170, z0 = -400, z1 = p.length + 300, step = this.quality === 'low' ? 4 : this.quality === 'medium' ? 3 : 2.5;
    const nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1;
    const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
    const rock = new THREE.Color(p.rock), rockDark = rock.clone().multiplyScalar(0.6);
    const snow = new THREE.Color('#f5f8ff'), shade = new THREE.Color('#dde7f5'), groomed = new THREE.Color('#fbfcff'), tmp = new THREE.Color();
    for (let j = 0; j < nz; j++) {
      const z = z0 + j * step;
      const cz = this.cx(z);
      for (let i = 0; i < nx; i++) {
        const lx = x0 + i * step, x = lx + cz, k = j * nx + i;
        const y = this.base(x, z);
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        uv[k * 2] = x / 7; uv[k * 2 + 1] = z / 7;
        const gx = (this.base(x + 1, z) - this.base(x - 1, z)) / 2, gz = (this.base(x, z + 1) - this.base(x, z - 1)) / 2;
        const slope = Math.hypot(gx, gz);
        const n = this.noise.fbm(x * 0.05, z * 0.05, 3);
        const r = smooth((slope - 0.95 + (n - 0.5) * 0.7) / 0.45);
        const inPark = Math.abs(lx) < p.halfW - 2 && z > -10 && z < p.length + 40;
        tmp.copy(inPark ? groomed : snow).lerp(shade, (inPark ? 0.15 : 0.45) * (0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.02)));
        if (r > 0) tmp.lerp(n > 0.5 ? rock : rockDark, r * 0.92);
        col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
      }
    }
    const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    let q = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b;
      idx[q++] = b; idx[q++] = c; idx[q++] = d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    this.snowMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: this.snow.map, normalMap: this.snow.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.82, metalness: 0 });
    const mesh = new THREE.Mesh(geo, this.snowMat);
    mesh.receiveShadow = true;
    this.root.add(mesh);

    const fy = this.base(0, z1) - 3;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(7000, 48), new THREE.MeshStandardMaterial({ color: '#e7eef8', roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, fy, z1 + 200);
    this.root.add(floor);
  }

  _featureMeshes() {
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.66, map: this.snow.map, normalMap: this.snow.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) });
    const dye = new THREE.MeshBasicMaterial({ color: '#1f8fff', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const dyeRed = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const poleMat = new THREE.MeshStandardMaterial({ color: this.park.accent, roughness: 0.5 });
    for (const f of this.features) {
      const mesh = new THREE.Mesh(this._featureGeometry(f), mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.root.add(mesh);
      if (f.type === 'kicker' || f.type === 'drop') {
        const lw = f.hwAt(f.lipU);
        this.root.add(this._dyeStrip(f, f.lipU - 0.45, f.lipU - 0.02, -lw, lw, dye));
        if (f.type === 'kicker') {
          this.root.add(this._dyeStrip(f, f.knuckleU - 0.3, f.knuckleU + 0.3, -f.hwAt(f.knuckleU), f.hwAt(f.knuckleU), dye));
          const su = f.knuckleU + f.Ll * 0.4, w = f.hwAt(su);
          for (const s of [-1, 1]) this.root.add(this._dyeStrip(f, su, su + 2.5, s * w - s * 1.5 - 0.4, s * w - s * 1.5 + 0.4, dyeRed));
          const [sx, sz] = this.toWorld(f, 1, -lw - 2.2), sy = this.base(sx, sz);
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), new THREE.MeshBasicMaterial({ map: textTexture(f.size, this.park.accent, '#fff', '', 256, 176), side: THREE.DoubleSide }));
          sign.position.set(sx, sy + 2.2, sz); sign.rotation.y = Math.PI;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), poleMat);
          post.position.set(sx, sy + 1.1, sz);
          this.root.add(sign, post);
        }
        for (const s of [-1, 1]) {
          const [px, lz] = this.toWorld(f, f.lipU - 1.5, s * (lw + 0.6));
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2, 6), poleMat);
          pole.position.set(px, this.base(px, lz) + f.Ht * 0.3 + 1, lz);
          pole.castShadow = true;
          this.root.add(pole);
        }
      }
    }
  }

  // a thin painted strip that hugs a feature's surface
  _dyeStrip(f, u0, u1, v0, v1, mat) {
    const pos = [], idx = [], nu = 3, nv = 8;
    for (let a = 0; a <= nu; a++) {
      const u = u0 + ((u1 - u0) * a) / nu;
      for (let b = 0; b <= nv; b++) {
        const v = v0 + ((v1 - v0) * b) / nv, [x, z] = this.toWorld(f, u, v);
        pos.push(x, this.base(x, z) + f.prof(u) + 0.03, z);
      }
    }
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const i = a * (nv + 1) + b, j = i + nv + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return new THREE.Mesh(g, mat);
  }

  _featureGeometry(f) {
    const us = f.samples, nv = 8, row = nv + 1;
    const pos = [], uv = [], idx = [];
    const top = (u, b) => {
      const hw = f.hwAt(u);
      const [x, z] = this.toWorld(f, u, -hw + (2 * hw * b) / nv);
      return [x, this.base(x, z) + f.prof(u) + 0.015, z];
    };
    const patches = [];
    let start = 0;
    for (let a = 0; a < us.length - 1; a++) if (us[a + 1] - us[a] < 0.01) { patches.push([start, a]); start = a + 1; }
    patches.push([start, us.length - 1]);
    const rowStart = [];
    for (const [s, e] of patches) {
      const base = pos.length / 3;
      for (let a = s; a <= e; a++) {
        rowStart[a] = base + (a - s) * row;
        for (let b = 0; b <= nv; b++) { const p = top(us[a], b); pos.push(...p); uv.push(p[0] / 7, p[2] / 7); }
      }
      for (let a = s; a < e; a++) for (let b = 0; b < nv; b++) {
        const i = rowStart[a] + b, j = rowStart[a + 1] + b;
        idx.push(i, j, i + 1, i + 1, j, j + 1);
      }
    }
    for (let k = 0; k < patches.length - 1; k++) {
      const a = patches[k][1], a2 = patches[k + 1][0];
      const base = pos.length / 3;
      for (let b = 0; b <= nv; b++) { const t = top(us[a], b), l = top(us[a2], b); pos.push(...t, ...l); uv.push(t[0] / 7, t[1] / 7, l[0] / 7, l[1] / 7); }
      for (let b = 0; b < nv; b++) { const t0 = base + b * 2, l0 = t0 + 1, t1 = t0 + 2, l1 = t0 + 3; idx.push(t0, l0, t1, t1, l0, l1); }
    }
    for (const side of [-1, 1]) {
      const base = pos.length / 3;
      const b = side < 0 ? 0 : nv;
      for (let a = 0; a < us.length; a++) {
        const t = top(us[a], b);
        const e = f.prof(us[a]);
        const out = side * (e / f.sideSlope + 0.25);
        const ox = t[0] + out * f.cs, oz = t[2] - out * f.sn;
        pos.push(...t, ox, this.base(ox, oz) - 0.15, oz);
        uv.push(t[2] / 7, t[1] / 7, t[2] / 7, (t[1] - e) / 7);
      }
      for (let a = 0; a < us.length - 1; a++) {
        const t0 = base + a * 2, b0 = t0 + 1, t1 = t0 + 2, b1 = t0 + 3;
        if (side < 0) idx.push(t0, b0, t1, t1, b0, b1);
        else idx.push(t0, t1, b0, t1, b1, b0);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  _railMeshes() {
    const metal = new THREE.MeshStandardMaterial({ color: '#dfe5ec', metalness: 0.9, roughness: 0.22 });
    const paint = new THREE.MeshStandardMaterial({ color: this.park.accent, roughness: 0.45, metalness: 0.2 });
    const dark = new THREE.MeshStandardMaterial({ color: '#262c35', roughness: 0.55, metalness: 0.35 });
    const boxTex = textTexture(this.park.name.toUpperCase(), this.park.accent, '#fff', '', 1024, 96);
    const boxSide = new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.4 });
    const boxTop = new THREE.MeshStandardMaterial({ color: '#171c23', roughness: 0.18, metalness: 0.3 });
    for (const r of this.rails) {
      const len = Math.hypot(r.z1 - r.z0, r.y1 - r.y0, r.x1 - r.x0);
      const g = new THREE.Group();
      g.position.set((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, (r.z0 + r.z1) / 2);
      g.lookAt(r.x1, r.y1, r.z1);
      if (r.kind === 'rail') {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 14), metal);
        m.rotation.x = Math.PI / 2; m.position.y = -0.055; m.castShadow = true;
        g.add(m);
        for (const e of [-1, 1]) {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), paint);
          cap.position.set(0, -0.055, (e * len) / 2);
          g.add(cap);
        }
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, len), [boxSide, boxSide, boxTop, dark, dark, dark]);
        body.position.y = -0.11; body.castShadow = true; body.receiveShadow = true;
        g.add(body);
      }
      this.root.add(g);
      const n = Math.max(2, Math.round(len / 3.4));
      for (let i = 0; i <= n; i++) {
        const t = i / n, z = r.z0 + (r.z1 - r.z0) * t, yTop = r.y0 + (r.y1 - r.y0) * t - (r.kind === 'rail' ? 0.1 : 0.2);
        const rx = this.railX(r, z), gy = this.base(rx, z) - 0.2, h = yTop - gy;
        if (h <= 0.05) continue;
        if (r.kind === 'rail') {
          for (const s of [-1, 1]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, h / Math.cos(0.25), 6), paint);
            leg.position.set(rx + (s * Math.tan(0.25) * h) / 2, gy + h / 2, z);
            leg.rotation.z = s * 0.25;
            leg.castShadow = true;
            this.root.add(leg);
          }
        } else {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, h, 0.08), dark);
          leg.position.set(rx, gy + h / 2, z);
          this.root.add(leg);
        }
      }
    }
  }

  // ---------------- trees ----------------
  _trees() {
    const p = this.park, R = this.rand;
    const spots = [];
    const dens = (p.treeDensity || 1) * (this.quality === 'low' ? 0.5 : 1) * (p.length > 2500 ? 0.75 : 1);
    const okSpot = (x, z) => {
      const gx = this.gondolaX(z);
      if (x > gx - 10 && x < gx + 5) return false;
      const lx = x - this.cx(z);
      if (z > -45 && z < 12 && Math.abs(lx) < 26) return false;
      if (z > p.length - 10 && z < p.length + 230 && Math.abs(lx) < p.halfW - 2) return false;
      if (p.village && z > 0 && z < p.length && Math.abs(lx) < p.halfW + 24) return false;
      return true;
    };
    for (let z = -380; z < p.length + 280; z += 2.4 / dens) {
      for (const side of [-1, 1]) {
        if (R() < 0.3) continue;
        const d = 2 + Math.pow(R(), 1.3) * 95;
        const x = side * (p.halfW + d) + (R() - 0.5) * 2 + this.cx(z);
        if (!okSpot(x, z)) continue;
        if (0.013 * d > 1.1 && R() < 0.6) continue;
        spots.push([x, z, 0.75 + R() * 0.75]);
      }
    }
    for (let z = 20; z < p.length; z += 45 / dens) for (const side of [-1, 1]) {
      if (R() < 0.4) continue;
      const cz = z + R() * 20, cx = side * (p.halfW + 2 + R() * 6) + this.cx(cz);
      for (let k = 0; k < 4; k++) spots.push([cx + (R() - 0.5) * 6, cz + (R() - 0.5) * 8, 0.55 + R() * 0.6, k === 0 ? 'small' : null]);
    }
    for (const [z0, z1, count] of p.glades || []) {
      let placed = 0, tries = 0;
      while (placed < count && tries++ < count * 20) {
        const lx = (R() * 2 - 1) * (p.halfW - 6), z = z0 + R() * (z1 - z0), x = lx + this.cx(z);
        let clear = Math.abs(lx) > 21; // glades flank the run; the middle stays open
        for (const f of this.features) if (z > f.z - 55 && z < f.z + f.len + 10 && Math.abs(x - f.x) < f.reach + 7) clear = false; // keep run-ins clear
        for (const r of this.rails) if (z > r.z0 - 10 && z < r.z1 + 6 && Math.abs(x - this.railX(r, z)) < 5) clear = false;
        if (!clear) continue;
        spots.push([x, z, 0.65 + R() * 0.5]);
        placed++;
      }
    }

    const kinds = buildTrees(p.seed);
    const variants = [...kinds.spruce.map((g) => ['spruce', g]), ...kinds.fir.map((g) => ['fir', g]), ...kinds.small.map((g) => ['small', g]), ...kinds.dead.map((g) => ['dead', g])];
    const buckets = variants.map(() => []);
    for (const s of spots) {
      let k;
      const roll = R();
      if (s[3] === 'small') k = 6 + Math.floor(R() * 3);
      else if (roll < 0.03) k = 9 + Math.floor(R() * 3);
      else if (roll < 0.15) k = 6 + Math.floor(R() * 3);
      else if (roll < 0.55) k = Math.floor(R() * 3);
      else k = 3 + Math.floor(R() * 3);
      buckets[k].push(s);
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler();
    variants.forEach(([kind, geo], vi) => {
      const list = buckets[vi];
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, z, s], i) => {
        const y = this.base(x, z) - 0.2;
        e.set((R() - 0.5) * 0.08, R() * Math.PI * 2, (R() - 0.5) * 0.08);
        q.setFromEuler(e);
        sc.set(s, s * (0.9 + R() * 0.3), s);
        m.compose(v.set(x, y, z), q, sc);
        inst.setMatrixAt(i, m);
        const key = Math.floor(z / 8);
        if (!this.treeGrid.has(key)) this.treeGrid.set(key, []);
        const trunkR = kind === 'small' ? 0.3 : kind === 'dead' ? 0.35 : 0.5;
        this.treeGrid.get(key).push({ x, z, y, r: trunkR * s + 0.35, h: (kind === 'small' ? 3.5 : 8) * sc.y });
      });
      inst.castShadow = true; inst.receiveShadow = true;
      this.root.add(inst);
    });
  }

  _rocks() {
    const p = this.park, R = makeRng(p.seed + 5);
    const geos = buildRocks(p.seed, p.rock);
    const lists = geos.map(() => []);
    const nRocks = Math.round(260 * Math.max(1, p.length / 1400));
    for (let i = 0; i < nRocks; i++) {
      const side = R() < 0.5 ? -1 : 1;
      const d = 6 + Math.pow(R(), 0.8) * 130;
      const z = -300 + R() * (p.length + 500), x = side * (p.halfW + d) + this.cx(z);
      const gx = this.gondolaX(z);
      if (x > gx - 10 && x < gx + 5) continue;
      const big = d > 40 ? 2 + R() * 5 : 0.6 + R() * 1.6;
      lists[i % geos.length].push([x, z, big]);
    }
    for (let z = 40; z < p.length; z += 70) { const zz = z + R() * 30; lists[0].push([(R() < 0.5 ? -1 : 1) * (p.halfW + 1 + R() * 4) + this.cx(zz), zz, 0.7 + R() * 0.8]); }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler();
    geos.forEach((g, gi) => {
      const L = lists[gi];
      const inst = new THREE.InstancedMesh(g, mat, L.length);
      L.forEach(([x, z, sc], i) => {
        e.set(R() * 0.3, R() * 6.28, R() * 0.3); q.setFromEuler(e);
        s.set(sc * (0.8 + R() * 0.4), sc, sc * (0.8 + R() * 0.4));
        m.compose(v.set(x, this.base(x, z) - sc * 0.45, z), q, s);
        inst.setMatrixAt(i, m);
      });
      inst.castShadow = true; inst.receiveShadow = true;
      this.root.add(inst);
    });
  }

  _fences() {
    const p = this.park;
    const mat = new THREE.MeshStandardMaterial({ map: netTexture('#ff7a1a'), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 });
    const n = Math.ceil((p.length + 20) / 5) * 2 + 4;
    const nets = new THREE.InstancedMesh(new THREE.PlaneGeometry(5, 1.3), mat, n);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 5), new THREE.MeshStandardMaterial({ color: '#d4d9e0' }), n);
    const m = new THREE.Matrix4(), a = new THREE.Vector3(), up = new THREE.Vector3(), nn = new THREE.Vector3();
    let i = 0, j = 0;
    for (let z = 8; z < p.length + 10; z += 5) {
      for (const s of [-1, 1]) {
        const x = s * (p.halfW - 0.5) + this.cx(z), xb = s * (p.halfW - 0.5) + this.cx(z + 5);
        const y0 = this.base(x, z), y1 = this.base(xb, z + 5);
        a.set(xb - x, y1 - y0, 5).normalize();
        up.set(0, 1, 0).addScaledVector(a, -a.y).normalize();
        nn.crossVectors(a, up);
        m.makeBasis(a, up, nn);
        m.setPosition((x + xb) / 2, (y0 + y1) / 2 + 0.7, z + 2.5);
        nets.setMatrixAt(i++, m);
        m.makeTranslation(x, y0 + 0.8, z);
        posts.setMatrixAt(j++, m);
      }
    }
    nets.count = i; posts.count = j;
    this.root.add(nets, posts);
  }

  // ---------------- scenery ----------------
  _scenery() {
    const p = this.park, R = this.root;
    const postMat = new THREE.MeshStandardMaterial({ color: '#1b2430', roughness: 0.6 });
    {
      const z = 0, width = 11, y = Math.max(this.base(-width / 2, z), this.base(width / 2, z));
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.4, 0.5), postMat);
        post.position.set((s * width) / 2, y + 2.9, z);
        post.castShadow = true;
        R.add(post);
      }
      const tex = textTexture('CORK9', '#0f1b2d', '#fff', p.name.toUpperCase() + ' · DROP IN');
      for (const rot of [0, Math.PI]) {
        const ban = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.156), new THREE.MeshBasicMaterial({ map: tex }));
        ban.position.set(0, y + 5.4, z + (rot ? -0.03 : 0.03));
        ban.rotation.y = rot;
        R.add(ban);
      }
      const tent = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.2, 4, 1, true), new THREE.MeshStandardMaterial({ color: p.accent, side: THREE.DoubleSide, roughness: 0.6 }));
      tent.position.set(-12, this.base(-12, -14) + 1.6, -14); tent.rotation.y = Math.PI / 4;
      tent.castShadow = true;
      R.add(tent);
    }
    {
      const z = p.length, y = this.base(0, z);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(11, 1.1, 14, 48, Math.PI), new THREE.MeshStandardMaterial({ color: p.accent, roughness: 0.35 }));
      arch.position.set(0, y - 0.4, z);
      arch.castShadow = true;
      R.add(arch);
      const tex = textTexture('FINISH', '#0f1b2d', '#fff', p.name.toUpperCase());
      for (const rot of [0, Math.PI]) {
        const ban = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.03), new THREE.MeshBasicMaterial({ map: tex }));
        ban.position.set(0, y + 8.6, z + (rot ? -0.05 : 0.05));
        ban.rotation.y = rot;
        R.add(ban);
      }
      const pos = [], idx = [], xs = [];
      for (let x = -p.halfW - 6; x <= p.halfW + 6; x += 2) xs.push(x);
      xs.forEach((x, i) => {
        for (const dz of [0, 1.2]) pos.push(x, this.base(x, z + dz) + 0.04, z + dz);
        if (i < xs.length - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      R.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: p.accent, emissive: p.accent, emissiveIntensity: 0.3, side: THREE.DoubleSide })));
      const cols = [p.accent, '#ffffff', '#0f1b2d', '#22d3ee'];
      for (let i = 0; i < 14; i++) {
        const fx = (i < 7 ? -1 : 1) * (13 + (i % 7) * 3.2), fz = z + 3 + (i % 2);
        const fy = this.base(fx, fz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.5, 5), postMat);
        pole.position.set(fx, fy + 2.25, fz);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.6), new THREE.MeshStandardMaterial({ color: cols[i % 4], side: THREE.DoubleSide }));
        flag.position.set(fx + 0.45, fy + 3.1, fz);
        R.add(pole, flag);
      }
    }
  }

  _village() {
    const p = this.park, L = p.length, R = makeRng(p.seed + 17);
    const wood = new THREE.MeshStandardMaterial({ color: '#7a4b2c', roughness: 0.85 });
    const wood2 = new THREE.MeshStandardMaterial({ color: '#5b3a24', roughness: 0.85 });
    const roof = new THREE.MeshStandardMaterial({ color: '#f1f5fa', roughness: 0.9 });
    const trim = new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: 0.7 });
    const win = new THREE.MeshStandardMaterial({ color: '#ffd89a', emissive: '#ffb347', emissiveIntensity: p.aurora ? 2.2 : 0.5 });
    const house = (x, z, w, d, h, rot = (R() - 0.5) * 0.3) => {
      const g = new THREE.Group();
      const y = Math.min(this.base(x - w / 2, z - d / 2), this.base(x + w / 2, z + d / 2), this.base(x, z)) - 0.3;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), R() < 0.5 ? wood : wood2);
      body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true;
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2 - 0.6, 0); shape.lineTo(0, h * 0.75); shape.lineTo(w / 2 + 0.6, 0); shape.lineTo(-w / 2 - 0.6, 0);
      const rg = new THREE.ExtrudeGeometry(shape, { depth: d + 1, bevelEnabled: false });
      rg.translate(0, 0, -(d + 1) / 2);
      const rm = new THREE.Mesh(rg, roof);
      rm.position.y = h; rm.castShadow = true;
      g.add(body, rm);
      for (let i = 0; i < Math.floor(w / 2.2); i++) for (const side of [-1, 1]) {
        const wm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.06), win);
        wm.position.set(-w / 2 + 1.3 + i * 2.2, h * 0.55, side * (d / 2 + 0.02));
        g.add(wm);
      }
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2, 0.8), trim);
      chim.position.set(w * 0.25, h * 1.5, 0);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 0.08), trim);
      door.position.set(0, 1, -d / 2 - 0.02);
      g.add(chim, door);
      g.position.set(x, y, z);
      g.rotation.y = rot;
      this.root.add(g);
      return g;
    };
    house(-28, L + 80, 10, 8, 5);
    house(30, L + 95, 8, 7, 4.5);
    house(-16, L + 150, 14, 10, 6.5);
    house(18, L + 160, 9, 8, 5);
    house(40, L + 140, 7, 6, 4);
    house(-42, L + 120, 7, 7, 4);
    house(2, L + 215, 18, 12, 7.5);
    if (p.village) this._street(house, R);
  }

  // Lindenhof: chalets line both sides of the run, gable ends to the street
  _street(house, R) {
    const p = this.park, L = p.length;
    const paint = ['#9b2f2f', '#2f5d8a', '#c9a227', '#3f6b4a', '#e8e1d3'];
    const shutters = paint.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
    for (const side of [-1, 1]) {
      let z = 30 + R() * 20;
      while (z < L - 40) {
        const w = 7 + R() * 5, d = 8 + R() * 5, h = 4 + R() * 3;
        const th = this.dir(z), off = side * (p.halfW + 5 + d / 2 + R() * 3);
        const x = this.cx(z) + off * Math.cos(th), zz = z - off * Math.sin(th);
        const g = house(x, zz, w, d, h, th + Math.PI / 2 + (side < 0 ? Math.PI : 0));
        // balcony + shutters on the street side
        const sh = shutters[Math.floor(R() * 5)];
        for (const sx of [-1, 1]) {
          const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.08), sh);
          s1.position.set(sx * 1.3, h * 0.55, -d / 2 - 0.06);
          g.add(s1);
        }
        // collision: a row of circles along the house's depth
        for (let k = -1; k <= 1; k++) {
          const cxk = x + k * (w / 3) * Math.sin(th), czk = zz + k * (w / 3) * Math.cos(th);
          const key = Math.floor(czk / 8);
          if (!this.treeGrid.has(key)) this.treeGrid.set(key, []);
          this.treeGrid.get(key).push({ x: cxk, z: czk, y: this.base(cxk, czk) - 1, r: Math.min(w, d) / 2 + 0.4, h: h * 1.8 });
        }
        z += Math.max(w, d) * 1.1 + 4 + R() * 14;
      }
    }
  }

  _lamps() {
    const p = this.park;
    const tex = glowTexture('255,214,160');
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1d222a' });
    const headMat = new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffd58a', emissiveIntensity: 3 });
    const glowMat = new THREE.SpriteMaterial({ map: tex, color: '#ffd9a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let z = 20; z < p.length + 40; z += 38) for (const s of [-1, 1]) {
      const x = s * (p.halfW + 3) + this.cx(z), y = this.base(x, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 8, 6), poleMat);
      pole.position.set(x, y + 4, z);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, 0.5), headMat);
      head.position.set(x - s * 0.4, y + 8, z);
      const glow = new THREE.Sprite(glowMat);
      glow.scale.set(6, 6, 1);
      glow.position.set(x - s * 0.4, y + 7.8, z);
      this.root.add(pole, head, glow);
    }
  }

  _mountains() {
    const p = this.park, noise = makeNoise(p.seed + 101);
    const cz = p.length / 2, cy = this.base(0, cz);
    const R0 = p.length / 2 + 900;
    const rings = [0, 0.08, 0.18, 0.3, 0.45, 0.62, 0.8, 1, 1.25, 1.55, 1.9, 2.3].map((k) => R0 + k * 1400), segs = 160;
    const pos = [], col = [], idx = [], H = [];
    const rock = new THREE.Color(p.rock).lerp(new THREE.Color('#6b7a90'), 0.4), snow = new THREE.Color('#f4f7fb'), far = new THREE.Color(p.light.skyHorizon), c = new THREE.Color();
    rings.forEach((r, ri) => {
      const t = ri / (rings.length - 1);
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const ridge = 1 - Math.abs(noise.fbm(Math.cos(a) * 3 + ri * 0.31, Math.sin(a) * 3 + ri * 0.17, 5) * 2 - 1);
        const h = ri === 0 ? 20 + ridge * 30 : Math.pow(ridge, 1.5) * (120 + 760 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5)) * (0.75 + 0.25 * noise.n2(a * 4, ri));
        H.push(h);
        pos.push(Math.sin(a) * r, cy - 160 + h, cz + Math.cos(a) * r);
      }
    });
    for (let ri = 0; ri < rings.length; ri++) for (let s = 0; s <= segs; s++) {
      const h = H[ri * (segs + 1) + s];
      const hn = ri < rings.length - 1 ? H[(ri + 1) * (segs + 1) + s] : h;
      const steep = Math.abs(hn - h) / 300;
      const snowy = h > 320 - steep * 120 ? 1 : h > 200 ? 0.45 : 0;
      c.copy(rock).lerp(snow, snowy).lerp(far, Math.min(0.55, ri * 0.07));
      col.push(c.r, c.g, c.b);
    }
    for (let ri = 0; ri < rings.length - 1; ri++) for (let s = 0; s < segs; s++) {
      const a = ri * (segs + 1) + s, b = a + 1, cc = a + segs + 1, d = cc + 1;
      idx.push(a, b, cc, b, d, cc);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.root.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: THREE.DoubleSide })));
  }

  // ---------------- gondola ----------------
  // the lift follows the run on the left-hand side, with a tower at every bend
  _gondolaPath() {
    const p = this.park, off = -(p.halfW + 24);
    const zt = -40, zb = p.length + 170, pts = [];
    const n = Math.max(2, Math.round((zb - zt) / 140));
    for (let i = 0; i <= n; i++) {
      const z = zt + ((zb - zt) * i) / n;
      const x = this.cx(z) + off;
      pts.push(new THREE.Vector3(x, this.base(x, z) + 13, z));
    }
    // keep the cable clear of the ground between towers
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1];
      for (let k = 1; k < 10; k++) {
        const t = k / 10, x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t;
        const clr = A.y + (B.y - A.y) * t - Math.max(this.base(x, z), this.base(x - 5, z));
        if (clr < 9) { A.y += 9 - clr; B.y += 9 - clr; }
      }
    }
    this.gPts = pts;
    this.gLen = [0];
    for (let i = 1; i < pts.length; i++) this.gLen.push(this.gLen[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  gondolaX(z) {
    const P = this.gPts;
    for (let i = 0; i < P.length - 1; i++) if (z <= P[i + 1].z) return P[i].x + ((P[i + 1].x - P[i].x) * (z - P[i].z)) / (P[i + 1].z - P[i].z);
    return P[P.length - 1].x;
  }

  _gondola() {
    const p = this.park, R = this.root, P = this.gPts;
    const lineMat = new THREE.LineBasicMaterial({ color: '#23272e' });
    for (const off of [0, -5]) R.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(P.map((v) => v.clone().setX(v.x + off))), lineMat));
    const steel = new THREE.MeshStandardMaterial({ color: '#59626e', metalness: 0.6, roughness: 0.4 });
    for (let i = 1; i < P.length - 1; i++) {
      const T = P[i], gy = this.base(T.x - 2.5, T.z), h = T.y - gy + 0.4;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, h, 8), steel);
      pole.position.set(T.x - 2.5, gy + h / 2, T.z); pole.castShadow = true;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 0.6), steel);
      bar.position.set(T.x - 2.5, T.y + 0.4, T.z);
      R.add(pole, bar);
    }
    const stMat = new THREE.MeshStandardMaterial({ color: '#2c3440', roughness: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#eef3f8', roughness: 0.9 });
    for (const [S, dz] of [[P[0], -6], [P[P.length - 1], 6]]) {
      const gy = this.base(S.x - 2.5, S.z + dz);
      const st = new THREE.Mesh(new THREE.BoxGeometry(14, S.y - gy + 2, 16), stMat);
      st.position.set(S.x - 2.5, gy + (S.y - gy + 2) / 2 - 1, S.z + dz); st.castShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(15, 0.8, 17), roofMat);
      roof.position.set(S.x - 2.5, S.y + 1.4, S.z + dz);
      R.add(st, roof);
    }
    const cabinMat = new THREE.MeshStandardMaterial({ color: p.accent, roughness: 0.35, metalness: 0.2 });
    const glass = new THREE.MeshStandardMaterial({ color: '#16202c', roughness: 0.05, metalness: 0.7 });
    const mk = () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.05, 0.5, 6, 12), cabinMat); body.scale.set(1, 1, 1.15); body.castShadow = true;
      const win = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.7, 16), glass); win.position.y = 0.3; win.scale.z = 1.15;
      const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5), steel); hang.position.y = 1.9;
      g.add(body, win, hang);
      return g;
    };
    const count = Math.round(this.gLen[this.gLen.length - 1] / 90);
    for (let i = 0; i < count; i++) {
      const c = mk();
      c.userData = { t: i / count, up: i % 2 === 0 };
      this.cabins.push(c); R.add(c);
    }
    this.introCabin = mk();
    this.introCabin.visible = false;
    R.add(this.introCabin);
    this.update(0);
  }

  // t = 0 at the bottom station, 1 at the top
  cablePoint(t, out, up = true) {
    const P = this.gPts, Ls = this.gLen, total = Ls[Ls.length - 1];
    const d = (1 - (up ? t : 1 - t)) * total;
    let i = 0;
    while (i < Ls.length - 2 && Ls[i + 1] < d) i++;
    const k = (d - Ls[i]) / (Ls[i + 1] - Ls[i] || 1);
    out.lerpVectors(P[i], P[i + 1], k);
    if (!up) out.x -= 5;
    return out;
  }

  update(dt) {
    for (const c of this.cabins) {
      c.userData.t = (c.userData.t + dt * 0.01) % 1;
      this.cablePoint(c.userData.t, c.position, c.userData.up);
      c.position.y -= 2.7;
    }
  }

  dispose() {
    this.scene.remove(this.root);
    const seen = new Set();
    this.root.traverse((o) => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (seen.has(m)) continue; seen.add(m); if (m.map) m.map.dispose(); m.dispose(); }
    });
    this.snow.map.dispose(); this.snow.normalMap.dispose();
  }
}
