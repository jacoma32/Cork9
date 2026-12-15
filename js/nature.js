import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function makeRng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Simple 2D value noise + fbm
export function makeNoise(seed) {
  const r = makeRng(seed);
  const perm = new Uint16Array(512), vals = new Float32Array(256);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) vals[i] = r();
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const X = xi & 255, Y = yi & 255;
    const a = vals[perm[X + perm[Y]]], b = vals[perm[X + 1 + perm[Y]]];
    const c = vals[perm[X + perm[Y + 1]]], d = vals[perm[X + 1 + perm[Y + 1]]];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, y, oct = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * n2(x * f, y * f); f *= 2.02; a *= 0.5; } return s; };
  return { n2, fbm };
}

function colorize(geo, fn) {
  geo.computeVertexNormals();
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const col = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    fn(c, pos.getX(i), pos.getY(i), pos.getZ(i), nor.getY(i));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}

const SNOW = new THREE.Color('#f3f7fd');
const hashf = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };

function tier(r, h, y, rng, segs) {
  const g = new THREE.ConeGeometry(r, h, segs, 2, true);
  const p = g.attributes.position;
  const rot = rng() * Math.PI;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), yy = p.getY(i), z = p.getZ(i);
    if (yy < -h / 2 + 1e-3) {
      // jagged, drooping branch tips
      const a = Math.atan2(z, x) + rot;
      const k = 0.82 + 0.3 * Math.abs(Math.sin(a * 3.5)) + rng() * 0.12;
      x *= k; z *= k; yy -= (0.05 + rng() * 0.22) * h;
    } else if (yy < h / 2 - 1e-3) {
      x *= 0.8; z *= 0.8; // concave, sagging profile
    }
    p.setXYZ(i, x, yy, z);
  }
  g.translate(0, y, 0);
  return g;
}

function trunkGeo(r0, r1, h, color) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 7);
  g.translate(0, h / 2, 0);
  return colorize(g, (c) => c.set(color));
}

function foliage(geo, green, snowAmt, seed) {
  const dark = green.clone().multiplyScalar(0.55);
  return colorize(geo, (c, x, y, z, ny) => {
    const n = hashf(Math.round(x * 3), Math.round(y * 3), Math.round(z * 3) + seed);
    const sn = ny > 0.42 - snowAmt * 0.2 ? Math.min(1, (ny - 0.3) * 2.2) * (0.55 + 0.45 * n) * snowAmt : 0;
    c.copy(ny < 0.1 ? dark : green).lerp(SNOW, sn);
  });
}

// returns arrays of tree geometries (each a single merged, vertex-coloured mesh)
export function buildTrees(seed) {
  const rng = makeRng(seed);
  const greens = ['#1c3d2d', '#21452f', '#1a3a33', '#264a2c'].map((c) => new THREE.Color(c));
  const spruce = [], fir = [], small = [], dead = [];
  for (let v = 0; v < 3; v++) {
    // tall narrow spruce
    {
      const H = 9 + rng() * 2, R = 2.1 + rng() * 0.4, T = 8, parts = [];
      parts.push(trunkGeo(0.22, 0.12, H * 0.35, '#4a3426'));
      for (let i = 0; i < T; i++) {
        const t = i / (T - 1);
        const r = R * (1 - t * 0.88) + 0.18, h = H * 0.22 * (1 - t * 0.3);
        parts.push(foliage(tier(r, h, H * 0.17 + H * 0.76 * t, rng, 11), greens[(v + i) % 4], 0.9, v * 7 + i));
      }
      spruce.push(mergeGeometries(parts));
    }
    // full fir
    {
      const H = 7 + rng() * 1.5, R = 2.8 + rng() * 0.5, T = 6, parts = [];
      parts.push(trunkGeo(0.26, 0.14, H * 0.3, '#4e3828'));
      for (let i = 0; i < T; i++) {
        const t = i / (T - 1);
        const r = R * (1 - t * 0.82) + 0.25, h = H * 0.3 * (1 - t * 0.25);
        parts.push(foliage(tier(r, h, H * 0.2 + H * 0.68 * t, rng, 12), greens[(v + i + 2) % 4], 1, v * 11 + i));
      }
      fir.push(mergeGeometries(parts));
    }
    // young snowy tree
    {
      const H = 3.2 + rng(), R = 1.3, T = 4, parts = [];
      parts.push(trunkGeo(0.1, 0.06, 0.6, '#4a3426'));
      for (let i = 0; i < T; i++) {
        const t = i / (T - 1);
        parts.push(foliage(tier(R * (1 - t * 0.8) + 0.12, H * 0.38, H * 0.25 + H * 0.62 * t, rng, 9), greens[(v + i + 1) % 4], 1.25, v * 13 + i));
      }
      small.push(mergeGeometries(parts));
    }
    // dead snag
    {
      const H = 7 + rng() * 2, parts = [trunkGeo(0.2, 0.06, H, '#6b625a')];
      for (let i = 0; i < 9; i++) {
        const len = 0.8 + rng() * 1.4 * (1 - i / 10);
        const b = new THREE.CylinderGeometry(0.02, 0.06, len, 5);
        b.translate(0, len / 2, 0);
        b.rotateZ(-(0.9 + rng() * 0.7));
        b.rotateY(rng() * Math.PI * 2);
        b.translate(0, H * (0.35 + 0.6 * (i / 9)), 0);
        parts.push(colorize(b, (c, x, y, z, ny) => c.set(ny > 0.6 ? '#e9eef5' : '#655c54')));
      }
      dead.push(mergeGeometries(parts));
    }
  }
  return { spruce, fir, small, dead };
}

export function buildRocks(seed, tint) {
  const rng = makeRng(seed), noise = makeNoise(seed + 3), out = [];
  const base = new THREE.Color(tint).lerp(new THREE.Color('#c9d2de'), 0.25);
  for (let v = 0; v < 4; v++) {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.attributes.position, tmp = new THREE.Vector3();
    const sx = 0.8 + rng() * 0.6, sy = 0.5 + rng() * 0.35, sz = 0.8 + rng() * 0.6, off = v * 10;
    for (let i = 0; i < p.count; i++) {
      tmp.fromBufferAttribute(p, i);
      const k = 0.72 + 0.55 * noise.fbm(tmp.x * 1.4 + off, tmp.z * 1.4 + tmp.y * 1.1, 3);
      tmp.multiplyScalar(k);
      p.setXYZ(i, tmp.x * sx, tmp.y * sy, tmp.z * sz);
    }
    const dark = base.clone().multiplyScalar(0.7);
    colorize(g, (c, x, y, z, ny) => {
      const n = hashf(Math.round(x * 4), Math.round(y * 4), Math.round(z * 4));
      c.copy(base).lerp(dark, n * 0.6);
      if (ny > 0.35 && y > -0.2) c.lerp(SNOW, Math.min(1, (ny - 0.3) * 2.5));
    });
    out.push(g);
  }
  return out;
}

export function netTexture(color) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 48;
  const g = c.getContext('2d');
  g.strokeStyle = color; g.lineWidth = 2;
  for (let x = 0; x <= 128; x += 8) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, 44); g.stroke(); }
  for (let y = 4; y <= 44; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
  g.fillStyle = color; g.fillRect(0, 0, 128, 5); g.fillRect(0, 43, 128, 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function glowTexture(color = '255,214,150') {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(0.25, `rgba(${color},0.6)`); gr.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
