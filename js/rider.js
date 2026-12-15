import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PALETTE = {
  jacket: ['#ff5a36', '#2f7bff', '#19c39a', '#f4c430', '#a855f7', '#111827', '#f1f5f9', '#ff3d8b', '#7dd3fc', '#84cc16', '#dc2626', '#f59e0b'],
  trim: ['#1f2937', '#f8fafc', '#f97316', '#22d3ee', '#facc15', '#ec4899', '#111827', '#16a34a'],
  pants: ['#1f2937', '#334155', '#e5e7eb', '#2563eb', '#7c2d12', '#14532d', '#f97316', '#6b21a8', '#a3a380', '#0f766e', '#57534e', '#1e3a8a'],
  helmet: ['#f8fafc', '#0f172a', '#ef4444', '#22d3ee', '#facc15', '#16a34a', '#f472b6', '#64748b', '#f97316'],
  lens: ['#ff8a00', '#38bdf8', '#e879f9', '#a3e635', '#fbbf24', '#0f172a', '#f43f5e'],
  gloves: ['#14171c', '#f8fafc', '#ef4444', '#facc15', '#2563eb', '#7c2d12'],
  skin: ['#f3d2b8', '#e2ae8c', '#c98d66', '#a26a45', '#7a4b2e', '#4f301d'],
};
export const LOOK_LABELS = { jacket: 'Jacket', trim: 'Jacket trim', pants: 'Pants', helmet: 'Helmet', lens: 'Goggle lens', gloves: 'Gloves', skin: 'Skin tone' };
export const DEFAULT_LOOK = { jacket: '#ff5a36', trim: '#1f2937', pants: '#1f2937', helmet: '#f8fafc', lens: '#ff8a00', gloves: '#14171c', skin: '#e2ae8c' };
const DEFAULT_GEAR = { top: '#3b82f6', top2: '#1e3a8a', pattern: 'stripe', label: 'CORK9' };

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// ---------------------------------------------------------------- gear graphics
const texCache = new Map();
export function topsheetTexture(d, board = false) {
  const key = JSON.stringify(d) + board;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512; c.height = board ? 128 : 64;
  const g = c.getContext('2d'), W = c.width, H = c.height;
  g.fillStyle = d.top; g.fillRect(0, 0, W, H);
  g.fillStyle = d.top2;
  if (d.pattern === 'stripe') { for (let x = 40; x < W; x += 90) g.fillRect(x, 0, 18, H); }
  else if (d.pattern === 'split') { g.fillRect(W / 2, 0, W / 2, H); }
  else if (d.pattern === 'chevron') { for (let x = -H; x < W; x += 70) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 26, 0); g.lineTo(x + 26 + H / 2, H / 2); g.lineTo(x + 26, H); g.lineTo(x, H); g.lineTo(x + H / 2, H / 2); g.fill(); } }
  else if (d.pattern === 'dots') { for (let x = 16; x < W; x += 34) for (let y = 10; y < H; y += 22) { g.beginPath(); g.arc(x + ((y / 22) % 2) * 17, y, 6, 0, 7); g.fill(); } }
  else if (d.pattern === 'fade') { const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, d.top); gr.addColorStop(1, d.top2); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  g.save();
  g.translate(W * 0.5, H / 2);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3;
  g.font = `italic 900 ${Math.round(H * (board ? 0.42 : 0.62))}px "Barlow Condensed", Impact, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeText(d.label || '', 0, 2); g.fillText(d.label || '', 0, 2);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

// a ski or snowboard plank: top sheet (textured), base and edges, with sidecut and turned-up tips
function plankGeometry(L, widthFn, rockerFn, T = 0.022, segs = 40) {
  const pos = [], uv = [], topIdx = [], restIdx = [];
  const ring = (s, top) => {
    const z = (s - 0.5) * L, y = rockerFn(s) - (top ? 0 : T), w = widthFn(s) / 2;
    return [[-w, y, z], [w, y, z]];
  };
  // top
  for (let i = 0; i <= segs; i++) { const s = i / segs; for (const [k, p] of ring(s, true).entries()) { pos.push(...p); uv.push(s, k); } }
  for (let i = 0; i < segs; i++) { const a = i * 2; topIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const nb = pos.length / 3;
  for (let i = 0; i <= segs; i++) { const s = i / segs; for (const p of ring(s, false)) { pos.push(...p); uv.push(0, 0); } }
  for (let i = 0; i < segs; i++) { const a = nb + i * 2; restIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  // edges
  for (let side = 0; side < 2; side++) for (let i = 0; i < segs; i++) {
    const t0 = i * 2 + side, t1 = (i + 1) * 2 + side, b0 = nb + i * 2 + side, b1 = nb + (i + 1) * 2 + side;
    if (side === 0) restIdx.push(t0, b0, t1, t1, b0, b1); else restIdx.push(t0, t1, b0, t1, b1, b0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([...topIdx, ...restIdx]);
  g.addGroup(0, topIdx.length, 0);
  g.addGroup(topIdx.length, restIdx.length, 1);
  g.computeVertexNormals();
  return g;
}

const skiWidth = (s) => {
  const sidecut = 0.098 - 0.014 * Math.sin(Math.PI * s);
  const tipRound = s > 0.94 ? Math.sqrt(Math.max(0.05, 1 - ((s - 0.94) / 0.06) ** 2)) : s < 0.06 ? Math.sqrt(Math.max(0.05, 1 - ((0.06 - s) / 0.06) ** 2)) : 1;
  return sidecut * tipRound;
};
const skiRocker = (s) => (s > 0.86 ? 0.16 * smooth((s - 0.86) / 0.14) ** 1.4 : s < 0.12 ? 0.11 * smooth((0.12 - s) / 0.12) ** 1.4 : 0);
const boardWidth = (s) => {
  const base = 0.27 - 0.012 * Math.sin(Math.PI * s);
  const e = Math.abs(s - 0.5) * 2;
  return e > 0.86 ? base * Math.sqrt(Math.max(0.12, 1 - ((e - 0.86) / 0.14) ** 2)) : base;
};
const boardRocker = (s) => { const e = Math.abs(s - 0.5) * 2; return e > 0.78 ? 0.09 * smooth((e - 0.78) / 0.22) ** 1.3 : 0; };

export function buildSkiPair(design, mats) {
  const tex = topsheetTexture(design);
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32, metalness: 0.1 });
  const base = mats ? mats.base : new THREE.MeshStandardMaterial({ color: '#15181d', roughness: 0.5 });
  const geo = plankGeometry(1.72, skiWidth, skiRocker, 0.022);
  const skis = [];
  for (const s of [1, -1]) {
    const g = new THREE.Group();
    g.position.set(s * 0.12, 0.022, 0.05);
    const m = new THREE.Mesh(geo, [top, base]); m.castShadow = true;
    const toe = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.06, 0.12, 2, 0.02), base); toe.position.set(0, 0.04, 0.2);
    const heel = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.08, 0.12, 2, 0.02), base); heel.position.set(0, 0.05, -0.16);
    g.add(m, toe, heel);
    g.userData.side = s;
    skis.push(g);
  }
  return skis;
}

export function buildBoard(design, mats) {
  const tex = topsheetTexture(design, true);
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32, metalness: 0.1 });
  const base = mats ? mats.base : new THREE.MeshStandardMaterial({ color: '#15181d', roughness: 0.5 });
  const g = new THREE.Group();
  const m = new THREE.Mesh(plankGeometry(1.5, boardWidth, boardRocker, 0.024), [top, base]);
  m.castShadow = true;
  m.position.y = 0.024;
  g.add(m);
  for (const s of [1, -1]) {
    const b = new THREE.Group();
    b.position.set(0, 0.03, s * 0.25);
    b.rotation.y = s * 0.22;
    const plate = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.03, 0.15, 2, 0.01), base);
    const high = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 12, 1, true, Math.PI * 0.5, Math.PI), base);
    high.position.set(0.04, 0.1, 0); high.rotation.z = 0.25;
    const strap = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.05, 0.17, 2, 0.015), new THREE.MeshStandardMaterial({ color: design.top2, roughness: 0.6 }));
    strap.position.set(-0.05, 0.11, 0);
    b.add(plate, high, strap);
    g.add(b);
  }
  return g;
}

// ---------------------------------------------------------------- rider
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4();

export class RiderModel {
  constructor(look, sport, { ghost = false, gear = DEFAULT_GEAR } = {}) {
    this.ghost = ghost;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = -0.95;
    this.root.add(this.body);
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, ...o });
    // technical fabric: soft sheen that catches the sun along folds
    const fab = (c, o = {}) => (ghost ? std(c, o) : new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.7, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.25), ...o }));
    this.mats = {
      jacket: fab(look.jacket, { roughness: 0.6 }), trim: fab(look.trim || '#1f2937', { roughness: 0.55 }),
      pants: fab(look.pants, { roughness: 0.82 }), patch: fab(new THREE.Color(look.pants).multiplyScalar(0.72), { roughness: 0.9 }),
      hair: std('#3a2a1e', { roughness: 0.9 }), strap: std(look.jacket, { roughness: 0.5 }), seam: std('#0d0f12', { roughness: 0.6 }), helmet: std(look.helmet, { roughness: 0.28, metalness: 0.05 }),
      lens: std(look.lens, { roughness: 0.06, metalness: 0.9, emissive: look.lens, emissiveIntensity: 0.18 }),
      gloves: std(look.gloves || '#14171c'), skin: std(look.skin || '#e2ae8c', { roughness: 0.65 }),
      boot: std('#22262d', { roughness: 0.45 }), pole: std('#c6ccd4', { metalness: 0.75, roughness: 0.28 }),
      base: std('#15181d', { roughness: 0.5 }), frame: std('#111318', { roughness: 0.5 }),
    };
    if (ghost) {
      for (const m of Object.values(this.mats)) {
        m.transparent = true; m.opacity = 0.32; m.depthWrite = false;
        m.color.lerp(new THREE.Color('#bfe9ff'), 0.55);
        m.emissive = new THREE.Color('#2b7fb5'); m.emissiveIntensity = 0.6;
      }
    }
    this.figure = new THREE.Group();
    this.body.add(this.figure);
    this._buildFigure();
    this.gear = new THREE.Group();
    this.body.add(this.gear);
    this.p = { crouch: 0.2, air: 0, twist: 0, grab: 0, gw: 0 };
    this.design = gear;
    this.setSport(sport, gear);
  }

  _mesh(geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = !this.ghost;
    return m;
  }

  _buildFigure() {
    const M = this.mats, F = this.figure, cap = (r, l, s = 12) => new THREE.CapsuleGeometry(r, l, 6, s);
    // lathe helper: smooth body part from a side profile, squashed front-to-back
    const lathe = (pts, sz = 0.78, segs = 20) => {
      const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);
      g.scale(1, 1, sz);
      g.computeVertexNormals();
      return g;
    };
    this.hips = new THREE.Group();
    F.add(this.hips);
    const pelvis = this._mesh(lathe([[0.001, -0.1], [0.12, -0.09], [0.165, -0.03], [0.175, 0.05], [0.16, 0.1], [0.001, 0.1]], 0.82), M.pants);
    this.hips.add(pelvis);
    this.legs = [];
    for (const s of [1, -1]) {
      const thigh = new THREE.Group();
      thigh.position.set(s * 0.1, -0.03, 0);
      this.hips.add(thigh);
      // baggy pants: a tapered thigh, a knee, and a flared shin that covers the boot cuff
      const tm = this._mesh(lathe([[0.001, 0.02], [0.1, 0.0], [0.112, -0.12], [0.1, -0.33], [0.088, -0.45], [0.001, -0.47]], 0.95, 14), M.pants); thigh.add(tm);
      const knee = new THREE.Group(); knee.position.y = -0.45; thigh.add(knee);
      const kp = this._mesh(new THREE.SphereGeometry(0.09, 12, 10), M.pants); knee.add(kp);
      const cargo = this._mesh(new RoundedBoxGeometry(0.03, 0.13, 0.11, 2, 0.012), M.patch); cargo.position.set(s * 0.105, -0.24, 0.0); thigh.add(cargo);
      const flap = this._mesh(new THREE.BoxGeometry(0.034, 0.02, 0.115), M.seam); flap.position.set(s * 0.106, -0.17, 0); thigh.add(flap);
      const sm = this._mesh(lathe([[0.001, 0.02], [0.086, 0.0], [0.083, -0.15], [0.096, -0.3], [0.112, -0.38], [0.11, -0.4], [0.001, -0.4]], 0.95, 14), M.pants); knee.add(sm);
      const hemL = this._mesh(new THREE.TorusGeometry(0.11, 0.01, 5, 16), M.patch); hemL.rotation.x = Math.PI / 2; hemL.scale.y = 0.95; hemL.position.y = -0.385; knee.add(hemL);
      const ankle = new THREE.Group(); ankle.position.y = -0.43; knee.add(ankle);
      // ski boot: tall shell with a cuff and buckles
      const shell = this._mesh(new RoundedBoxGeometry(0.13, 0.13, 0.31, 3, 0.04), M.boot); shell.position.set(0, 0.04, 0.035); ankle.add(shell);
      const cuff = this._mesh(new RoundedBoxGeometry(0.135, 0.2, 0.16, 3, 0.04), M.boot); cuff.position.set(0, 0.14, -0.01); ankle.add(cuff);
      for (const by of [0.07, 0.13, 0.19]) { const bk = this._mesh(new THREE.BoxGeometry(0.142, 0.014, 0.03), M.pole); bk.position.set(0, by, 0.06); ankle.add(bk); }
      this.legs.push({ thigh, knee, ankle, s });
    }
    this.torso = new THREE.Group();
    this.torso.position.y = 0.04;
    this.hips.add(this.torso);
    // jacket: hangs over the hips, puffy chest, sloping shoulders
    const jacket = this._mesh(lathe([[0.001, -0.14], [0.185, -0.14], [0.2, -0.05], [0.19, 0.08], [0.205, 0.22], [0.215, 0.36], [0.205, 0.46], [0.16, 0.54], [0.09, 0.585], [0.001, 0.59]], 0.74, 24), M.jacket);
    this.torso.add(jacket);
    const hem = this._mesh(new THREE.TorusGeometry(0.188, 0.018, 6, 24), M.trim); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.74; hem.position.y = -0.135; this.torso.add(hem);
    const zip = this._mesh(new THREE.BoxGeometry(0.016, 0.62, 0.012), M.trim); zip.position.set(0, 0.22, 0.152); this.torso.add(zip);
    for (const s of [1, -1]) {
      const yoke = this._mesh(new RoundedBoxGeometry(0.13, 0.05, 0.2, 2, 0.02), M.trim); yoke.position.set(s * 0.12, 0.5, 0); yoke.rotation.z = s * -0.35; this.torso.add(yoke);
      const pocket = this._mesh(new RoundedBoxGeometry(0.09, 0.07, 0.02, 2, 0.008), M.trim); pocket.position.set(s * 0.1, 0.06, 0.145); this.torso.add(pocket);
    }
    // colour-blocked chest band and a contrasting lower panel, like a real freeride shell
    const band = this._mesh(lathe([[0.001, 0.28], [0.21, 0.28], [0.218, 0.36], [0.208, 0.44], [0.001, 0.44]], 0.755, 24), M.trim); this.torso.add(band);
    const pipe = this._mesh(new THREE.TorusGeometry(0.212, 0.006, 4, 28), M.jacket); pipe.rotation.x = Math.PI / 2; pipe.scale.y = 0.76; pipe.position.y = 0.28; this.torso.add(pipe);
    for (const s of [1, -1]) {
      const cz = this._mesh(new THREE.BoxGeometry(0.008, 0.12, 0.006), M.seam); cz.position.set(s * 0.085, 0.36, 0.163); cz.rotation.z = s * 0.25; this.torso.add(cz);
      const vent = this._mesh(new THREE.BoxGeometry(0.006, 0.16, 0.05), M.seam); vent.position.set(s * 0.2, 0.2, -0.02); this.torso.add(vent);
    }
    const logo = this._mesh(new THREE.BoxGeometry(0.05, 0.022, 0.006), M.helmet); logo.position.set(-0.09, 0.47, 0.142); logo.rotation.z = 0.1; this.torso.add(logo);
    const hood = this._mesh(new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.jacket); hood.position.set(0, 0.53, -0.11); hood.rotation.x = -0.9; hood.scale.set(1.15, 0.7, 1); this.torso.add(hood);
    const gaiter = this._mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.13, 14), M.trim); gaiter.position.y = 0.62; this.torso.add(gaiter);
    this.head = new THREE.Group(); this.head.position.y = 0.76; this.torso.add(this.head);
    const face = this._mesh(new THREE.SphereGeometry(0.1, 18, 14), M.skin); face.scale.set(0.95, 1.08, 1); this.head.add(face);
    const nose = this._mesh(new THREE.SphereGeometry(0.022, 8, 6), M.skin); nose.position.set(0, -0.035, 0.1); this.head.add(nose);
    const chin = this._mesh(new THREE.SphereGeometry(0.104, 16, 8, 0, Math.PI * 2, Math.PI * 0.8, Math.PI * 0.2), M.trim); chin.position.y = -0.01; this.head.add(chin);
    const helm = this._mesh(new THREE.SphereGeometry(0.138, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), M.helmet); helm.position.y = 0.015; helm.scale.set(1, 1, 1.08); this.head.add(helm);
    const brim = this._mesh(new THREE.BoxGeometry(0.17, 0.014, 0.05), M.helmet); brim.position.set(0, 0.05, 0.13); this.head.add(brim);
    for (const s of [1, -1]) { const ear = this._mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 14), M.helmet); ear.rotation.z = Math.PI / 2; ear.position.set(s * 0.122, -0.03, -0.005); this.head.add(ear); }
    const strap = this._mesh(new THREE.CylinderGeometry(0.146, 0.146, 0.042, 22, 1, true), M.strap); this.head.add(strap);
    const stripe = this._mesh(new THREE.TorusGeometry(0.139, 0.012, 6, 24, Math.PI * 0.95), M.trim); stripe.rotation.y = Math.PI / 2; stripe.rotation.z = Math.PI * 0.025; stripe.position.y = 0.015; stripe.scale.z = 1.08; this.head.add(stripe);
    for (const vx of [-0.05, 0.05]) { const v = this._mesh(new THREE.BoxGeometry(0.018, 0.012, 0.07), M.seam); v.position.set(vx, 0.148, 0.02); this.head.add(v); }
    const hair = this._mesh(new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.4), M.hair); hair.position.set(0, -0.02, -0.06); hair.scale.set(1.05, 1, 0.9); this.head.add(hair);
    const frame = this._mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.085, 22, 1, true, -1.0, 2.0), M.frame); this.head.add(frame);
    const lens = this._mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.068, 22, 1, true, -0.92, 1.84), M.lens); this.head.add(lens);
    this.arms = [];
    for (const s of [1, -1]) {
      const sh = new THREE.Group(); sh.position.set(s * 0.225, 0.47, 0); this.torso.add(sh);
      const sp = this._mesh(new THREE.SphereGeometry(0.078, 14, 10), M.jacket); sp.position.y = -0.025; sp.scale.set(0.9, 1, 0.9); sh.add(sp);
      const ua = this._mesh(lathe([[0.001, 0.0], [0.08, -0.02], [0.084, -0.14], [0.072, -0.3], [0.001, -0.32]], 1, 12), M.jacket); sh.add(ua);
      const el = new THREE.Group(); el.position.y = -0.31; sh.add(el);
      const ep = this._mesh(new THREE.SphereGeometry(0.066, 10, 8), M.jacket); el.add(ep);
      const fa = this._mesh(lathe([[0.001, 0.0], [0.07, -0.02], [0.072, -0.14], [0.078, -0.25], [0.001, -0.26]], 1, 12), M.jacket); el.add(fa);
      const cuff = this._mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 14), M.trim); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.25; el.add(cuff);
      const hand = new THREE.Group(); hand.position.y = -0.31; el.add(hand);
      const gl = this._mesh(new RoundedBoxGeometry(0.1, 0.13, 0.11, 3, 0.035), M.gloves); hand.add(gl);
      const gc = this._mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 12), M.gloves); gc.position.y = 0.07; hand.add(gc);
      const th = this._mesh(cap(0.024, 0.05, 8), M.gloves); th.position.set(-s * 0.05, 0.01, 0.04); th.rotation.z = s * 0.6; hand.add(th);
      this.arms.push({ sh, el, hand, s });
    }
  }

  setSport(sport, design = this.design) {
    this.sport = sport;
    this.design = design || DEFAULT_GEAR;
    for (const c of [...this.gear.children]) this.gear.remove(c);
    for (const a of this.arms) for (const c of [...a.hand.children]) if (c.userData.pole) a.hand.remove(c);
    const M = this.mats;
    this.skis = null; this.board = null;
    if (sport === 'ski') {
      this.skis = buildSkiPair(this.design, M);
      if (this.ghost) this.skis.forEach((s) => s.traverse((o) => { if (o.material) o.material = M.base; }));
      this.gear.add(...this.skis);
      for (const a of this.arms) {
        const pole = new THREE.Group(); pole.userData.pole = true;
        const shaft = this._mesh(new THREE.CylinderGeometry(0.011, 0.009, 1.12, 6), M.pole); shaft.position.y = -0.5;
        const grip = this._mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.13, 8), M.frame); grip.position.y = 0.0;
        const basket = this._mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 10), M.frame); basket.position.y = -0.98;
        pole.add(shaft, grip, basket);
        pole.rotation.x = 0.35;
        a.hand.add(pole);
      }
      this.figure.rotation.y = 0;
      this.head.rotation.y = 0;
      for (const L of this.legs) L.thigh.position.x = L.s * 0.12;
    } else {
      this.board = buildBoard(this.design, M);
      if (this.ghost) this.board.traverse((o) => { if (o.material) o.material = M.base; });
      this.gear.add(this.board);
      this.figure.rotation.y = -Math.PI / 2;
      this.head.rotation.y = (Math.PI / 2) * 0.85;
      for (const L of this.legs) L.thigh.position.x = L.s * 0.25;
    }
  }

  setLook(look) {
    for (const k of ['jacket', 'trim', 'pants', 'helmet', 'lens', 'gloves', 'skin']) {
      if (!look[k]) continue;
      this.mats[k].color.set(look[k]);
      if (k === 'lens') this.mats.lens.emissive.set(look[k]);
      if (k === 'pants') this.mats.patch.color.set(look[k]).multiplyScalar(0.72);
      if (k === 'jacket') this.mats.strap.color.set(look[k]);
      if (this.mats[k].sheenColor) this.mats[k].sheenColor.set(look[k]).lerp(new THREE.Color('#ffffff'), 0.25);
      if (this.ghost) this.mats[k].color.lerp(new THREE.Color('#bfe9ff'), 0.55);
    }
  }

  // ends of the skis / board in world space, for trick trails
  trailPoints(out) {
    this.root.updateMatrixWorld(true);
    let n = 0;
    if (this.skis) for (const s of this.skis) {
      out[n++] = s.localToWorld(_v.set(0, 0.05, 0.86)).clone();
      out[n++] = s.localToWorld(_v.set(0, 0.04, -0.84)).clone();
    } else if (this.board) {
      out[n++] = this.board.localToWorld(_v.set(0, 0.06, 0.74)).clone();
      out[n++] = this.board.localToWorld(_v.set(0, 0.06, -0.74)).clone();
    }
    return n;
  }

  // two-bone IK: point this arm's hand at a world-space target
  _reach(arm, target, k) {
    this.torso.updateMatrixWorld(true);
    const local = this.torso.worldToLocal(_v.copy(target));
    const d = local.sub(arm.sh.position);
    const L1 = 0.31, L2 = 0.3;
    const dist = Math.min(Math.max(d.length(), 0.12), L1 + L2 - 0.01);
    const dir = _w.copy(d).normalize();
    const pole = _z.set(arm.s * 0.6, -0.2, -1).normalize();
    const pn = _x.crossVectors(dir, pole).normalize();
    const cosA = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist);
    const a = Math.acos(Math.min(1, Math.max(-1, cosA)));
    const upper = dir.clone().applyAxisAngle(pn, -a);
    const yAx = _y.copy(upper).negate();
    const perp = dir.clone().addScaledVector(upper, -dir.dot(upper)).normalize();
    const xAx = new THREE.Vector3().crossVectors(yAx, perp).normalize();
    _m.makeBasis(xAx, yAx, perp);
    const q = new THREE.Quaternion().setFromRotationMatrix(_m);
    arm.sh.quaternion.slerp(q, k);
    const cosE = (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2);
    const bend = Math.PI - Math.acos(Math.min(1, Math.max(-1, cosE)));
    arm.el.rotation.set(lerp(arm.el.rotation.x, -bend, k), 0, 0);
  }

  // pose: { crouch 0..1, grab 0..3, bail, t, idle, air 0/1, spin (rad/s), flip (rad/s) }
  update(pose, dt) {
    const k = 1 - Math.exp(-14 * dt);
    const P = this.p;
    const board = this.sport === 'board';
    const grab = pose.bail ? 0 : pose.grab | 0;
    const flipping = Math.abs(pose.flip || 0) > 1.5;
    const tuck = grab ? 1 : flipping || Math.abs(pose.roll || 0) > 1.5 ? 0.85 : 0;
    P.crouch = lerp(P.crouch, Math.max(pose.crouch, tuck), k);
    P.air = lerp(P.air, pose.air ? 1 : 0, 1 - Math.exp(-8 * dt));
    P.twist = lerp(P.twist, -(pose.spin || 0) * 0.05, 1 - Math.exp(-6 * dt));
    P.gw = lerp(P.gw, grab ? 1 : 0, 1 - Math.exp(-16 * dt));
    if (grab) P.grab = grab;
    const c = Math.max(0, Math.min(1, P.crouch));
    const a = 0.12 + c * 1.15;
    for (const L of this.legs) {
      L.thigh.rotation.x = -a; L.knee.rotation.x = 2 * a; L.ankle.rotation.x = -a;
    }
    const hipsY = 0.075 + 0.9 * Math.cos(a);
    this.hips.position.y = hipsY;
    // in the air the knees come up to the chest instead of the hips dropping
    this.body.position.y = -0.95 + (0.975 - hipsY) * P.air * 0.85;
    const breathe = pose.idle ? Math.sin(pose.t * 1.6) * 0.02 : 0;
    this.torso.rotation.x = 0.1 + c * 0.5 + breathe + P.gw * (grab === 3 ? 0.05 : board ? 0.75 : 0.25);
    // angulation: the hips lean into the turn, the upper body stays quieter and faces downhill
    P.lean = lerp(P.lean || 0, pose.lean || 0, 1 - Math.exp(-8 * dt));
    P.turn = lerp(P.turn || 0, pose.turn || 0, 1 - Math.exp(-6 * dt));
    const ground = !pose.air && !pose.bail;
    this.torso.rotation.z = board ? P.gw * (P.grab === 2 ? 0.35 : 0) : ground ? -P.lean * 0.55 : 0;
    if (board && ground) this.torso.rotation.x += -P.lean * 0.2; // board riders stand sideways: toe/heel lean is about the torso's x axis
    this.torso.rotation.y = P.twist + (ground ? clamp(P.turn * 0.12, -0.35, 0.35) : 0);
    this.head.rotation.z = ground && !board ? -P.lean * 0.25 : 0;

    // gear tweaks for style (tweak = Shift held during a grab, shifty = Shift with no grab)
    P.tw = lerp(P.tw || 0, pose.tweak || 0, 1 - Math.exp(-10 * dt));
    P.sh = lerp(P.sh || 0, pose.shifty || 0, 1 - Math.exp(-10 * dt));
    P.g2 = pose.grab2 | 0;
    const T = 1 + P.tw * 0.9, gw = P.gw, G = P.grab;
    const butter = pose.butter || 0;
    if (this.skis) {
      const [L, R] = this.skis;
      for (const s of this.skis) s.rotation.set(0, 0, 0);
      if (G === 1) { L.rotation.y = -0.22 * gw * T; R.rotation.y = 0.22 * gw * T; }
      if (G === 3) { L.rotation.x = -0.5 * gw * T; L.rotation.z = 0.25 * gw * T; R.rotation.x = -0.25 * gw * T; }
      if (G === 2) R.rotation.x = -0.2 * gw * T;
      if (G === 4) { R.rotation.x = 0.35 * gw * T; L.rotation.x = 0.2 * gw * T; }
      if (G === 5) { L.rotation.x = 0.55 * gw * T; R.rotation.x = 0.6 * gw * T; }
      if (G === 6) { L.rotation.x = -0.3 * gw * T; R.rotation.x = -0.3 * gw * T; }
      this.gear.rotation.set(butter * 0.0, P.sh * 0.9, 0);
    } else if (this.board) {
      this.gear.rotation.set(0, P.sh * 0.95, 0);
      this.gear.position.set(0, 0, 0);
      if (G === 3) { this.gear.rotation.z = 0.65 * gw * T; this.gear.position.x = 0.12 * gw; this.gear.position.y = 0.18 * gw; }
      if (G === 1) this.gear.rotation.x = 0.15 * gw * T;
      if (G === 4) this.gear.rotation.x = -0.35 * gw * T;
      if (G === 5) this.gear.rotation.x = 0.35 * gw * T;
      if (G === 6) { this.gear.rotation.z = -0.4 * gw * T; this.gear.position.y = 0.1 * gw; }
    }
    this.figure.rotation.x = 0;
    this.torso.rotation.y += P.sh * -0.5;

    // arms: rest pose, then reach for the grab with IK
    this.arms.forEach((A) => {
      let tx, tz, te;
      if (pose.bail) { tx = Math.sin(pose.t * 11 + A.s) * 1.3 - 1; tz = A.s * (0.6 + Math.sin(pose.t * 9) * 0.5); te = -0.6; }
      else if (board) { tx = -0.3; tz = A.s * (0.85 - P.air * 0.3); te = -0.35; }
      else if (pose.skate) { tx = -0.2 + Math.sin(pose.t * 6 + A.s * 1.5) * 0.7; tz = A.s * 0.2; te = -0.5; }
      else if (pose.air) { tx = -0.6; tz = A.s * (0.25 - Math.min(0.15, Math.abs(P.twist))); te = -0.7; }
      else {
        // athletic stance: hands forward at hip height, ready to plant
        tx = -0.72; tz = A.s * 0.3; te = -0.95;
        if (pose.plantT < 0.42 && pose.plantSide && (pose.plantSide > 0) === (A.s > 0)) {
          const ph = Math.sin((pose.plantT / 0.42) * Math.PI);
          tx -= ph * 0.45; te += ph * 0.55;
        }
      }
      const e = new THREE.Euler(lerp(A.sh.rotation.x, tx, k), 0, lerp(A.sh.rotation.z, tz, k));
      A.sh.quaternion.setFromEuler(e);
      A.el.rotation.set(lerp(A.el.rotation.x, te, k), 0, 0);
      // keep the pole pointing down and back whatever the arm is doing
      for (const c of A.hand.children) if (c.userData.pole) {
        const planting = pose.plantT < 0.42 && pose.plantSide && (pose.plantSide > 0) === (A.s > 0) && !pose.air;
        const want = -(A.sh.rotation.x + A.el.rotation.x) + (pose.air ? 0.9 : planting ? -0.15 : 0.5);
        c.rotation.x = lerp(c.rotation.x, want, k);
      }
    });
    if (gw > 0.02 && !pose.bail) {
      const reaches = [];
      const grabTarget = (g, second) => {
        if (this.skis) {
          const [L, R] = this.skis;
          const free = second ? this.arms[0] : this.arms[1];
          switch (g) {
            case 1: return [this.arms[1], L.localToWorld(_v.set(0.05, 0.05, 0.22)).clone()];
            case 2: return [this.arms[1], R.localToWorld(_v.set(-0.06, 0.04, 0.0)).clone()];
            case 3: return [this.arms[1], L.localToWorld(_v.set(0.02, 0.05, 0.35)).clone()];
            case 4: return [second ? this.arms[0] : this.arms[1], (second ? L : R).localToWorld(_v.set(0, 0.05, -0.48)).clone()];
            case 5: return [this.arms[1], R.localToWorld(_v.set(0, 0.06, -0.72)).clone()];
            case 6: return [free, (second ? L : R).localToWorld(_v.set(0, 0.06, 0.42)).clone()];
          }
        } else {
          const B = this.board;
          switch (g) {
            case 1: return [this.arms[1], B.localToWorld(_v.set(-0.13, 0.05, -0.02)).clone()];
            case 2: return [this.arms[0], B.localToWorld(_v.set(0.13, 0.05, 0.05)).clone()];
            case 3: return [this.arms[0], B.localToWorld(_v.set(0.13, 0.05, -0.05)).clone()];
            case 4: return [this.arms[0], B.localToWorld(_v.set(0, 0.06, 0.6)).clone()];
            case 5: return [this.arms[1], B.localToWorld(_v.set(0, 0.06, -0.6)).clone()];
            case 6: return [this.arms[1], B.localToWorld(_v.set(0.13, 0.05, -0.08)).clone()];
          }
        }
        return null;
      };
      this.root.updateMatrixWorld(true);
      const a = grabTarget(G, false);
      if (a) reaches.push(a);
      if (G === 6 && this.skis) reaches.push(grabTarget(6, true));
      if (P.g2 && P.g2 !== G) {
        const b = grabTarget(P.g2, true);
        if (b && (!a || b[0] !== a[0])) reaches.push(b);
        else if (b) { const other = b[0] === this.arms[0] ? this.arms[1] : this.arms[0]; reaches.push([other, b[1]]); }
      }
      for (const [arm, target] of reaches) this._reach(arm, target, gw);
    }
  }
}
