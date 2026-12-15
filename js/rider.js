import * as THREE from 'three';

export const PALETTE = {
  jacket: ['#ff5a36', '#2f7bff', '#19c39a', '#f4c430', '#a855f7', '#111827', '#f1f5f9', '#ff3d8b', '#7dd3fc', '#84cc16'],
  pants: ['#1f2937', '#334155', '#e5e7eb', '#2563eb', '#7c2d12', '#14532d', '#f97316', '#6b21a8', '#a3a380', '#0f766e'],
  helmet: ['#f8fafc', '#0f172a', '#ef4444', '#22d3ee', '#facc15', '#16a34a', '#f472b6', '#64748b'],
  lens: ['#ff8a00', '#38bdf8', '#e879f9', '#a3e635', '#fbbf24', '#0f172a', '#f43f5e'],
  gear: ['#ff5a36', '#0ea5e9', '#f8fafc', '#111827', '#22c55e', '#eab308', '#ec4899', '#8b5cf6'],
};
export const LOOK_LABELS = { jacket: 'Jacket', pants: 'Pants', helmet: 'Helmet', lens: 'Goggles', gear: 'Skis / Board' };
export const DEFAULT_LOOK = { jacket: '#ff5a36', pants: '#1f2937', helmet: '#f8fafc', lens: '#ff8a00', gear: '#0ea5e9' };

const lerp = (a, b, k) => a + (b - a) * k;

export class RiderModel {
  constructor(look, sport, { ghost = false } = {}) {
    this.ghost = ghost;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = -0.95;
    this.root.add(this.body);
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
    this.mats = {
      jacket: std(look.jacket), pants: std(look.pants), helmet: std(look.helmet, { roughness: 0.35 }),
      lens: std(look.lens, { roughness: 0.12, metalness: 0.65 }), gear: std(look.gear, { roughness: 0.4 }),
      skin: std('#e2ae8c'), glove: std('#14171c'), boot: std('#262a31'), pole: std('#c6ccd4', { metalness: 0.7, roughness: 0.3 }),
      base: std('#15181d', { roughness: 0.5 }),
    };
    if (ghost) {
      for (const m of Object.values(this.mats)) {
        m.transparent = true; m.opacity = 0.34; m.depthWrite = false;
        m.color.lerp(new THREE.Color('#bfe9ff'), 0.55);
        m.emissive = new THREE.Color('#2b7fb5'); m.emissiveIntensity = 0.6;
      }
    }
    this.figure = new THREE.Group();
    this.body.add(this.figure);
    this._buildFigure();
    this.gear = new THREE.Group();
    this.body.add(this.gear);
    this.p = { crouch: 0.2, grab: 0, bail: 0, t: 0 };
    this.setSport(sport);
  }

  _box(w, h, d, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.castShadow = !this.ghost;
    return m;
  }

  _buildFigure() {
    const M = this.mats, F = this.figure;
    this.hips = new THREE.Group();
    F.add(this.hips);
    const pelvis = this._box(0.36, 0.16, 0.22, M.pants);
    this.hips.add(pelvis);
    this.legs = [];
    for (const s of [1, -1]) {
      const thigh = new THREE.Group();
      thigh.position.set(s * 0.11, 0, 0);
      this.hips.add(thigh);
      const tm = this._box(0.16, 0.46, 0.17, M.pants); tm.position.y = -0.23; thigh.add(tm);
      const knee = new THREE.Group(); knee.position.y = -0.46; thigh.add(knee);
      const sm = this._box(0.15, 0.44, 0.16, M.pants); sm.position.y = -0.22; knee.add(sm);
      const ankle = new THREE.Group(); ankle.position.y = -0.44; knee.add(ankle);
      const bt = this._box(0.17, 0.17, 0.3, M.boot); bt.position.set(0, 0.03, 0.03); ankle.add(bt);
      this.legs.push({ thigh, knee, ankle, s });
    }
    this.torso = new THREE.Group();
    this.torso.position.y = 0.04;
    this.hips.add(this.torso);
    const chest = this._box(0.42, 0.56, 0.27, M.jacket); chest.position.y = 0.3; this.torso.add(chest);
    const collar = this._box(0.3, 0.1, 0.24, M.jacket); collar.position.y = 0.62; this.torso.add(collar);
    const pack = this._box(0.3, 0.34, 0.1, M.base); pack.position.set(0, 0.32, -0.18); this.torso.add(pack);
    this.head = new THREE.Group(); this.head.position.y = 0.76; this.torso.add(this.head);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), M.skin); face.castShadow = !this.ghost; this.head.add(face);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), M.helmet);
    helm.position.y = 0.015; helm.castShadow = !this.ghost; this.head.add(helm);
    const strap = this._box(0.29, 0.05, 0.24, M.base); strap.position.set(0, 0.015, -0.01); this.head.add(strap);
    const gog = this._box(0.25, 0.08, 0.07, M.lens); gog.position.set(0, 0.02, 0.12); this.head.add(gog);
    this.arms = [];
    for (const s of [1, -1]) {
      const sh = new THREE.Group(); sh.position.set(s * 0.27, 0.52, 0); this.torso.add(sh);
      const ua = this._box(0.12, 0.32, 0.12, M.jacket); ua.position.y = -0.16; sh.add(ua);
      const el = new THREE.Group(); el.position.y = -0.32; sh.add(el);
      const fa = this._box(0.11, 0.28, 0.11, M.jacket); fa.position.y = -0.14; el.add(fa);
      const hand = new THREE.Group(); hand.position.y = -0.3; el.add(hand);
      const gl = this._box(0.12, 0.12, 0.12, M.glove); hand.add(gl);
      this.arms.push({ sh, el, hand, s });
    }
  }

  setSport(sport) {
    this.sport = sport;
    for (const c of [...this.gear.children]) { this.gear.remove(c); c.traverse((o) => o.geometry && o.geometry.dispose()); }
    for (const a of this.arms) for (const c of [...a.hand.children]) if (c.userData.pole) a.hand.remove(c);
    const M = this.mats;
    if (sport === 'ski') {
      for (const s of [1, -1]) {
        const g = new THREE.Group(); g.position.set(s * 0.11, 0.0, 0.05);
        const ski = this._box(0.1, 0.035, 1.6, M.gear);
        const base = this._box(0.102, 0.012, 1.6, M.base); base.position.y = -0.022;
        const tip = this._box(0.1, 0.035, 0.26, M.gear); tip.position.set(0, 0.05, 0.9); tip.rotation.x = -0.45;
        const tail = this._box(0.1, 0.035, 0.22, M.gear); tail.position.set(0, 0.04, -0.88); tail.rotation.x = 0.38;
        g.add(ski, base, tip, tail);
        this.gear.add(g);
      }
      for (const a of this.arms) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 5), M.pole);
        pole.position.y = -0.5; pole.userData.pole = true;
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 8), M.base);
        basket.position.y = -0.42; pole.add(basket);
        a.hand.add(pole);
      }
      this.figure.rotation.y = 0;
      this.head.rotation.y = 0;
      for (const L of this.legs) L.thigh.position.x = L.s * 0.11;
    } else {
      const g = new THREE.Group();
      const board = this._box(0.3, 0.035, 1.2, M.gear);
      const base = this._box(0.302, 0.012, 1.2, M.base); base.position.y = -0.022;
      const nose = this._box(0.3, 0.035, 0.22, M.gear); nose.position.set(0, 0.035, 0.68); nose.rotation.x = -0.32;
      const tail = this._box(0.3, 0.035, 0.22, M.gear); tail.position.set(0, 0.035, -0.68); tail.rotation.x = 0.32;
      g.add(board, base, nose, tail);
      for (const s of [1, -1]) { const b = this._box(0.26, 0.06, 0.12, M.base); b.position.set(0, 0.04, s * 0.24); g.add(b); }
      this.gear.add(g);
      this.figure.rotation.y = -Math.PI / 2;
      this.head.rotation.y = Math.PI / 2 * 0.85;
      for (const L of this.legs) L.thigh.position.x = L.s * 0.24;
    }
  }

  setLook(look) {
    for (const k of ['jacket', 'pants', 'helmet', 'lens', 'gear']) {
      if (!look[k]) continue;
      this.mats[k].color.set(look[k]);
      if (this.ghost) this.mats[k].color.lerp(new THREE.Color('#bfe9ff'), 0.55);
    }
  }

  // pose: { crouch 0..1, grab 0..3, bail bool, t seconds, idle bool }
  update(pose, dt) {
    const k = 1 - Math.exp(-14 * dt);
    const P = this.p;
    P.crouch = lerp(P.crouch, pose.crouch, k);
    P.t = pose.t;
    const c = Math.max(0, Math.min(1, P.crouch));
    const board = this.sport === 'board';
    const grab = pose.grab | 0;
    const a = 0.12 + c * (grab ? 1.15 : 0.95);
    for (const L of this.legs) {
      L.thigh.rotation.x = lerp(L.thigh.rotation.x, -a, k);
      L.knee.rotation.x = lerp(L.knee.rotation.x, 2 * a, k);
      L.ankle.rotation.x = lerp(L.ankle.rotation.x, -a, k);
    }
    this.hips.position.y = 0.075 + 0.9 * Math.cos(a);
    let torsoX = 0.12 + c * 0.55 + (grab === 1 ? 0.3 : grab === 2 ? 0.2 : 0);
    const breathe = pose.idle ? Math.sin(P.t * 1.6) * 0.02 : 0;
    this.torso.rotation.x = lerp(this.torso.rotation.x, torsoX + breathe, k);

    const targets = this.arms.map((A) => {
      const s = A.s;
      if (pose.bail) return { x: Math.sin(P.t * 11 + s) * 1.3 - 1, z: s * (0.6 + Math.sin(P.t * 9) * 0.5), e: -0.6 };
      if (board) return { x: -0.25, z: s * 0.75, e: -0.35 };
      return { x: -0.42, z: s * 0.22, e: -0.55 };
    });
    if (grab && !pose.bail) {
      const gi = board ? (grab === 2 ? 0 : 1) : grab === 2 ? 0 : 1; // which arm grabs
      const A = targets[gi], s = this.arms[gi].s;
      if (grab === 1) { A.x = -1.45; A.z = -s * 0.12; A.e = -0.15; }
      else if (grab === 2) { A.x = -0.95; A.z = s * 0.08; A.e = -0.45; }
      else { A.x = 0.55; A.z = s * 0.25; A.e = -0.9; }
    }
    this.arms.forEach((A, i) => {
      const T = targets[i];
      A.sh.rotation.x = lerp(A.sh.rotation.x, T.x, k);
      A.sh.rotation.z = lerp(A.sh.rotation.z, T.z, k);
      A.el.rotation.x = lerp(A.el.rotation.x, T.e, k);
    });
  }
}
