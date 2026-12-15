import * as THREE from 'three';

const G = 9.81, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const _f = new THREE.Vector3(), _s = new THREE.Vector3(), _g = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4();
const WORLD_UP = new THREE.Vector3(0, 1, 0), AX_X = new THREE.Vector3(1, 0, 0), AX_Z = new THREE.Vector3(0, 0, 1);

export const GRAB_NAMES = { ski: ['Mute', 'Safety', 'Japan'], board: ['Indy', 'Melon', 'Method'] };
const MULT = ['', '', 'Double ', 'Triple ', 'Quad ', 'Quint '];

export class Player {
  constructor(world, sport, ev = {}) {
    this.world = world;
    this.sport = sport;
    this.ev = ev;
    this.settings = { invertFlip: false };
    this.gear = { speed: 0, pop: 0, spin: 0, flip: 0, stability: 0, grind: 0 };
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.n = new THREE.Vector3(0, 1, 0);
    this.com = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.viewQuat = new THREE.Quaternion();
    this.upOff = new THREE.Vector3(0, 1, 0);
    this.tumble = new THREE.Vector3();
    this.lastSafe = { pos: new THREE.Vector3(), heading: 0 };
    this.railDir = new THREE.Vector3();
    this.grabTimes = [0, 0, 0];
    this.resetRun(0, world.startZ, 0);
  }

  resetRun(x, z, heading) {
    this.score = 0;
    this.combo = { count: 0, pot: 0, timer: 0, list: [] };
    this.stats = { airtime: 0, bestAir: 0, topSpeed: 0, best: null, tricks: 0, bails: 0, rails: 0, railDist: 0 };
    this.finished = false;
    this.time = 0;
    this.safeHist = [];
    this.spawn(x, z, heading, 5);
    this.lastSafe.pos.copy(this.pos);
    this.lastSafe.heading = heading;
  }

  spawn(x, z, heading, speed) {
    const y = this.world.height(x, z);
    this.pos.set(x, y, z);
    this.heading = heading;
    this.switch = false;
    this.vel.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(speed);
    this.mode = 'ground';
    this.charge = 0; this.crouch = 0.2; this.absorb = 0; this.lean = 0; this.grab = 0;
    this.railCooldown = 0; this.safeTimer = 0; this.airTime = 0; this.spraying = 0; this.spinRate = 0; this.flipRate = 0;
    this.world.normal(x, z, this.n);
    this.upOff.copy(this.n);
    this._groundQuat(this.n);
    this.viewQuat.copy(this.quat);
    this.com.copy(this.pos).addScaledVector(this.upOff, 0.95);
  }

  get speed() { return this.vel.length(); }
  comboMult() { return Math.min(5, 1 + 0.5 * (this.combo.count - 1)); }

  update(dt, inp) {
    this.time += dt;
    if (this.railCooldown > 0) this.railCooldown -= dt;
    switch (this.mode) {
      case 'ground': this._ground(dt, inp); break;
      case 'air': this._air(dt, inp); break;
      case 'rail': this._rail(dt, inp); break;
      case 'bail': this._bail(dt); break;
    }
    if (this.combo.count > 0 && this.mode === 'ground') {
      this.combo.timer -= dt;
      if (this.combo.timer <= 0) this.bank();
    }
    if (this.mode !== 'bail') {
      const sp = this.vel.length();
      if (sp > this.stats.topSpeed) this.stats.topSpeed = sp;
      const p = this.pos;
      if (this.world.treeHit(p.x, p.z, p.y)) this.bail('Hit a tree');
      else if (Math.abs(p.x) > this.world.park.halfW + 75) this.bail('Out of bounds');
    }
    if (!this.finished && this.pos.z >= this.world.park.length && this.mode === 'ground') {
      this.finished = true;
      this.bank();
      this.ev.onFinish && this.ev.onFinish();
    }

    // render helpers
    const targetUp = this.mode === 'ground' ? this.n : WORLD_UP;
    this.upOff.lerp(targetUp, 1 - Math.exp(-10 * dt)).normalize();
    if (this.mode === 'air') this.viewQuat.copy(this.quat);
    else this.viewQuat.slerp(this.quat, 1 - Math.exp(-(this.mode === 'bail' ? 30 : 16) * dt));
    this.com.copy(this.pos).addScaledVector(this.upOff, 0.95);

    let c;
    if (this.mode === 'air') c = this.grab ? 1 : 0.5;
    else if (this.mode === 'rail') c = 0.42;
    else if (this.mode === 'bail') c = 0.6;
    else c = Math.max(this.charge * 0.95, inp.tuck && !this.finished ? 0.72 : 0.18, this.absorb);
    this.crouch += (c - this.crouch) * (1 - Math.exp(-12 * dt));
    this.absorb = Math.max(0, this.absorb - dt * 2.2);
  }

  _groundQuat(n) {
    _f.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    _f.addScaledVector(n, -_f.dot(n)).normalize();
    _s.crossVectors(n, _f).normalize();
    _m.makeBasis(_s, n, _f);
    this.quat.setFromRotationMatrix(_m);
    if (this.lean) { _q.setFromAxisAngle(AX_Z, this.lean); this.quat.multiply(_q); }
  }

  // ---------------------------------------------------------------- ground
  _ground(dt, inp) {
    const w = this.world, p = this.pos, v = this.vel, fin = this.finished;
    const steer = fin ? 0 : inp.steer, brake = fin ? 1 : inp.brake ? 1 : 0, tuck = fin ? 0 : inp.tuck, jump = fin ? false : inp.jump;
    const n = w.normal(p.x, p.z, this.n);
    _f.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    _f.addScaledVector(n, -_f.dot(n)).normalize();
    _s.crossVectors(n, _f).normalize();
    _g.set(0, -G, 0).addScaledVector(n, G * n.y);
    v.addScaledVector(_g, dt);
    let vf = v.dot(_f), vs = v.dot(_s);
    if (vf < -0.6) this.switch = true; else if (vf > 0.6) this.switch = false;
    const speed = Math.hypot(vf, vs);
    const dir = this.switch ? -1 : 1;
    const turnRate = brake ? 2.6 : 1.45 + 2.1 / (1 + speed * 0.12);
    this.heading += steer * turnRate * dt; // left always turns left relative to travel, forwards or switch
    this.lean += (-steer * dir * Math.min(1, speed / 8) * 0.42 - this.lean) * (1 - Math.exp(-8 * dt));

    // edges bite: sideways slip is redirected along the skis (carving) with a little
    // loss, or scrubbed off entirely when braking. Turning can never add energy.
    const grip = brake ? 3.2 : 7.5;
    const lost = vs * (1 - Math.exp(-grip * dt));
    vs -= lost;
    if (!brake) {
      const keep = Math.max(0, speed - Math.abs(lost) * 0.4);
      vf = (vf >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, keep * keep - vs * vs));
    }
    const cd = (tuck ? 0.0029 : 0.0045) * (1 - 0.25 * this.gear.speed / 100);
    const decel = cd * speed * speed + 0.022 * G * n.y + brake * 8 + (fin ? 3 : 0);
    vf = Math.sign(vf) * Math.max(0, Math.abs(vf) - decel * dt);
    v.copy(_f).multiplyScalar(vf).addScaledVector(_s, vs);
    this.spraying = (brake && speed > 3) || Math.abs(lost) > 0.02 ? Math.min(1, speed / 12) : 0;

    // pop: hold to load, release to jump
    if (jump) this.charge = Math.min(1, this.charge + dt / 0.45);
    else if (this.charge > 0) {
      const c = this.charge;
      this.charge = 0;
      v.addScaledVector(n, (3.0 + 3.2 * c) * (1 + 0.35 * this.gear.pop / 100));
      this._takeoff('pop');
      p.addScaledVector(v, dt);
      return;
    }

    p.addScaledVector(v, dt);
    const h = w.height(p.x, p.z);
    if (p.y - h > 0.12) { this._takeoff('lip'); return; }
    if (h - p.y > 0.75) { p.y = h; this.bail('Hit the side of a feature'); return; }
    p.y = h;
    const n2 = w.normal(p.x, p.z, _t);
    const sp = v.length();
    v.addScaledVector(n2, -v.dot(n2));
    const l = v.length();
    if (l > 1e-4) v.multiplyScalar(sp / l);
    this.n.copy(n2);
    this._groundQuat(n2);

    this.safeTimer += dt;
    if (this.safeTimer > 0.5) {
      this.safeTimer = 0;
      if (w.extra(p.x, p.z) === 0 && speed > 2 && !fin && Math.abs(p.x) < w.park.halfW) {
        this.safeHist.push({ x: p.x, z: p.z, heading: Math.atan2(v.x, v.z), speed });
        if (this.safeHist.length > 80) this.safeHist.shift();
      }
    }
  }

  _takeoff(type) {
    this.mode = 'air';
    this.airTime = 0;
    this.takeoffType = type;
    this.yaw = this.heading;
    _f.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    this.flip = Math.atan2(this.n.dot(_f), this.n.y);
    this.spinRate = 0; this.flipRate = 0;
    this.spinAccum = 0; this.flipAccum = 0;
    this.grabTimes = [0, 0, 0];
    this.grab = 0;
    this.switchTakeoff = this.switch;
    this.flipLock = true;
    this.lean = 0;
    this.spraying = 0;
    _e.set(this.flip, this.yaw, 0, 'YXZ');
    this.quat.setFromEuler(_e);
    this.ev.onTakeoff && this.ev.onTakeoff(type);
  }

  // ---------------------------------------------------------------- air
  _air(dt, inp) {
    const w = this.world, p = this.pos, v = this.vel;
    this.airTime += dt;
    this.stats.airtime += dt;
    // late pop off a lip
    if (this.charge > 0 && !inp.jump) {
      if (this.airTime < 0.2 && this.takeoffType === 'lip') v.y += (1.4 + 2.2 * this.charge) * (1 + 0.35 * this.gear.pop / 100);
      this.charge = 0;
    }

    v.y -= G * dt;
    const sp = v.length();
    v.multiplyScalar(1 - 0.0016 * sp * dt);
    p.addScaledVector(v, dt);

    let flipIn = inp.flip * (this.settings.invertFlip ? -1 : 1);
    if (this.flipLock) { if (!inp.flip) this.flipLock = false; flipIn = 0; }
    const grabbing = inp.grab > 0;
    if (grabbing) { this.grab = inp.grab; this.grabTimes[inp.grab - 1] += dt; } else this.grab = 0;
    const gs = 1 + 0.3 * this.gear.spin / 100, gf = 1 + 0.3 * this.gear.flip / 100;
    const spinMax = (grabbing ? 5.6 : 7.2) * gs, flipMax = (grabbing ? 4.6 : 5.8) * gf;
    let target;
    if (inp.steer) target = clamp(inp.steer, -1, 1) * spinMax;
    else {
      const vyaw = Math.atan2(v.x, v.z);
      let d = wrapPi(this.yaw - vyaw);
      if (d > Math.PI / 2) d -= Math.PI; else if (d < -Math.PI / 2) d += Math.PI;
      target = clamp(-d * 5, -5.5, 5.5);
    }
    this.spinRate += (target - this.spinRate) * (1 - Math.exp(-9 * dt));
    if (flipIn) target = flipIn * flipMax;
    else {
      const d = this.flip - Math.round(this.flip / TAU) * TAU;
      target = clamp(-d * 4.5, -5.5, 5.5);
    }
    this.flipRate += (target - this.flipRate) * (1 - Math.exp(-9 * dt));
    this.yaw += this.spinRate * dt; this.spinAccum += this.spinRate * dt;
    this.flip += this.flipRate * dt; this.flipAccum += this.flipRate * dt;
    _e.set(this.flip, this.yaw, 0, 'YXZ');
    this.quat.setFromEuler(_e);

    // rails
    if (this.railCooldown <= 0) {
      for (const r of w.rails) {
        if (p.z < r.z0 || p.z > r.z1 - 0.4) continue;
        if (Math.abs(p.x - r.x) > r.hw + 0.3) continue;
        const ry = r.y0 + ((r.y1 - r.y0) * (p.z - r.z0)) / (r.z1 - r.z0);
        const dy = p.y - ry;
        if (dy < -0.45 || dy > 0.2 || v.y > 3 || v.z < 1) continue;
        _u.set(0, 1, 0).applyQuaternion(this.quat);
        if (_u.y < 0.5) { this.bail('Slammed the rail'); return; }
        this._catchRail(r, ry);
        return;
      }
    }

    const h = w.height(p.x, p.z);
    if (p.y <= h) { p.y = h; this._land(); }
  }

  _land() {
    const w = this.world, p = this.pos, v = this.vel;
    const n = w.normal(p.x, p.z, this.n);
    const up = _u.set(0, 1, 0).applyQuaternion(this.quat);
    const upDot = up.dot(n);
    const vn = v.dot(n), impact = -vn;
    v.addScaledVector(n, -vn);
    const vt = v.length();
    const fwd = _f.set(0, 0, 1).applyQuaternion(this.quat);
    fwd.addScaledVector(n, -fwd.dot(n));
    let align = 1;
    const fl = fwd.length();
    if (fl < 1e-3) align = 0;
    else { fwd.divideScalar(fl); if (vt > 1.5) align = Math.abs(fwd.dot(v) / vt); }
    this.charge = 0;
    const st = this.gear.stability / 100;
    if (impact > 19 + 8 * st) { this.bail('Flat landing'); return; }
    let quality;
    if (upDot > 0.8 - 0.12 * st && align > 0.86 - 0.14 * st) quality = 'clean';
    else if (upDot > 0.5 - 0.15 * st && align > 0.55 - 0.15 * st) quality = 'sketchy';
    else { this.bail(upDot <= 0.5 ? (Math.abs(this.flipAccum) > 1 ? 'Under-rotated' : 'Landed off balance') : 'Caught an edge'); return; }
    if (vt > 1.5) {
      const back = fwd.dot(v) < 0;
      const vy = Math.atan2(v.x, v.z);
      this.heading = back ? vy + Math.PI : vy;
      this.switch = back;
    } else this.heading = this.yaw;
    if (quality === 'sketchy') v.multiplyScalar(0.8);
    this.mode = 'ground';
    this.absorb = Math.min(1, 0.3 + impact / 10);
    this.grab = 0; this.lean = 0;
    this._groundQuat(n);
    if (this.airTime > this.stats.bestAir) this.stats.bestAir = this.airTime;
    this._scoreAir(quality);
    this.ev.onLand && this.ev.onLand(quality, impact);
  }

  _scoreAir(q) {
    const air = this.airTime;
    const spin = (Math.abs(this.spinAccum) * 180) / Math.PI;
    const spinDeg = Math.round(spin / 180) * 180;
    const flips = Math.round(Math.abs(this.flipAccum) / TAU);
    const flipDir = Math.sign(this.flipAccum);
    let gi = -1, gt = 0;
    this.grabTimes.forEach((t, i) => { if (t > gt) { gt = t; gi = i; } });
    const grabName = gt > 0.22 ? GRAB_NAMES[this.sport][gi] : '';
    const pre = MULT[Math.min(flips, 5)];
    let name = '';
    if (flips > 0 && spinDeg >= 360) {
      if (flipDir < 0) name = flips === 1 && spinDeg <= 540 ? `Rodeo ${spinDeg}` : `${pre}Cork ${spinDeg}`;
      else name = `${pre}Misty ${spinDeg}`;
    } else if (flips > 0) name = `${pre}${flipDir < 0 ? 'Backflip' : 'Frontflip'}`;
    else if (spinDeg >= 180) name = `${spinDeg}`;
    if (grabName) name = name ? `${name} ${grabName}` : grabName;
    if (!name) { if (air > 0.9) name = 'Straight Air'; else return; }
    if (this.switchTakeoff) name = 'Switch ' + name;
    let pts = spinDeg * 1.3 + flips * 500 + (flips && spinDeg >= 360 ? 250 : 0) + Math.min(gt, 1.5) * 260 + air * 70;
    if (this.switchTakeoff) pts *= 1.2;
    if (q === 'sketchy') pts *= 0.55;
    pts = Math.max(25, Math.round(pts / 5) * 5);
    this.stats.tricks++;
    this._addTrick(name, pts, q);
  }

  _addTrick(name, pts, q) {
    const c = this.combo;
    c.count++; c.pot += pts; c.timer = 3.2; c.list.push(name);
    if (!this.stats.best || pts > this.stats.best.pts) this.stats.best = { name, pts };
    this.ev.onTrick && this.ev.onTrick(name, pts, q, this.comboMult());
  }

  bank() {
    const c = this.combo;
    if (!c.count) return;
    const mult = this.comboMult();
    const total = Math.round(c.pot * mult);
    this.score += total;
    this.ev.onBank && this.ev.onBank(total, mult, c.count);
    this.combo = { count: 0, pot: 0, timer: 0, list: [] };
  }

  // ---------------------------------------------------------------- rails
  _catchRail(r, ry) {
    this.mode = 'rail';
    this.rail = r;
    this.railDist = 0;
    this.railDir.set(0, r.y1 - r.y0, r.z1 - r.z0).normalize();
    this.railSpeed = Math.max(2.5, this.vel.dot(this.railDir));
    const d = Math.abs(wrapPi(this.yaw));
    this.railSideways = d > Math.PI / 4 && d < (3 * Math.PI) / 4;
    const snap = Math.round(this.yaw / (Math.PI / 2)) * (Math.PI / 2);
    this.yaw = snap; this.railYaw = snap;
    this.railSwitch = !this.railSideways && Math.cos(snap) < 0;
    this.grab = 0; this.flip = 0; this.charge = 0;
    this.pos.y = ry;
    this.ev.onRail && this.ev.onRail(true);
  }

  _rail(dt, inp) {
    const r = this.rail, dir = this.railDir, p = this.pos;
    this.railSpeed += (-G * dir.y - 0.05 * G * (1 - 0.6 * this.gear.grind / 100) - 0.002 * this.railSpeed * this.railSpeed) * dt;
    if (this.railSpeed < 0.8) { this._leaveRail(false); return; }
    const ds = this.railSpeed * dt;
    p.z += dir.z * ds;
    p.y += dir.y * ds;
    p.x += (r.x - p.x) * Math.min(1, 15 * dt);
    this.vel.copy(dir).multiplyScalar(this.railSpeed);
    this.railDist += ds;
    this.lean = Math.sin(this.time * 7) * 0.07 + inp.steer * 0.12;
    _q.setFromAxisAngle(AX_X, Math.atan2(-dir.y, dir.z));
    _e.set(0, this.railYaw, this.lean, 'YXZ');
    _q2.setFromEuler(_e);
    this.quat.copy(_q).multiply(_q2);
    if (inp.jumpPressed) { this._leaveRail(true); return; }
    if (p.z >= r.z1) this._leaveRail(false);
  }

  _endRail() {
    const d = this.railDist;
    this.railCooldown = 0.35;
    this.ev.onRail && this.ev.onRail(false);
    if (d < 0.8) return;
    const board = this.sport === 'board';
    let name = board ? (this.railSideways ? 'Boardslide' : '50-50') : this.railSideways ? 'Rail Slide' : 'Straight Slide';
    if (this.railSwitch) name = 'Switch ' + name;
    if (this.rail.kind === 'box') name += ' (Box)';
    const pts = Math.round(((120 + d * 45) * (this.railSideways ? 1.25 : 1) * (1 + 0.5 * this.gear.grind / 100)) / 5) * 5;
    this.stats.rails++;
    this.stats.railDist += d;
    this._addTrick(name, pts, 'clean');
  }

  _leaveRail(pop) {
    this._endRail();
    this.mode = 'air';
    this.airTime = 0;
    this.takeoffType = 'rail';
    this.yaw = this.railYaw; this.heading = this.railYaw;
    this.flip = 0; this.spinRate = 0; this.flipRate = 0; this.spinAccum = 0; this.flipAccum = 0;
    this.grabTimes = [0, 0, 0];
    this.switchTakeoff = this.railSwitch;
    this.flipLock = true;
    if (pop) this.vel.y += 4.3;
    this.pos.y += 0.02;
  }

  // ---------------------------------------------------------------- bail
  bail(reason) {
    if (this.mode === 'bail') return;
    if (this.mode === 'rail') this.ev.onRail && this.ev.onRail(false);
    this.mode = 'bail';
    this.bailT = 0;
    this.bailZ = this.pos.z;
    this.stats.bails++;
    const lost = this.combo.pot;
    this.combo = { count: 0, pot: 0, timer: 0, list: [] };
    this.tumble.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 12);
    this.grab = 0; this.charge = 0; this.spraying = 0;
    this.ev.onBail && this.ev.onBail(reason, lost);
  }

  _bail(dt) {
    const w = this.world, p = this.pos, v = this.vel;
    this.bailT += dt;
    v.y -= G * dt;
    p.addScaledVector(v, dt);
    const h = w.height(p.x, p.z);
    if (p.y < h) {
      p.y = h;
      if (v.y < 0) v.y = -v.y * 0.2;
      v.multiplyScalar(Math.exp(-2.6 * dt));
      this.tumble.multiplyScalar(Math.exp(-2.2 * dt));
    }
    _e.set(this.tumble.x * dt, this.tumble.y * dt, this.tumble.z * dt, 'XYZ');
    _q.setFromEuler(_e);
    this.quat.multiply(_q);
    if (this.bailT > 1.7) {
      // respawn a little way back up the hill so there's room to get set for the feature
      const H = this.safeHist, bz = this.bailZ;
      let s = null;
      for (let i = H.length - 1; i >= 0; i--) if (H[i].z < bz - 22) { s = H[i]; break; }
      if (!s) s = H[0] || { x: this.lastSafe.pos.x, z: this.lastSafe.pos.z, heading: this.lastSafe.heading, speed: 6 };
      const cut = H.indexOf(s);
      if (cut >= 0) H.length = cut + 1;
      this.spawn(s.x, s.z, s.heading, Math.max(6, Math.min(s.speed, 16)));
      this.ev.onRespawn && this.ev.onRespawn();
    }
  }
}
