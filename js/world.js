import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KICKERS } from './parks.js';

export function makeRng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function snowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  const r = makeRng(5);
  for (let i = 0; i < 256 * 256; i++) {
    let v = 236 + r() * 19;
    if (r() < 0.004) v = 255;
    img.data[i * 4] = v - 3;
    img.data[i * 4 + 1] = v - 1;
    img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function textTexture(text, bg, fg = '#ffffff', sub = '') {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 160);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  for (let x = -160; x < 1024; x += 60) { g.beginPath(); g.moveTo(x, 160); g.lineTo(x + 40, 160); g.lineTo(x + 200, 0); g.lineTo(x + 160, 0); g.fill(); }
  g.fillStyle = fg;
  g.font = 'italic 800 104px "Barlow Condensed", Impact, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, sub ? 70 : 84);
  if (sub) { g.font = '600 30px Inter, sans-serif'; g.fillText(sub, 512, 136); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class World {
  constructor(scene, park) {
    this.scene = scene;
    this.park = park;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.features = [];
    this.rails = [];
    this.treeGrid = new Map();
    this.cabins = [];
    this.rand = makeRng(park.seed);
    this.snowTex = snowTexture();
    this.startZ = -8;
    this._defineFeatures();
    this._terrain();
    this._featureMeshes();
    this._railMeshes();
    this._trees();
    this._scenery();
    this._gondola();
  }

  // ---------------- height functions ----------------
  base(x, z) {
    const p = this.park, g = p.grade, L = p.length;
    let y;
    if (z < 0) {
      y = -g * 1.15 * z;
      if (z < -30) { const d = -30 - z; y += 0.004 * d * d; }
    } else if (z <= L) y = -g * z;
    else { const d = z - L; y = -g * L - g * 25 * (1 - Math.exp(-d / 25)); }
    const wave = smooth(z / 100) * (1 - smooth((z - (L - 80)) / 80));
    y += 2.5 * Math.sin(z * 0.021 + p.seed) * wave;
    y += 0.0015 * x * x;
    const ax = Math.abs(x);
    if (ax > p.halfW) { const d = ax - p.halfW; y += 0.015 * d * d; }
    y += 0.35 * Math.sin(x * 0.13 + z * 0.031) * Math.sin(z * 0.057 + x * 0.02);
    return y;
  }

  extra(x, z) {
    let e = 0;
    for (let i = 0; i < this.features.length; i++) {
      const f = this.features[i];
      const u = z - f.z;
      if (u < 0 || u > f.len) continue;
      const dx = Math.abs(x - f.x);
      if (dx > f.hw || (f.hwAt && dx > f.hwAt(u))) continue;
      const v = f.prof(u);
      if (v > e) e = v;
    }
    return e;
  }

  height(x, z) { return this.base(x, z) + this.extra(x, z); }

  // One-sided differences (the flatter side wins) so a kicker lip or a box edge
  // never tilts the surface normal while the rider is still on the ramp.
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
  _defineFeatures() {
    for (const def of this.park.features) {
      const t = def[0];
      if (t === 'k') {
        const s = KICKERS[def[1]], z = def[2], x = def[3] || 0;
        const { Lt, Ht, G, Ll } = s, Hd = Ht * 0.82;
        const prof = (u) => {
          if (u < 0) return 0;
          if (u <= Lt) { const k = u / Lt; return Ht * k * k; }
          if (u <= Lt + G) return Hd;
          const k = (u - Lt - G) / Ll;
          return k <= 1 ? Hd * (1 - smooth(k)) : 0;
        };
        const samples = [];
        for (let i = 0; i <= 18; i++) samples.push((Lt * i) / 18);
        samples.push(Lt + 0.002);
        for (let i = 1; i <= 4; i++) samples.push(Lt + (G * i) / 4);
        for (let i = 1; i <= 18; i++) samples.push(Lt + G + (Ll * i) / 18);
        const hw0 = s.w / 2;
        // the deck and landing flare out wider than the takeoff, like a real park jump
        const hwAt = (u) => (u <= Lt ? hw0 : hw0 * (1 + 0.75 * smooth((u - Lt) / (G * 0.7 + 2))));
        this.features.push({ type: 'kicker', size: def[1], x, z, hw: hw0 * 1.75, hwAt, len: Lt + G + Ll, prof, samples, lipU: Lt, Ht });
      } else if (t === 'rail' || t === 'box') {
        const z = def[1], x = def[2] || 0, len = def[3] || 14;
        const Lt = 3, Ht = 0.5;
        const prof = (u) => (u >= 0 && u <= Lt ? Ht * (u / Lt) * (u / Lt) : 0);
        const samples = [];
        for (let i = 0; i <= 10; i++) samples.push((Lt * i) / 10);
        samples.push(Lt + 0.002);
        this.features.push({ type: 'onramp', x, z, hw: t === 'box' ? 0.95 : 0.8, len: Lt + 0.002, prof, samples, lipU: Lt, Ht });
        const z0 = z + Lt + 0.35, z1 = z0 + len;
        this.rails.push({
          kind: t, x, z0, z1,
          y0: this.base(x, z0) + 0.62,
          y1: this.base(x, z1) + 0.62,
          hw: t === 'box' ? 0.42 : 0.16,
        });
      } else if (t === 'd') {
        const z = def[1], x = def[2] || 0, D = def[3] || 4;
        const Lr = Math.max(14, D * 4), T = 8;
        const prof = (u) => (u < 0 ? 0 : u <= Lr ? D * smooth(u / Lr) : u <= Lr + T ? D : 0);
        const samples = [];
        for (let i = 0; i <= 18; i++) samples.push((Lr * i) / 18);
        samples.push(Lr + T / 2, Lr + T, Lr + T + 0.002);
        this.features.push({ type: 'drop', x, z, hw: 9, len: Lr + T + 0.002, prof, samples, lipU: Lr + T, Ht: D });
      }
    }
  }

  // ---------------- terrain mesh ----------------
  _terrain() {
    const p = this.park;
    const x0 = -p.halfW - 120, x1 = p.halfW + 120, z0 = -400, z1 = p.length + 260, step = 2.5;
    const nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1;
    const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
    const rock = new THREE.Color('#59616d'), snow = new THREE.Color('#f3f7ff'), shade = new THREE.Color('#dfe8f6'), tmp = new THREE.Color();
    for (let j = 0; j < nz; j++) {
      const z = z0 + j * step;
      for (let i = 0; i < nx; i++) {
        const x = x0 + i * step, k = j * nx + i;
        const y = this.base(x, z);
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        uv[k * 2] = x / 7; uv[k * 2 + 1] = z / 7;
        const gx = (this.base(x + 1, z) - this.base(x - 1, z)) / 2, gz = (this.base(x, z + 1) - this.base(x, z - 1)) / 2;
        const slope = Math.hypot(gx, gz);
        const n = Math.sin(x * 0.21 + z * 0.13) * Math.sin(z * 0.17 - x * 0.07);
        const r = smooth((slope - 1.05 + n * 0.35) / 0.5);
        tmp.copy(snow).lerp(shade, 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.02)).lerp(rock, r * 0.85);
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
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: this.snowTex, roughness: 0.88, metalness: 0 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.root.add(mesh);

    // far valley floor so the view downhill never ends in empty space
    const fy = this.base(0, z1) - 3;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(6000, 48), new THREE.MeshStandardMaterial({ color: '#e9f0fa', roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, fy, z1 + 200);
    this.root.add(floor);
  }

  _featureMeshes() {
    const mat = new THREE.MeshStandardMaterial({ color: '#fbfdff', roughness: 0.72, map: this.snowTex });
    const lipMat = new THREE.MeshStandardMaterial({ color: '#1e9bff', emissive: '#0b4a8a', emissiveIntensity: 0.4, roughness: 0.5 });
    const poleMat = new THREE.MeshStandardMaterial({ color: this.park.accent, roughness: 0.5 });
    for (const f of this.features) {
      const mesh = new THREE.Mesh(this._featureGeometry(f), mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.root.add(mesh);
      if (f.type === 'kicker' || f.type === 'drop') {
        const lz = f.z + f.lipU;
        const ly = this.base(f.x, lz) + f.Ht;
        const lw = f.hwAt ? f.hwAt(f.lipU) : f.hw;
        const lip = new THREE.Mesh(new THREE.BoxGeometry(lw * 2 + 0.05, 0.05, 0.35), lipMat);
        lip.position.set(f.x, ly + 0.02, lz - 0.17);
        this.root.add(lip);
        for (const s of [-1, 1]) {
          const px = f.x + s * (lw + 0.5);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 6), poleMat);
          pole.position.set(px, this.base(px, lz) + f.Ht * 0.6 + 0.9, lz - 1);
          pole.castShadow = true;
          this.root.add(pole);
        }
      }
    }
  }

  _featureGeometry(f) {
    const us = f.samples, nv = 6, row = nv + 1;
    const pos = [], uv = [], idx = [];
    const top = (u, b) => {
      const hw = f.hwAt ? f.hwAt(u) : f.hw;
      const x = f.x - hw + (2 * hw * b) / nv, z = f.z + u;
      return [x, this.base(x, z) + f.prof(u) + 0.015, z];
    };
    // split into patches at vertical steps
    const patches = [];
    let start = 0;
    for (let a = 0; a < us.length - 1; a++) {
      if (us[a + 1] - us[a] < 0.01) { patches.push([start, a]); start = a + 1; }
    }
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
    // vertical faces between patches (lips / cliff edges)
    for (let k = 0; k < patches.length - 1; k++) {
      const a = patches[k][1], a2 = patches[k + 1][0];
      const base = pos.length / 3;
      for (let b = 0; b <= nv; b++) {
        const t = top(us[a], b), l = top(us[a2], b);
        pos.push(...t, ...l); uv.push(t[0] / 7, t[1] / 7, l[0] / 7, l[1] / 7);
      }
      for (let b = 0; b < nv; b++) {
        const t0 = base + b * 2, l0 = t0 + 1, t1 = t0 + 2, l1 = t0 + 3;
        idx.push(t0, l0, t1, t1, l0, l1);
      }
    }
    // side skirts
    for (const side of [-1, 1]) {
      const base = pos.length / 3;
      const b = side < 0 ? 0 : nv;
      for (let a = 0; a < us.length; a++) {
        const t = top(us[a], b);
        pos.push(...t, t[0], this.base(t[0], t[2]) - 0.4, t[2]);
        uv.push(t[2] / 7, t[1] / 7, t[2] / 7, (t[1] - 1) / 7);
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
    const metal = new THREE.MeshStandardMaterial({ color: '#d4dbe4', metalness: 0.85, roughness: 0.28 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2a3038', roughness: 0.6, metalness: 0.3 });
    const boxSide = new THREE.MeshStandardMaterial({ color: this.park.accent, roughness: 0.45 });
    const boxTop = new THREE.MeshStandardMaterial({ color: '#1d232b', roughness: 0.25, metalness: 0.2 });
    for (const r of this.rails) {
      const len = Math.hypot(r.z1 - r.z0, r.y1 - r.y0);
      const g = new THREE.Group();
      g.position.set(r.x, (r.y0 + r.y1) / 2, (r.z0 + r.z1) / 2);
      g.lookAt(r.x, r.y1, r.z1);
      if (r.kind === 'rail') {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 10), metal);
        m.rotation.x = Math.PI / 2; m.position.y = -0.055; m.castShadow = true;
        g.add(m);
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, len), boxSide);
        body.position.y = -0.1; body.castShadow = true; body.receiveShadow = true;
        const topM = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.03, len + 0.02), boxTop);
        topM.position.y = -0.01;
        g.add(body, topM);
      }
      this.root.add(g);
      const n = Math.max(2, Math.round(len / 3.2));
      for (let i = 0; i <= n; i++) {
        const t = i / n, z = r.z0 + (r.z1 - r.z0) * t, yTop = r.y0 + (r.y1 - r.y0) * t - (r.kind === 'rail' ? 0.1 : 0.17);
        const gy = this.base(r.x, z) - 0.2, h = yTop - gy;
        if (h <= 0.05) continue;
        const leg = new THREE.Mesh(new THREE.BoxGeometry(r.kind === 'rail' ? 0.07 : 0.5, h, 0.07), dark);
        leg.position.set(r.x, gy + h / 2, z);
        leg.castShadow = true;
        this.root.add(leg);
      }
    }
  }

  // ---------------- trees ----------------
  _trees() {
    const p = this.park, R = this.rand;
    const spots = [];
    const gx = -(p.halfW + 20);
    const okSpot = (x, z) => {
      if (x > gx - 10 && x < gx + 5) return false; // gondola corridor
      if (z > -45 && z < 12 && Math.abs(x) < 26) return false; // start area
      if (Math.abs(z - p.length) < 6 && Math.abs(x) < 20) return false;
      return true;
    };
    for (let z = -380; z < p.length + 250; z += 2.6) {
      for (const side of [-1, 1]) {
        if (R() < 0.3) continue;
        const d = 3 + Math.pow(R(), 1.25) * 85;
        const x = side * (p.halfW + d) + (R() - 0.5) * 2;
        if (okSpot(x, z)) spots.push([x, z, 0.75 + R() * 1.0]);
      }
    }
    for (const [z0, z1, count] of p.glades || []) {
      let placed = 0, tries = 0;
      while (placed < count && tries++ < count * 20) {
        const x = (R() * 2 - 1) * (p.halfW - 6), z = z0 + R() * (z1 - z0);
        let clear = Math.abs(x) > 6; // keep a clear lane down the middle
        for (const f of this.features) if (z > f.z - 8 && z < f.z + f.len + 8 && Math.abs(x - f.x) < f.hw + 6) clear = false;
        for (const r of this.rails) if (z > r.z0 - 10 && z < r.z1 + 6 && Math.abs(x - r.x) < 5) clear = false;
        if (!clear) continue;
        spots.push([x, z, 0.8 + R() * 0.7]);
        placed++;
      }
    }

    const green = new THREE.Color('#1d3b2c'), snowC = new THREE.Color('#f2f6fb');
    const cones = [];
    for (let k = 0; k < 3; k++) {
      const c = new THREE.ConeGeometry(1.7 - k * 0.45, 2.3, 8, 2);
      c.translate(0, 1.5 + k * 1.15, 0);
      const pos = c.attributes.position, cols = new Float32Array(pos.count * 3), tc = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const ly = pos.getY(i) - (1.5 + k * 1.15);
        const s = ly > 0.15 ? 0.85 : ly > -0.6 ? 0.35 : 0.05;
        tc.copy(green).lerp(snowC, s);
        cols[i * 3] = tc.r; cols[i * 3 + 1] = tc.g; cols[i * 3 + 2] = tc.b;
      }
      c.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      c.deleteAttribute('uv');
      cones.push(c.toNonIndexed());
    }
    const fol = mergeGeometries(cones);
    fol.computeVertexNormals();
    const trunk = new THREE.CylinderGeometry(0.16, 0.24, 1.6, 6);
    trunk.translate(0, 0.8, 0);
    const folMesh = new THREE.InstancedMesh(fol, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), spots.length);
    const trunkMesh = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: '#4a3426', roughness: 0.9 }), spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    spots.forEach(([x, z, sc], i) => {
      const y = this.base(x, z) - 0.15;
      q.setFromAxisAngle(up, R() * Math.PI * 2);
      s.set(sc, sc * (0.9 + R() * 0.35), sc);
      m.compose(v.set(x, y, z), q, s);
      folMesh.setMatrixAt(i, m);
      trunkMesh.setMatrixAt(i, m);
      const key = Math.floor(z / 8);
      if (!this.treeGrid.has(key)) this.treeGrid.set(key, []);
      this.treeGrid.get(key).push({ x, z, y, r: 0.55 * sc + 0.35, h: 5 * s.y });
    });
    folMesh.castShadow = true; folMesh.receiveShadow = true;
    trunkMesh.castShadow = true;
    this.root.add(folMesh, trunkMesh);
  }

  // ---------------- scenery ----------------
  _scenery() {
    const p = this.park, R = this.root;
    const postMat = new THREE.MeshStandardMaterial({ color: '#1b2430', roughness: 0.6 });
    const arch = (z, width, text, sub, color) => {
      const y = Math.max(this.base(-width / 2, z), this.base(width / 2, z));
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.4, 0.45), postMat);
        post.position.set(s * width / 2, y + 2.9, z);
        post.castShadow = true;
        R.add(post);
      }
      const tex = textTexture(text, color, '#fff', sub);
      for (const rot of [0, Math.PI]) {
        // two single-sided planes so the text reads correctly from both directions
        const ban = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.156), new THREE.MeshBasicMaterial({ map: tex }));
        ban.position.set(0, y + 5.4, z + (rot ? -0.03 : 0.03));
        ban.rotation.y = rot;
        R.add(ban);
      }
    };
    arch(0, 11, 'CORK9', p.name.toUpperCase() + ' · DROP IN', '#0f1b2d');
    arch(p.length, 18, 'FINISH', '', p.accent);

    // finish line stripe across the slope
    {
      const pos = [], idx = [];
      const xs = [];
      for (let x = -p.halfW - 6; x <= p.halfW + 6; x += 2) xs.push(x);
      xs.forEach((x, i) => {
        for (const dz of [0, 1.2]) pos.push(x, this.base(x, p.length + dz) + 0.04, p.length + dz);
        if (i < xs.length - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      const stripe = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: p.accent, emissive: p.accent, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
      R.add(stripe);
    }

    // boundary poles
    {
      const n = Math.floor(p.length / 16) * 2 + 2;
      const inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5), new THREE.MeshStandardMaterial({ color: '#ff7a1a' }), n);
      const m = new THREE.Matrix4();
      let i = 0;
      for (let z = 16; z < p.length && i < n - 1; z += 16) for (const s of [-1, 1]) {
        const x = s * (p.halfW - 1);
        m.makeTranslation(x, this.base(x, z) + 0.8, z);
        inst.setMatrixAt(i++, m);
      }
      inst.count = i;
      R.add(inst);
    }

    // start hut
    {
      const wood = new THREE.MeshStandardMaterial({ color: '#7a4b2c', roughness: 0.85 });
      const hut = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 4), wood);
      const x = 13, z = -18, y = this.base(x, z);
      hut.position.set(x, y + 1.4, z); hut.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2, 4), new THREE.MeshStandardMaterial({ color: '#f2f6fb', roughness: 0.9 }));
      roof.position.set(x, y + 3.9, z); roof.rotation.y = Math.PI / 4; roof.castShadow = true;
      R.add(hut, roof);
    }

    // distant mountains
    {
      const geos = [];
      const cy = this.base(0, p.length / 2);
      const c1 = new THREE.Color('#6d7f96'), c2 = new THREE.Color('#f4f7fb');
      const rr = makeRng(p.seed + 99);
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * Math.PI * 2 + rr() * 0.15;
        const r = 1500 + rr() * 600, h = 380 + rr() * 650;
        const g = new THREE.ConeGeometry(h * (1.1 + rr() * 0.5), h, 7, 4);
        const pos = g.attributes.position, cols = new Float32Array(pos.count * 3), tc = new THREE.Color();
        for (let k = 0; k < pos.count; k++) {
          const t = (pos.getY(k) + h / 2) / h;
          tc.copy(c1).lerp(c2, t > 0.55 ? 1 : t > 0.35 ? 0.4 : 0);
          cols[k * 3] = tc.r; cols[k * 3 + 1] = tc.g; cols[k * 3 + 2] = tc.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        g.deleteAttribute('uv');
        g.rotateY(rr() * 3);
        g.translate(Math.sin(a) * r, cy - 120 + h / 2, p.length / 2 + Math.cos(a) * r);
        geos.push(g.toNonIndexed());
      }
      const mtn = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
      R.add(mtn);
    }
  }

  // ---------------- gondola ----------------
  _gondola() {
    const p = this.park, R = this.root;
    const gx = -(p.halfW + 20);
    this.gx = gx;
    const zt = -40, zb = p.length + 170;
    const A = new THREE.Vector3(gx, this.base(gx, zt) + 11, zt);
    const B = new THREE.Vector3(gx, this.base(gx, zb) + 11, zb);
    let minC = 1e9;
    for (let i = 0; i <= 300; i++) {
      const t = i / 300, z = zb + (zt - zb) * t, y = B.y + (A.y - B.y) * t;
      minC = Math.min(minC, y - Math.max(this.base(gx, z), this.base(gx - 5, z)));
    }
    if (minC < 13) { A.y += 13 - minC; B.y += 13 - minC; }
    this.cableA = A; this.cableB = B;

    const lineMat = new THREE.LineBasicMaterial({ color: '#23272e' });
    for (const off of [0, -5]) {
      const g = new THREE.BufferGeometry().setFromPoints([A.clone().setX(gx + off), B.clone().setX(gx + off)]);
      R.add(new THREE.Line(g, lineMat));
    }
    const steel = new THREE.MeshStandardMaterial({ color: '#59626e', metalness: 0.6, roughness: 0.4 });
    for (let z = zt + 90; z < zb - 50; z += 120) {
      const t = (z - zb) / (zt - zb), cy = B.y + (A.y - B.y) * t;
      const gy = this.base(gx - 2.5, z), h = cy - gy + 0.4;
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.8, h, 0.8), steel);
      pole.position.set(gx - 2.5, gy + h / 2, z); pole.castShadow = true;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 0.6), steel);
      bar.position.set(gx - 2.5, cy + 0.4, z);
      R.add(pole, bar);
    }
    const stMat = new THREE.MeshStandardMaterial({ color: '#2c3440', roughness: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#eef3f8', roughness: 0.9 });
    for (const [P, dz] of [[A, -6], [B, 6]]) {
      const gy = this.base(gx - 2.5, P.z + dz);
      const st = new THREE.Mesh(new THREE.BoxGeometry(14, P.y - gy + 2, 16), stMat);
      st.position.set(gx - 2.5, gy + (P.y - gy + 2) / 2 - 1, P.z + dz); st.castShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(15, 0.8, 17), roofMat);
      roof.position.set(gx - 2.5, P.y + 1.4, P.z + dz);
      R.add(st, roof);
    }
    const cabinMat = new THREE.MeshStandardMaterial({ color: p.accent, roughness: 0.4 });
    const glass = new THREE.MeshStandardMaterial({ color: '#16202c', roughness: 0.1, metalness: 0.5 });
    const mk = () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2, 2.4), cabinMat); body.castShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.7, 2.46), glass); win.position.y = 0.35;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 2.2), steel); roof.position.y = 1.1;
      const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5), steel); hang.position.y = 1.9;
      g.add(body, win, roof, hang);
      return g;
    };
    for (let i = 0; i < 18; i++) {
      const c = mk();
      c.userData = { t: i / 18, up: i % 2 === 0 };
      this.cabins.push(c); R.add(c);
    }
    this.introCabin = mk();
    this.introCabin.visible = false;
    R.add(this.introCabin);
    this.update(0);
  }

  cablePoint(t, out, up = true) {
    out.lerpVectors(this.cableB, this.cableA, up ? t : 1 - t);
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
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.map) m.map.dispose(); m.dispose(); }
      }
    });
    this.snowTex.dispose();
  }
}
