import * as THREE from 'three';

// Rider physics, tricks and scoring.
// Units are metres, seconds and m/s. Downhill is +z.

const G = 9.81, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const _f = new THREE.Vector3(), _s = new THREE.Vector3(), _g = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4();
const WORLD_UP = new THREE.Vector3(0, 1, 0), AX_X = new THREE.Vector3(1, 0, 0), AX_Z = new THREE.Vector3(0, 0, 1);

export const GRAB_NAMES = {
  ski: ['Mute', 'Safety', 'Japan', 'Tail', 'Blunt', 'Truck Driver'],
  board: ['Indy', 'Melon', 'Method', 'Nose', 'Tail', 'Stalefish'],
};
const MULT = ['', '', 'Double ', 'Triple ', 'Quad ', 'Quint '];

// Physical constants (a 75 kg rider)
const DRAG_STAND = 0.0031;   // 0.5·ρ·CdA / m, riding position
const DRAG_CROUCH = 0.0024;   // knees bent
const DRAG_TUCK = 0.0009;    // full tuck
const MU_SNOW = 0.033;       // waxed base on groomed snow
const TOP_SPEED = 49.17;     // 110 mph (177 km/h)
const MU_SKID = 0.8;         // sliding sideways on the edges
const MAX_LAT_G = 1.6;       // how hard a carve can pull before the edge lets go

export class Player {
  constructor(world, sport, ev = {}) {
    this.world = world;
    this.sport = sport;
    this.ev = ev;
    this.settings = { invertFlip: false, assist: true, realisticAir: true };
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
    this.grabTimes = [0, 0, 0, 0, 0, 0];
    this.resetRun(0, world.startZ, 0);
  }

  resetRun(x, z, heading) {
    this.score = 0;
    this.combo = { count: 0, pot: 0, timer: 0, list: [] };
    this.stats = { airtime: 0, bestAir: 0, topSpeed: 0, best: null, tricks: 0, bails: 0, rails: 0, railDist: 0, butters: 0, bestHeight: 0 };
    this.repeats = {};
    this.finished = false;
    this.time = 0;
    this.safeHist = [];
    this.spawn(x, z, heading, 3);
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
    this.charge = 0; this.crouch = 0.2; this.absorb = 0; this.lean = 0; this.grab = 0; this.grab2 = 0;
    this.railCooldown = 0; this.safeTimer = 0; this.airTime = 0; this.spraying = 0; this.spinRate = 0; this.flipRate = 0; this.rollRate = 0;
    this.butter = null; this.tweak = 0; this.shifty = 0; this.edge = 0; this.skating = 0; this.carving = 0; this.omega = 0; this.plantT = 9; this.plantSide = 0; this.lastTurn = 0;
    this.world.normal(x, z, this.n);
    this.upOff.copy(this.n);
    this._groundQuat(this.n);
    this.viewQuat.copy(this.quat);
    this.com.copy(this.pos).addScaledVector(this.upOff, 0.95);
  }

  get speed() { return this.vel.length(); }
  comboMult() { return Math.min(5, 1 + 0.25 * (this.combo.count - 1)); }
  get context() { return this.mode === 'ground' && this.butter ? 'butter' : this.mode; }

  update(dt, inp) {
    this.time += dt;
    if (this.railCooldown > 0) this.railCooldown -= dt;
    switch (this.mode) {
      case 'ground': this._ground(dt, inp); break;
      case 'air': this._air(dt, inp); break;
      case 'rail': this._rail(dt, inp); break;
      case 'bail': this._bail(dt); break;
    }
    if (this.combo.count > 0 && this.mode === 'ground' && !this.butter) {
      this.combo.timer -= dt;
      if (this.combo.timer <= 0) this.bank();
    }
    if (this.mode !== 'bail') {
      const sp = this.vel.length();
      if (sp > this.stats.topSpeed) this.stats.topSpeed = sp;
      const p = this.pos;
      if (this.world.treeHit(p.x, p.z, p.y)) this.bail('Hit a tree');
      else if (Math.abs(p.x - this.world.cx(p.z)) > this.world.park.halfW + 75) this.bail('Out of bounds');
    }
    if (!this.finished && this.pos.z >= this.world.park.length && this.mode === 'ground') {
      if (this.butter) this._endButter(true);
      this.finished = true;
      this.bank();
      this.ev.onFinish && this.ev.onFinish();
    }

    const targetUp = this.mode === 'ground' ? this.n : WORLD_UP;
    this.upOff.lerp(targetUp, 1 - Math.exp(-10 * dt)).normalize();
    if (this.mode === 'air') this.viewQuat.copy(this.quat);
    else this.viewQuat.slerp(this.quat, 1 - Math.exp(-(this.mode === 'bail' ? 30 : 16) * dt));
    this.com.copy(this.pos).addScaledVector(this.upOff, 0.95);

    let c;
    if (this.mode === 'air') c = this.grab ? 1 : 0.5;
    else if (this.mode === 'rail') c = 0.42;
    else if (this.mode === 'bail') c = 0.6;
    else c = Math.max(this.charge * 0.95, inp.tuck && !this.finished && !this.skating ? 0.78 : 0.3 + this.carving * 0.3, this.absorb, this.butter ? 0.35 : 0);
    this.crouch += (c - this.crouch) * (1 - Math.exp(-12 * dt));
    this.absorb = Math.max(0, this.absorb - dt * 2.2);
  }

  _groundQuat(n) {
    const yaw = this.heading + (this.butter ? this.butter.yaw : 0);
    _f.set(Math.sin(yaw), 0, Math.cos(yaw));
    _f.addScaledVector(n, -_f.dot(n)).normalize();
    _s.crossVectors(n, _f).normalize();
    _m.makeBasis(_s, n, _f);
    this.quat.setFromRotationMatrix(_m);
    if (this.lean) { _q.setFromAxisAngle(AX_Z, this.lean); this.quat.multiply(_q); }
    if (this.butter) { _q.setFromAxisAngle(AX_X, this.butter.nose ? 0.28 : -0.28); this.quat.multiply(_q); }
  }

  // ---------------------------------------------------------------- ground
  _ground(dt, inp) {
    const w = this.world, p = this.pos, v = this.vel, fin = this.finished;
    const steer = fin ? 0 : inp.steer;
    const brake = fin || inp.brake;
    const tuck = !fin && inp.tuck;
    const jump = !fin && inp.jump;
    const skid = !fin && (inp.skid || brake);
    const roll = fin ? 0 : inp.roll || 0;
    const n = w.normal(p.x, p.z, this.n);
    _f.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    _f.addScaledVector(n, -_f.dot(n)).normalize();
    _s.crossVectors(n, _f).normalize();
    _g.set(0, -G, 0).addScaledVector(n, G * n.y);
    v.addScaledVector(_g, dt);
    let vf = v.dot(_f), vs = v.dot(_s);
    if (vf < -0.6) this.switch = true; else if (vf > 0.6) this.switch = false;
    const speed = Math.hypot(vf, vs);
    const gSp = this.gear.speed / 100, gSt = this.gear.stability / 100;

    // butters: press the nose (Q) or tail (E) and pivot with A / D
    if (!this.butter && roll && speed > 2.5 && !skid) this.butter = { nose: roll < 0, yaw: 0, t: 0 };
    if (this.butter) {
      this.butter.t += dt;
      this.butter.yaw += steer * 3.3 * dt;
      if (!roll && !jump && this.charge === 0) { if (this._endButter()) return; }
    }

    // steering
    let omega = 0;
    this.carving = 0;
    if (this.butter) omega = 0;
    else if (skid) {
      // skid / hockey stop: swing the skis across the fall line, but no further than sideways
      omega = steer * (speed > 1 ? (brake && !inp.skid ? 2.2 : 3.4) : 1.5);
      if (speed > 1 && steer) {
        const base = Math.atan2(v.x, v.z) + (this.switch ? Math.PI : 0);
        const rel = wrapPi(this.heading - base);
        omega = clamp((Math.sign(steer) * 1.5 - rel) * 7, -3.4, 3.4);
      }
    }
    else if (steer) {
      // carved turn: radius from the ski's sidecut and edge angle, limited by grip (lateral g)
      const sidecut = this.sport === 'ski' ? 15 : 8;
      const edge = Math.abs(steer) * (tuck ? 0.55 : 1.15);
      const R = Math.max(4.5, sidecut * Math.cos(edge));
      const maxLat = (MAX_LAT_G + 0.5 * gSt) * G;
      const carve = Math.min(speed / R, speed > 0.5 ? maxLat / speed : 99) * Math.min(1, edge / 0.6);
      const pivot = Math.max(0, 2.3 * (1 - speed / 7));
      omega = Math.sign(steer) * Math.min(3.2, Math.max(carve, pivot * Math.abs(steer)));
      this.carving = Math.min(1, Math.abs(omega * speed) / (maxLat * 0.8));
    }
    this.heading += omega * dt;
    this.omega = omega;
    // pole plant at the start of each new turn
    this.plantT = (this.plantT || 0) + dt;
    const turnDir = Math.abs(omega) > 0.25 && speed > 3 && !skid ? Math.sign(omega) : 0;
    if (turnDir && turnDir !== this.lastTurn && this.plantT > 0.45) { this.plantSide = turnDir; this.plantT = 0; }
    if (turnDir) this.lastTurn = turnDir;
    const latG = clamp((omega * speed) / G, -1.4, 1.4);
    const leanTarget = skid ? -steer * 0.25 * (this.switch ? -1 : 1) : -Math.atan(latG) * (this.switch ? -1 : 1);
    this.lean += (leanTarget - this.lean) * (1 - Math.exp(-8 * dt));
    this.edge = Math.abs(latG);

    // edges: carving keeps your speed, skidding scrubs it
    const grip = this.butter ? 3 : skid ? 2.4 : 14;
    const lost = vs * (1 - Math.exp(-grip * dt));
    vs -= lost;
    if (!skid && !this.butter) {
      const keep = Math.max(0, speed - Math.abs(lost) * 0.12);
      vf = (vf >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, keep * keep - vs * vs));
    }
    const drag = (tuck && !this.skating ? DRAG_TUCK : this.crouch > 0.4 ? DRAG_CROUCH : DRAG_STAND) * (1 - 0.22 * gSp);
    let decel = drag * speed * speed + MU_SNOW * (1 - 0.25 * gSp) * G * n.y + 0.035 * G * this.carving;
    if (skid) {
      const slip = speed > 0.3 ? Math.abs(vs) / speed : 0;
      decel += MU_SKID * G * Math.max(slip, 0.12);
      if (brake && Math.abs(steer) < 0.2) decel += 3.2; // snowplough / heelside slide
    }
    if (this.butter) decel += 0.8;
    if (fin) decel += 3;
    vf = Math.sign(vf) * Math.max(0, Math.abs(vf) - decel * dt);
    // skating / poling from a standstill
    this.skating = 0;
    if (tuck && !skid && Math.abs(vf) < 5 && !fin) { vf += (vf >= 0 ? 1 : -1) * 1.8 * dt * (1 - Math.abs(vf) / 5); this.skating = 1; }
    v.copy(_f).multiplyScalar(vf).addScaledVector(_s, vs);
    const vl = v.length();
    if (vl > TOP_SPEED) v.multiplyScalar(TOP_SPEED / vl);
    this.spraying = (skid && speed > 3) ? Math.min(1, speed / 12) : this.carving > 0.5 ? this.carving * 0.6 : 0;

    // pop: hold to load, release to jump
    if (jump) this.charge = Math.min(1, this.charge + dt / 0.45);
    else if (this.charge > 0) {
      const c = this.charge;
      this.charge = 0;
      v.addScaledVector(n, (2.8 + 3.0 * c) * (1 + 0.35 * this.gear.pop / 100));
      this._takeoff('pop', steer);
      this.popCharge = c;
      p.addScaledVector(v, dt);
      return;
    }

    p.addScaledVector(v, dt);
    const h = w.height(p.x, p.z);
    if (p.y - h > 0.12) { const c = this.charge; this._takeoff('lip', steer); this.popCharge = c * 0.6; return; }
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
      if (w.extra(p.x, p.z) === 0 && speed > 2 && !fin && Math.abs(p.x - w.cx(p.z)) < w.park.halfW) {
        this.safeHist.push({ x: p.x, z: p.z, heading: Math.atan2(v.x, v.z), speed });
        if (this.safeHist.length > 80) this.safeHist.shift();
      }
    }
  }

  // returns true if the butter ended in a bail
  _endButter(force = false) {
    const b = this.butter;
    this.butter = null;
    const k = Math.round(b.yaw / Math.PI), res = b.yaw - k * Math.PI;
    if (Math.abs(res) < 0.6 || force) {
      this.heading += k * Math.PI;
      const deg = Math.abs(k) * 180;
      if ((b.t > 0.25 || deg) && this.stats.butters < 4) {
        this.stats.butters++;
        const name = `${b.nose ? 'Nose' : 'Tail'} Butter${deg ? ' ' + deg : ''}`;
        this._addTrick(name, deg >= 360 ? 800 : deg >= 180 ? 400 : 200, 'clean');
      }
      return false;
    }
    if (this.speed > 8) { this.bail('Caught an edge'); return true; }
    this.heading += b.yaw;
    return false;
  }

  _takeoff(type, steer = 0) {
    this.mode = 'air';
    this.airTime = 0;
    this.takeoffType = type;
    const b = this.butter;
    this.yaw = this.heading + (b ? b.yaw : 0);
    this.nollie = !!(b && b.nose && type === 'pop');
    this.butter = null;
    _f.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    this.flip = Math.atan2(this.n.dot(_f), this.n.y);
    this.roll = 0;
    // pre-wind: steering into the pop starts the spin
    this.spinRate = steer * 2.6; this.flipRate = 0; this.rollRate = 0;
    this.spinAccum = b ? b.yaw : 0; this.flipAccum = 0; this.rollAccum = 0;
    this.grabTimes = [0, 0, 0, 0, 0, 0];
    this.grabSeq = []; this.grab = 0; this.grab2 = 0;
    this.doubleGrab = 0; this.tweakTime = 0; this.shiftyTime = 0; this.tweak = 0; this.shifty = 0;
    this.switchTakeoff = this.switch;
    this.popCharge = 0; this.takeoffY = this.pos.y; this.maxH = 0;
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
    if (this.charge > 0 && !inp.jump) {
      if (this.airTime < 0.2 && this.takeoffType === 'lip') { v.y += (1.3 + 2.0 * this.charge) * (1 + 0.35 * this.gear.pop / 100); this.popCharge = this.charge; }
      this.charge = 0;
    }

    v.y -= G * dt;
    const sp = v.length();
    v.multiplyScalar(1 - (this.grab ? DRAG_CROUCH : DRAG_STAND) * sp * dt);
    p.addScaledVector(v, dt);
    this.maxH = Math.max(this.maxH || 0, p.y - (this.takeoffY ?? p.y));

    let flipIn = (inp.flip || 0) * (this.settings.invertFlip ? -1 : 1);
    let rollIn = inp.roll || 0;
    if (this.flipLock) { if (!inp.flip) this.flipLock = false; flipIn = 0; }

    // grabs
    const g1 = inp.grab || 0, g2 = inp.grab2 || 0;
    if (g1) {
      this.grabTimes[g1 - 1] += dt;
      if (!this.grabSeq.length || this.grabSeq[this.grabSeq.length - 1] !== g1) this.grabSeq.push(g1);
      if (g2) { this.doubleGrab += dt; this.grabTimes[g2 - 1] += dt; }
      if (inp.tweak) this.tweakTime += dt;
    } else if (inp.tweak) this.shiftyTime += dt;
    this.grab = g1; this.grab2 = g2;
    this.tweak += ((g1 && inp.tweak ? 1 : 0) - this.tweak) * (1 - Math.exp(-10 * dt));
    this.shifty += ((!g1 && inp.tweak ? 1 : 0) - this.shifty) * (1 - Math.exp(-10 * dt));

    // rotation: you get full control right after takeoff, less once you're committed
    const authority = this.settings.realisticAir ? (this.airTime < 0.35 ? 1 : 0.45) : 1;
    const gs = 1 + 0.3 * this.gear.spin / 100, gf = 1 + 0.3 * this.gear.flip / 100;
    const slow = g1 ? 0.8 : 1;
    // a charged pop spins and flips faster; holding Z ("chill") halves rotation speed
    const boost = (1 + 0.35 * (this.popCharge || 0)) * (inp.chill ? 0.5 : 1);
    const spinMax = 7.2 * gs * slow * boost, flipMax = 5.8 * gf * slow * boost, rollMax = 5.2 * gf * slow * boost;
    const k = 1 - Math.exp(-9 * dt * authority);
    const assist = this.settings.assist;
    let target;
    if (inp.steer) target = clamp(inp.steer, -1, 1) * spinMax;
    else if (assist) {
      const vyaw = Math.atan2(v.x, v.z);
      let d = wrapPi(this.yaw - vyaw);
      if (d > Math.PI / 2) d -= Math.PI; else if (d < -Math.PI / 2) d += Math.PI;
      target = clamp(-d * 5, -5.5, 5.5);
    } else target = this.spinRate * 0.985;
    this.spinRate += (target - this.spinRate) * (inp.steer ? k : 1 - Math.exp(-9 * dt));
    const settle = (ang, rate, input, max) => {
      if (input) return rate + (input * max - rate) * k;
      if (assist) { const d = ang - Math.round(ang / TAU) * TAU; return rate + (clamp(-d * 4.5, -5.5, 5.5) - rate) * (1 - Math.exp(-9 * dt)); }
      return rate * 0.99;
    };
    this.flipRate = settle(this.flip, this.flipRate, flipIn, flipMax);
    this.rollRate = settle(this.roll, this.rollRate, rollIn, rollMax);
    this.yaw += this.spinRate * dt; this.spinAccum += this.spinRate * dt;
    this.flip += this.flipRate * dt; this.flipAccum += this.flipRate * dt;
    this.roll += this.rollRate * dt; this.rollAccum += this.rollRate * dt;
    _e.set(this.flip, this.yaw, this.roll, 'YXZ');
    this.quat.setFromEuler(_e);

    // rails
    if (this.railCooldown <= 0) {
      for (const r of w.rails) {
        if (p.z < r.z0 || p.z > r.z1 - 0.4) continue;
        if (Math.abs(p.x - w.railX(r, p.z)) > r.hw + 0.3) continue;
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
    if (p.y <= h) { p.y = h; this._land(inp); }
  }

  _land(inp) {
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
    // knees can soak up about this much speed into the snow before they buckle
    if (impact > 20 + 6 * st) { this.bail('Bottomed out on a flat landing'); return; }
    if (inp.grab && this.airTime > 0.3) { this.bail('Landed still holding the grab'); return; }
    let quality;
    if (upDot > 0.82 - 0.12 * st && align > 0.87 - 0.14 * st) quality = 'clean';
    else if (upDot > 0.55 - 0.15 * st && align > 0.6 - 0.15 * st) quality = 'sketchy';
    else { this.bail(upDot <= 0.55 ? (Math.abs(this.flipAccum) + Math.abs(this.rollAccum) > 1 ? 'Under-rotated' : 'Landed off balance') : 'Caught an edge'); return; }
    if (impact > 16 - 2 * st && quality === 'clean') quality = 'sketchy';
    if (vt > 1.5) {
      const back = fwd.dot(v) < 0;
      const vy = Math.atan2(v.x, v.z);
      this.heading = back ? vy + Math.PI : vy;
      this.switch = back;
    } else this.heading = this.yaw;
    if (quality === 'sketchy') v.multiplyScalar(0.8);
    // a little speed is always lost soaking up the landing
    v.multiplyScalar(Math.max(0.85, 1 - impact * 0.008));
    this.mode = 'ground';
    this.absorb = Math.min(1, 0.3 + impact / 10);
    this.grab = 0; this.grab2 = 0; this.lean = 0; this.tweak = 0; this.shifty = 0;
    this._groundQuat(n);
    if (this.airTime > this.stats.bestAir) this.stats.bestAir = this.airTime;
    const scored = this._scoreAir(quality);
    if (scored && quality === 'clean') this.combo.pot += Math.round(600 + 0.15 * this.combo.pot);
    if (this.maxH > this.stats.bestHeight) this.stats.bestHeight = this.maxH;
    this.ev.onLand && this.ev.onLand(quality, impact);
  }

  _scoreAir(q) {
    const air = this.airTime;
    const spin = (Math.abs(this.spinAccum) * 180) / Math.PI;
    const spinDeg = Math.round(spin / 180) * 180;
    const flips = Math.round(Math.abs(this.flipAccum) / TAU);
    const rolls = Math.round(Math.abs(this.rollAccum) / TAU);
    const back = this.flipAccum < 0;
    const inv = flips + rolls;
    const board = this.sport === 'board';
    const names = GRAB_NAMES[this.sport];
    // grabs
    const held = this.grabTimes.map((t, i) => [t, i]).filter(([t]) => t > 0.2).sort((a, b) => b[0] - a[0]);
    const seq = this.grabSeq.filter((g) => this.grabTimes[g - 1] > 0.2);
    let grabName = '', grabPts = 0;
    if (held.length) {
      const total = held.reduce((a, [t]) => a + Math.min(t, 1.5), 0);
      grabPts = total * 260;
      if (seq.length >= 2) { grabName = seq.slice(0, 3).map((g) => names[g - 1]).join(' to '); grabPts += 150 * (seq.length - 1); }
      else if (this.doubleGrab > 0.25 && held.length >= 2) { grabName = `${names[held[0][1]]} & ${names[held[1][1]]}`; grabPts += 200; }
      else grabName = names[held[0][1]];
      if (this.tweakTime > 0.25) { grabName = 'Tweaked ' + grabName; grabPts *= 1.4; }
    }
    // rotation
    const dirWord = spinDeg >= 180 ? (board ? (this.spinAccum > 0 ? 'Frontside ' : 'Backside ') : (this.spinAccum > 0 ? 'Left ' : 'Right ')) : '';
    let core = '';
    if (rolls > 0 && spinDeg >= 360) core = `${dirWord}${MULT[Math.min(inv, 5)]}Cork ${spinDeg}`;
    else if (flips > 0 && spinDeg >= 360) {
      if (back) core = `${dirWord}${flips === 1 && spinDeg <= 540 ? 'Rodeo' : MULT[Math.min(flips, 5)] + 'Cork'} ${spinDeg}`;
      else core = `${dirWord}${MULT[Math.min(flips, 5)]}${spinDeg >= 720 ? 'Bio' : 'Misty'} ${spinDeg}`;
    } else if (rolls > 0) core = `${MULT[Math.min(inv, 5)]}Side Flip${spinDeg ? ' ' + spinDeg : ''}`;
    else if (flips > 0) core = `${MULT[Math.min(flips, 5)]}${back ? 'Backflip' : 'Frontflip'}${spinDeg ? ' ' + spinDeg : ''}`;
    else if (spinDeg >= 180) core = `${dirWord}${spinDeg}`;
    let name = [core, grabName].filter(Boolean).join(' ');
    // Cork7-style scoring: rotation is worth the most (360 = 2,000, 720 = 8,000, 1080 = 18,000),
    // each inversion adds 15%, plus air time and height
    let pts = 2000 * (spinDeg / 360) ** 2 + 2000 * inv * inv;
    pts *= 1 + 0.15 * inv;
    if (held.length) {
      const hold = Math.min(1, held[0][0]);
      pts = (pts + 300) * (1 + 0.25 * hold);
      if (seq.length >= 2 || (this.doubleGrab > 0.25 && held.length >= 2)) pts *= 1.3;
      if (this.tweakTime > 0.25) pts *= 1.1;
    }
    if (!name && this.shiftyTime > 0.25) { name = 'Shifty'; pts += 500; }
    pts += 180 * air + 48 * Math.max(0, this.maxH || 0);
    if (!name) { if (air > 0.9) name = 'Straight Air'; else return false; }
    if (this.takeoffType === 'rail' && spinDeg >= 180 && !inv) name = name.replace(core, `${core} Out`);
    if (this.nollie) { name = 'Nollie ' + name; pts *= 1.1; }
    if (this.switchTakeoff) { name = 'Switch ' + name; pts *= 1.25; }
    // repeats pay less: 70%, then 45%, then 30%
    const key = core || name;
    const n = this.repeats[key] = (this.repeats[key] || 0) + 1;
    pts *= [1, 0.7, 0.45, 0.3][Math.min(n - 1, 3)];
    if (q === 'sketchy') pts *= 0.5;
    pts = Math.max(50, Math.round(pts / 10) * 10);
    this.stats.tricks++;
    this._addTrick(name, pts, q);
    return true;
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
    this.railDir.set(r.x1 - r.x0, r.y1 - r.y0, r.z1 - r.z0).normalize();
    this.railHead = Math.atan2(r.x1 - r.x0, r.z1 - r.z0);
    this.railSpeed = Math.max(2.5, this.vel.dot(this.railDir));
    const d = wrapPi(this.yaw - this.railHead);
    this.railSideways = Math.abs(d) > Math.PI / 4 && Math.abs(d) < (3 * Math.PI) / 4;
    const rel = Math.round(d / (Math.PI / 2)) * (Math.PI / 2);
    const snap = this.railHead + rel;
    this.railLip = this.railSideways && Math.sin(rel) < 0;
    // how much you spun to get on
    const on = Math.round(Math.abs(this.spinAccum) / (Math.PI / 2)) * 90;
    this.railOn = on >= 270 ? `${on} On ` : '';
    this.yaw = snap; this.railYaw = snap;
    this.railSwitch = !this.railSideways && Math.cos(rel) < 0;
    this.railSwitchStart = this.railSwitch;
    this.grab = 0; this.flip = 0; this.roll = 0; this.charge = 0;
    this.bal = clamp((this.pos.x - this.world.railX(r, this.pos.z)) / (r.hw + 0.3), -1, 1) * 0.35;
    this.balVel = 0;
    this.pressTime = 0; this.pressNose = 0; this.swaps = 0; this.railTime = 0;
    this.pos.y = ry;
    this.ev.onRail && this.ev.onRail(true);
  }

  _rail(dt, inp) {
    const r = this.rail, dir = this.railDir, p = this.pos;
    const gG = this.gear.grind / 100;
    this.railSpeed += (-G * dir.y - 0.05 * G * (1 - 0.6 * gG) - DRAG_CROUCH * this.railSpeed * this.railSpeed) * dt;
    if (this.railSpeed < 0.8) { this._leaveRail(false, 0); return; }
    const ds = this.railSpeed * dt;
    p.z += dir.z * ds;
    p.y += dir.y * ds;
    p.x += dir.x * ds;
    p.x += (this.world.railX(r, p.z) - p.x) * Math.min(1, 15 * dt);
    this.vel.copy(dir).multiplyScalar(this.railSpeed);
    this.railDist += ds;
    this.railTime += dt;
    // balance: an unstable lean you correct with A / D (boxes are easier than rails)
    const wobble = (r.kind === 'box' ? 0.9 : 1.6) * (1 - 0.5 * gG) * (0.5 + this.railSpeed / 14);
    this.balVel += ((Math.random() - 0.5) * 9 * wobble + this.bal * 1.6 - (inp.steer || 0) * 3.4) * dt;
    this.balVel *= Math.exp(-1.6 * dt);
    this.bal += this.balVel * dt;
    if (Math.abs(this.bal) > 1) { this.bail('Lost balance on the rail'); return; }
    // presses and swaps
    const roll = inp.roll || 0;
    if (roll) { this.pressTime += dt; this.pressNose += roll < 0 ? dt : -dt; }
    if (inp.swapPressed) { this.railSwitch = !this.railSwitch; this.railYaw += Math.PI; this.swaps++; this.ev.onRail && this.ev.onRail(true); }
    this.lean = this.bal * 0.45;
    _e.set(Math.atan2(-dir.y, Math.hypot(dir.x, dir.z)) + (roll ? (roll < 0 ? 0.25 : -0.25) : 0), this.railHead, 0, 'YXZ');
    _q.setFromEuler(_e);
    _e.set(0, this.railYaw - this.railHead, this.lean, 'YXZ');
    _q2.setFromEuler(_e);
    this.quat.copy(_q).multiply(_q2);
    if (inp.jumpPressed) { this._leaveRail(true, inp.steer || 0); return; }
    if (p.z >= r.z1) this._leaveRail(false, inp.steer || 0);
  }

  _endRail() {
    const d = this.railDist;
    this.railCooldown = 0.35;
    this.ev.onRail && this.ev.onRail(false);
    if (d < 0.8) return;
    const board = this.sport === 'board';
    let base;
    if (this.pressTime > 0.4 && !this.railSideways) base = this.pressNose > 0 ? 'Nose Press' : 'Tail Press';
    else if (board) base = this.railSideways ? (this.railLip ? 'Lipslide' : 'Boardslide') : '50-50';
    else base = this.railSideways ? 'Rail Slide' : 'Straight Slide';
    let name = this.railOn + base;
    if (this.railSwitchStart && !this.railOn) name = 'Switch ' + name;
    if (this.swaps) name += this.swaps > 1 ? ` · ${this.swaps}× Swap` : ' · Swap';
    if (this.pressTime > 0.4 && this.railSideways) name += ' · Press';
    if (this.rail.kind === 'box') name += ' (Box)';
    // Cork7-style: 1,000 a second on the bar, 600 per swap
    let pts = 1000 * this.railTime * (this.railSideways ? 1.15 : 1) * (1 + 0.5 * this.gear.grind / 100);
    if (this.pressTime > 0.4) pts *= 1.2;
    if (this.railOn) pts += 600;
    pts += this.swaps * 600;
    this.stats.rails++;
    this.stats.railDist += d;
    this._addTrick(name, Math.round(pts / 10) * 10, 'clean');
  }

  _leaveRail(pop, steer) {
    this._endRail();
    this.mode = 'air';
    this.airTime = 0;
    this.takeoffType = 'rail';
    this.yaw = this.railYaw; this.heading = this.railYaw;
    this.flip = 0; this.roll = 0; this.spinRate = pop ? steer * 2.6 : 0; this.flipRate = 0; this.rollRate = 0;
    this.spinAccum = 0; this.flipAccum = 0; this.rollAccum = 0;
    this.grabTimes = [0, 0, 0, 0, 0, 0]; this.grabSeq = []; this.doubleGrab = 0; this.tweakTime = 0; this.shiftyTime = 0;
    this.switchTakeoff = this.railSwitch; this.nollie = false;
    this.flipLock = true;
    this.lean = 0;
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
    this.butter = null;
    this.stats.bails++;
    const lost = this.combo.pot;
    this.combo = { count: 0, pot: 0, timer: 0, list: [] };
    this.tumble.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 12);
    this.grab = 0; this.grab2 = 0; this.charge = 0; this.spraying = 0; this.tweak = 0; this.shifty = 0;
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
