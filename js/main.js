import * as THREE from 'three';
import { PARKS, parkStats } from './parks.js';
import { World } from './world.js';
import { Player, GRAB_NAMES } from './player.js';
import { RiderModel, PALETTE, LOOK_LABELS, buildSkiPair, buildBoard } from './rider.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { Store } from './store.js';
import { Auth, decodeJwt } from './auth.js';
import { createSky } from './sky.js';
import { ITEMS, ITEM, CATS, STATS, STAT_LABEL, gearStats } from './shop.js';
import { GOOGLE_CLIENT_ID } from './config.js';
import { Online, tier, randomCode } from './online.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const fmtTime = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const auth = new Auth();
let store = new Store('guest');
let account = null;
let online = null;
let race = null; // { room, match, ranked, park, startAt, results: Map, sent }
const input = new Input();
const sfx = new Sfx();

// ------------------------------------------------------------------ renderer
const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 9000);
const sky = createSky();
scene.add(sky.mesh);

const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 320 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const sunDir = new THREE.Vector3(0, 1, 0);

function applyQuality() {
  const q = store.data.settings.quality;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
  renderer.shadowMap.enabled = store.data.settings.shadows && q !== 'low';
  const size = q === 'high' ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
}

function applyLighting(p) {
  const L = p.light;
  sunDir.set(...L.sunDir).normalize();
  sun.color.set(L.sunColor); sun.intensity = L.sunInt;
  hemi.color.set(L.hemiSky); hemi.groundColor.set(L.hemiGround); hemi.intensity = L.hemiInt;
  const u = sky.uniforms;
  u.top.value.set(L.skyTop); u.horizon.value.set(L.skyHorizon);
  u.sunDir.value.copy(sunDir); u.sunColor.value.set(L.sunColor);
  u.clouds.value = p.clouds || 0; u.aurora.value = p.aurora ? 1 : 0; u.stars.value = p.stars ? 1 : 0;
  scene.fog = new THREE.FogExp2(new THREE.Color(L.skyHorizon), L.fog);
  renderer.toneMappingExposure = L.exposure;
  snowfall.intensity = L.snow;
}

// ------------------------------------------------------------------ particles
const flake = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
class Spray {
  constructor() {
    this.N = 700;
    this.pos = new Float32Array(this.N * 3).fill(-9999);
    this.vel = new Float32Array(this.N * 3);
    this.life = new Float32Array(this.N);
    this.i = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, map: flake, transparent: true, opacity: 0.9, depthWrite: false }));
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  emit(p, v, n, spread, up) {
    for (let k = 0; k < n; k++) {
      const i = (this.i = (this.i + 1) % this.N);
      this.pos[i * 3] = p.x + (Math.random() - 0.5) * 0.5;
      this.pos[i * 3 + 1] = p.y + 0.05;
      this.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.5;
      this.vel[i * 3] = v.x * 0.4 + (Math.random() - 0.5) * spread;
      this.vel[i * 3 + 1] = up * (0.5 + Math.random());
      this.vel[i * 3 + 2] = v.z * 0.4 + (Math.random() - 0.5) * spread;
      this.life[i] = 0.5 + Math.random() * 0.6;
    }
  }
  update(dt) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; continue; }
      this.vel[i * 3 + 1] -= 6 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
class Snowfall {
  constructor() {
    this.N = 2200; this.intensity = 0; this.t = 0;
    this.pos = new Float32Array(this.N * 3);
    for (let i = 0; i < this.N; i++) { this.pos[i * 3] = (Math.random() - 0.5) * 80; this.pos[i * 3 + 1] = Math.random() * 40; this.pos[i * 3 + 2] = (Math.random() - 0.5) * 80; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, map: flake, transparent: true, opacity: 0.85, depthWrite: false }));
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  update(dt, cam) {
    this.points.visible = this.intensity > 0.01;
    if (!this.points.visible) return;
    this.t += dt;
    const n = Math.floor(this.N * this.intensity);
    this.points.geometry.setDrawRange(0, n);
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      this.pos[k + 1] -= dt * (2 + (i % 5) * 0.3);
      this.pos[k] += Math.sin(this.t * 0.7 + i) * dt * 0.6;
      const rx = this.pos[k] - cam.x, ry = this.pos[k + 1] - cam.y, rz = this.pos[k + 2] - cam.z;
      if (rx > 40) this.pos[k] -= 80; else if (rx < -40) this.pos[k] += 80;
      if (rz > 40) this.pos[k + 2] -= 80; else if (rz < -40) this.pos[k + 2] += 80;
      if (ry < -15) this.pos[k + 1] += 40; else if (ry > 25) this.pos[k + 1] -= 40;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
// swooshes that follow the skis / board through the air
class Trails {
  constructor() {
    this.N = 46;
    this.ribbons = [0, 1].map(() => {
      const pos = new Float32Array(this.N * 2 * 3), col = new Float32Array(this.N * 2 * 4);
      const idx = [];
      for (let i = 0; i < this.N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 4));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.frustumCulled = false;
      scene.add(m);
      return { mesh: m, pos, col, pts: [], tint: new THREE.Color('#ffffff') };
    });
    this.tmp = [];
  }
  setTint(hex) { for (const r of this.ribbons) r.tint.set(hex); }
  update(dt, active, model, fade) {
    if (active) {
      const n = model.trailPoints(this.tmp);
      for (let r = 0; r < 2; r++) {
        const R = this.ribbons[r];
        if (r * 2 + 1 < n) { R.pts.unshift([this.tmp[r * 2], this.tmp[r * 2 + 1]]); if (R.pts.length > this.N) R.pts.pop(); }
        else R.pts.length = 0;
      }
    } else for (const R of this.ribbons) if (R.pts.length) R.pts.pop(), R.pts.length && R.pts.pop();
    for (const R of this.ribbons) {
      const L = R.pts.length;
      R.mesh.visible = L > 1;
      if (L < 2) continue;
      for (let i = 0; i < this.N; i++) {
        const p = R.pts[Math.min(i, L - 1)];
        const a = i < L ? (1 - i / L) ** 1.5 * 0.55 * fade : 0;
        R.pos.set([p[0].x, p[0].y, p[0].z, p[1].x, p[1].y, p[1].z], i * 6);
        R.col.set([R.tint.r, R.tint.g, R.tint.b, a, R.tint.r, R.tint.g, R.tint.b, a * 0.25], i * 8);
      }
      R.mesh.geometry.attributes.position.needsUpdate = true;
      R.mesh.geometry.attributes.color.needsUpdate = true;
    }
  }
  clear() { for (const R of this.ribbons) { R.pts.length = 0; R.mesh.visible = false; } }
}
const spray = new Spray();
const snowfall = new Snowfall();
const trails = new Trails();
// ski / board tracks left in the snow
class Tracks {
  constructor() {
    this.N = 2400;
    this.lines = [0, 1].map(() => {
      const pos = new Float32Array(this.N * 2 * 3), col = new Float32Array(this.N * 2 * 4);
      const idx = [];
      for (let i = 0; i < this.N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 4));
      g.setIndex(idx);
      g.setDrawRange(0, 0);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      m.frustumCulled = false;
      scene.add(m);
      return { mesh: m, pos, col, n: 0, last: null, wasOn: false };
    });
    this.tmp = [];
    this.c = new THREE.Color('#9db2cf');
  }
  clear() { for (const L of this.lines) { L.n = 0; L.last = null; L.wasOn = false; L.mesh.geometry.setDrawRange(0, 0); } }
  update(player, model) {
    const on = player.mode === 'ground';
    const n = model.trailPoints(this.tmp);
    const board = n === 2;
    const width = board ? 0.26 : 0.09;
    for (let k = 0; k < 2; k++) {
      const L = this.lines[k];
      if (board && k === 1) continue;
      if (!on) { if (L.wasOn && L.n) L.col[(L.n - 1) * 8 + 3] = L.col[(L.n - 1) * 8 + 7] = 0; L.wasOn = false; continue; }
      const a = this.tmp[k * 2], b = this.tmp[k * 2 + 1];
      const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
      if (L.last && L.wasOn && Math.hypot(cx - L.last.x, cz - L.last.z) < 0.35) continue;
      let dx = a.z - b.z, dz = -(a.x - b.x);
      const dl = Math.hypot(dx, dz) || 1; dx = (dx / dl) * width / 2; dz = (dz / dl) * width / 2;
      if (L.n >= this.N) { L.pos.copyWithin(0, 600 * 6); L.col.copyWithin(0, 600 * 8); L.n -= 600; }
      const y1 = world.height(cx + dx, cz + dz) + 0.025, y2 = world.height(cx - dx, cz - dz) + 0.025;
      const alpha = L.wasOn ? 0.32 + player.edge * 0.15 : 0;
      L.pos.set([cx + dx, y1, cz + dz, cx - dx, y2, cz - dz], L.n * 6);
      L.col.set([this.c.r, this.c.g, this.c.b, alpha, this.c.r, this.c.g, this.c.b, alpha], L.n * 8);
      L.n++;
      L.last = { x: cx, z: cz };
      L.wasOn = true;
      L.mesh.geometry.setDrawRange(0, Math.max(0, (L.n - 1) * 6));
      L.mesh.geometry.attributes.position.needsUpdate = true;
      L.mesh.geometry.attributes.color.needsUpdate = true;
    }
  }
}
const tracks = new Tracks();

// ------------------------------------------------------------------ game state
let state = 'loading';
let park = PARKS[0];
let sport = 'ski';
let world = null, player = null;
let runTime = 0, acc = 0, recording = [], recNext = 0;
let ghostFrames = null, ghostEnd = 0;
let camMode = 0, menuAngle = 0, gondola = null, finishTimer = 0, finishAt = 0, shake = 0;
const gearDesign = () => ITEM[store.data.equip[sport === 'ski' ? 'ski' : 'board']].design;
const riderModel = new RiderModel(store.data.look, sport);
const ghostModel = new RiderModel(store.data.look, sport, { ghost: true });
ghostModel.root.visible = false;
scene.add(riderModel.root, ghostModel.root);

const camDir = new THREE.Vector3(0, 0, 1), camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

const events = {
  onTrick(name, pts, q) { showTrick(name, pts, q); sfx.ding(q === 'clean' ? 1 : 0.6); },
  onBank(total, mult, count) { sfx.bank(); if (count > 1) centerMsg(`+${fmt(total)}`, 'bank', 1100, `${count} trick combo · ×${mult.toFixed(1)}`); },
  onBail(reason, lost) { sfx.crash(); shake = store.data.settings.shake ? 0.5 : 0; centerMsg('BAIL!', 'bail', 1500, reason + (lost ? ` · combo lost (${fmt(lost)})` : '')); },
  onLand(q, impact) {
    sfx.thump(Math.min(1, impact / 10));
    if (impact > 2) spray.emit(player.pos, player.vel, Math.min(60, impact * 6), 5, 3);
    if (store.data.settings.shake) shake = Math.max(shake, Math.min(0.35, (impact - 5) / 25));
  },
  onTakeoff(type) { if (type === 'pop') sfx.pop(); },
  onRail(on) { sfx.rail(on); },
  onFinish() { finishRun(); },
  onRespawn() { toast('Back on your feet'); trails.clear(); },
};

function loadPark(p) {
  if (world) world.dispose();
  park = p;
  store.data.park = p.id; store.save();
  world = new World(scene, p, { quality: store.data.settings.quality });
  applyLighting(p);
  trails.setTint(p.aurora ? '#b9a6ff' : '#ffffff');
  player = new Player(world, sport, events);
  if (typeof tracks !== 'undefined') tracks.clear();
  applyPlayerSettings();
  buildProgressMarks();
  applyQuality();
}

function applyPlayerSettings() {
  if (!player) return;
  player.sport = sport;
  player.settings.invertFlip = store.data.settings.invertFlip;
  player.settings.assist = store.data.settings.assist !== false;
  player.settings.realisticAir = store.data.settings.realisticAir !== false;
  player.gear = gearStats(store.data.equip, sport);
}

function refreshRider() {
  riderModel.setLook(store.data.look); ghostModel.setLook(store.data.look);
  riderModel.setSport(sport, gearDesign()); ghostModel.setSport(sport, gearDesign());
  applyPlayerSettings();
}

function setSport(s) {
  sport = s;
  store.data.sport = s; store.save();
  refreshRider();
  $$('.seg [data-sport]').forEach((b) => b.classList.toggle('on', b.dataset.sport === s));
  updateGrabHint();
  renderParks();
  renderRiderCard();
  if (state === 'locker') renderLocker();
}

// ------------------------------------------------------------------ screens
const MENU_SCREENS = new Set(['title', 'parks', 'locker', 'shop', 'settings', 'controls', 'mp', 'ranked', 'leaders']);
function show(id) {
  $$('.screen').forEach((el) => el.classList.toggle('show', el.id === id));
  overlay('topbar', MENU_SCREENS.has(id));
  if (MENU_SCREENS.has(id)) renderTopbar();
}
function overlay(id, on) { $('#' + id).classList.toggle('show', on); }

function goMenu() {
  state = 'menu';
  show('title');
  ['hud', 'gondolaUI', 'replayUI', 'touch'].forEach((o) => overlay(o, false));
  player.resetRun(0, world.startZ, 0);
  riderModel.root.visible = true; ghostModel.root.visible = false;
  world.introCabin.visible = false;
  trails.clear();
  sfx.silence();
  renderRiderCard();
}

function goScreen(id) {
  if (id === 'title') return goMenu();
  if (id === 'parks') renderParks();
  if (id === 'locker') renderLocker();
  if (id === 'settings') renderSettings();
  if (id === 'shop') renderShop();
  if (id === 'mp') renderMp();
  if (id === 'ranked') renderRanked();
  if (id === 'leaders') renderLeaders();
  state = id === 'locker' || id === 'shop' ? id : 'menu';
  show(id);
}

$$('[data-go]').forEach((b) => b.addEventListener('click', () => { sfx.init(); sfx.click(); goScreen(b.dataset.go); }));
$$('.seg [data-sport]').forEach((b) => b.addEventListener('click', () => { sfx.click(); setSport(b.dataset.sport); }));

function renderTopbar() {
  if (!account) return;
  $('#tbCoins').textContent = fmt(store.data.coins);
  $('#tbName').textContent = account.username;
  const av = $('#tbAvatar');
  if (account.picture) { av.style.backgroundImage = `url("${account.picture}")`; av.textContent = ''; }
  else { av.style.backgroundImage = ''; av.textContent = account.username[0].toUpperCase(); }
}
$('#tbSignOut').addEventListener('click', () => signOut());

function renderRiderCard() {
  if (!account) return;
  const st = store.data.stats || {};
  let best = 0, bestPark = null;
  for (const p of PARKS) { const b = Math.max(store.best(p.id, 'ski'), store.best(p.id, 'board')); if (b > best) { best = b; bestPark = p; } }
  $('#riderCard').innerHTML = `
    <div><small>Runs</small><b>${fmt(st.runs || 0)}</b></div>
    <div><small>Best score</small><b>${best ? fmt(best) : '—'}</b>${bestPark ? `<em>${esc(bestPark.name)}</em>` : ''}</div>
    <div><small>Air time</small><b>${Math.round(st.airtime || 0)}s</b></div>`;
}

function renderParks() {
  const list = $('#parkList');
  list.innerHTML = '';
  for (const p of PARKS) {
    const st = parkStats(p);
    const best = store.best(p.id, sport);
    const el = document.createElement('button');
    el.className = 'park';
    el.style.setProperty('--accent', p.accent);
    el.style.setProperty('--sky', `linear-gradient(160deg, ${p.light.skyTop}, ${p.light.skyHorizon})`);
    el.innerHTML = `
      <div class="shot" style="background-image:url('${parkImg(p)}'), var(--sky)"></div>
      <div class="tag">${esc(p.tag)}</div>
      <h3>${esc(p.name)}</h3>
      <div class="diff">${[1, 2, 3].map((i) => `<i class="${i <= p.difficulty ? 'on' : ''}"></i>`).join('')}</div>
      <p>${esc(p.desc)}</p>
      <div class="facts"><span><b>${(p.length / 1000).toFixed(2)}</b>km</span><span><b>${st.kickers}</b>kickers</span><span><b>${st.rails}</b>rails</span>${st.drops ? `<span><b>${st.drops}</b>drops</span>` : ''}</div>
      <div class="pb"><span>Best (${sport === 'ski' ? 'skis' : 'board'})<br><b>${best ? fmt(best) : '—'}</b></span><span class="go">Ride ›</span></div>`;
    el.addEventListener('click', () => { sfx.init(); sfx.click(); selectPark(p); });
    list.appendChild(el);
  }
}

// ------------------------------------------------------------------ locker
function statBars(stats) {
  return `<div class="statbars">${STATS.map((s) => `<div><span>${STAT_LABEL[s]}</span><i><b style="width:${stats[s]}%"></b></i><em>+${stats[s]}</em></div>`).join('')}</div>`;
}
function renderLocker() {
  const d = store.data;
  const box = $('#swatches');
  box.innerHTML = '';
  // gear slots
  const slots = document.createElement('div');
  slots.className = 'slots';
  const slotList = [[sport === 'ski' ? 'ski' : 'board', sport === 'ski' ? 'Skis' : 'Snowboard'], ['jacket', 'Jacket'], ['pants', 'Pants'], ['helmet', 'Helmet'], ['goggles', 'Goggles']];
  for (const [slot, label] of slotList) {
    const owned = ITEMS.filter((i) => i.cat === slot && d.owned.includes(i.id));
    const sel = document.createElement('label');
    sel.className = 'slot';
    sel.innerHTML = `<span>${label}</span><select>${owned.map((i) => `<option value="${i.id}" ${d.equip[slot] === i.id ? 'selected' : ''}>${esc(i.brand)} ${esc(i.name)}${i.total ? ` (+${i.total})` : ''}</option>`).join('')}</select>`;
    sel.querySelector('select').addEventListener('change', (e) => { equip(e.target.value); renderLocker(); });
    slots.appendChild(sel);
  }
  box.appendChild(slots);
  const sb = document.createElement('div');
  sb.innerHTML = `<h3>Your stats</h3>${statBars(gearStats(d.equip, sport))}<p class="muted small">Buy better gear in the Shop to raise your stats.</p><h3>Colors</h3>`;
  box.appendChild(sb);
  for (const key of Object.keys(PALETTE)) {
    const row = document.createElement('div');
    row.className = 'sw-row';
    row.innerHTML = `<span>${LOOK_LABELS[key]}</span><div class="sw"></div>`;
    const sw = row.querySelector('.sw');
    for (const c of PALETTE[key]) {
      const b = document.createElement('button');
      b.style.background = c;
      b.title = c;
      b.classList.toggle('on', d.look[key] === c);
      b.addEventListener('click', () => {
        d.look[key] = c; store.save();
        refreshRider();
        sw.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        sfx.click();
      });
      sw.appendChild(b);
    }
    box.appendChild(row);
  }
}
$('#randomLook').addEventListener('click', () => {
  for (const k of Object.keys(PALETTE)) if (k !== 'skin') store.data.look[k] = PALETTE[k][Math.floor(Math.random() * PALETTE[k].length)];
  store.save();
  refreshRider();
  renderLocker();
});

function equip(id) {
  const it = ITEM[id];
  if (!it) return;
  const d = store.data;
  d.equip[it.cat] = id;
  if (it.cat === 'jacket') { d.look.jacket = it.design.color; d.look.trim = it.design.trim; }
  if (it.cat === 'pants') d.look.pants = it.design.color;
  if (it.cat === 'helmet') d.look.helmet = it.design.color;
  if (it.cat === 'goggles') d.look.lens = it.design.color;
  if (it.cat === 'gloves') d.look.gloves = it.design.color;
  store.save();
  if (it.cat === 'ski' && sport !== 'ski') setSport('ski');
  else if (it.cat === 'board' && sport !== 'board') setSport('board');
  else refreshRider();
}

// ------------------------------------------------------------------ shop
class Thumbs {
  constructor() {
    this.cache = new Map();
    this.r = null;
  }
  _init() {
    if (this.r) return;
    this.c = document.createElement('canvas');
    this.r = new THREE.WebGLRenderer({ canvas: this.c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.r.setSize(280, 200, false);
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8899aa', 1.6));
    const d = new THREE.DirectionalLight('#ffffff', 2.4); d.position.set(2, 4, 3); this.scene.add(d);
    this.cam = new THREE.PerspectiveCamera(30, 1.4, 0.05, 50);
    this.rider = new RiderModel(store.data.look, 'ski');
    this.rider.gear.visible = false;
    for (const a of this.rider.arms) for (const c of a.hand.children) if (c.userData.pole) c.visible = false;
  }
  get(it) {
    if (this.cache.has(it.id)) return this.cache.get(it.id);
    this._init();
    const holder = new THREE.Group();
    this.scene.add(holder);
    const cam = this.cam;
    if (it.cat === 'ski') {
      const skis = buildSkiPair(it.design);
      skis.forEach((s, i) => { s.position.set((i - 0.5) * 0.26, 0, 0); s.rotation.x = Math.PI / 2 - 0.3; });
      holder.add(...skis);
      holder.rotation.z = Math.PI / 2 - 0.15;
      cam.position.set(0, 0, 3.6); cam.lookAt(0, 0, 0);
    } else if (it.cat === 'board') {
      const b = buildBoard(it.design);
      b.rotation.x = Math.PI / 2 - 0.35; b.rotation.y = 0;
      holder.add(b);
      holder.rotation.z = Math.PI / 2 - 0.12;
      cam.position.set(0, 0, 3.4); cam.lookAt(0, 0, 0);
    } else {
      const look = { ...store.data.look, jacket: '#3a4150', trim: '#2b313c', pants: '#2b313c', helmet: '#d9dee6', lens: '#38bdf8' };
      if (it.cat === 'jacket') { look.jacket = it.design.color; look.trim = it.design.trim; }
      if (it.cat === 'pants') look.pants = it.design.color;
      if (it.cat === 'helmet') look.helmet = it.design.color;
      if (it.cat === 'goggles') look.lens = it.design.color;
      if (it.cat === 'gloves') look.gloves = it.design.color;
      this.rider.setLook(look);
      this.rider.update({ crouch: 0.1, grab: 0, t: 0 }, 1);
      this.rider.root.rotation.y = 0.5;
      holder.add(this.rider.root);
      const focus = { jacket: [0, 0.35, 2.4], pants: [0, -0.35, 2.6], helmet: [0, 0.75, 1.0], goggles: [0, 0.73, 0.8], gloves: [0.28, 0.05, 1.3] }[it.cat];
      cam.position.set(focus[0] + 0.25, focus[1] + 0.05, focus[2]); cam.lookAt(0, focus[1], 0);
    }
    this.r.render(this.scene, cam);
    const url = this.c.toDataURL('image/png');
    this.scene.remove(holder);
    holder.remove(this.rider.root);
    this.cache.set(it.id, url);
    return url;
  }
}
const thumbs = new Thumbs();
let shopCat = 'ski';
function renderShop() {
  const d = store.data;
  $('#shopCoins').textContent = fmt(d.coins);
  $('#shopTabs').innerHTML = CATS.map((c) => `<button data-cat="${c.id}" class="${c.id === shopCat ? 'on' : ''}">${c.label}</button>`).join('');
  $$('#shopTabs button').forEach((b) => b.addEventListener('click', () => { shopCat = b.dataset.cat; sfx.click(); renderShop(); }));
  $('#shopStats').innerHTML = `<h3>Your stats (${sport === 'ski' ? 'skis' : 'snowboard'})</h3>${statBars(gearStats(d.equip, sport))}`;
  const grid = $('#shopGrid');
  grid.innerHTML = '';
  const items = ITEMS.filter((i) => i.cat === shopCat).sort((a, b) => a.price - b.price);
  for (const it of items) {
    const owned = d.owned.includes(it.id), equipped = d.equip[it.cat] === it.id;
    const el = document.createElement('div');
    el.className = 'item' + (equipped ? ' equipped' : '');
    const chips = Object.entries(it.stats).map(([k, v]) => `<span class="chip">+${v} ${STAT_LABEL[k]}</span>`).join('') || '<span class="chip dim">No boosts</span>';
    let btn;
    if (equipped) btn = '<button class="ibtn on" disabled>Equipped</button>';
    else if (owned) btn = '<button class="ibtn" data-act="equip">Equip</button>';
    else btn = `<button class="ibtn buy ${d.coins < it.price ? 'poor' : ''}" data-act="buy"><span class="coin"></span>${fmt(it.price)}</button>`;
    el.innerHTML = `<div class="thumb"><img alt="" loading="lazy"></div><div class="ibody"><small>${esc(it.brand)}</small><b>${esc(it.name)}</b><div class="chips">${chips}</div><div class="iline"><em>+${it.total} total</em>${btn}</div></div>`;
    grid.appendChild(el);
    requestAnimationFrame(() => { el.querySelector('img').src = thumbs.get(it); });
    const b = el.querySelector('[data-act]');
    if (b) b.addEventListener('click', () => {
      if (b.dataset.act === 'buy') {
        if (d.coins < it.price) { toast(`You need ${fmt(it.price - d.coins)} more coins`); return; }
        d.coins -= it.price;
        d.owned.push(it.id);
        sfx.bank();
        toast(`Bought ${it.brand} ${it.name}`);
      } else sfx.click();
      equip(it.id);
      renderShop();
      renderTopbar();
    });
  }
}

// ------------------------------------------------------------------ settings
function renderSettings() {
  const s = store.data.settings;
  $$('[data-set]').forEach((el) => {
    const k = el.dataset.set;
    if (el.type === 'checkbox') el.checked = !!s[k];
    else el.value = s[k];
  });
  $('#setUser').value = account ? account.username : '';
  $('#setEmail').textContent = account ? `${account.email || ''} · ${account.provider === 'google' ? 'Google account' : 'Cork9 account'}` : '';
}
$$('[data-set]').forEach((el) => el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
  const k = el.dataset.set, s = store.data.settings;
  s[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
  store.save();
  if (k === 'sound' || k === 'volume') { sfx.init(); sfx.setEnabled(s.sound, s.volume); }
  if (k === 'shadows') applyQuality();
  if (k === 'quality') { loadPark(park); player.resetRun(0, world.startZ, 0); }
  if (k === 'invertFlip' || k === 'assist' || k === 'realisticAir') applyPlayerSettings();
  if (k === 'hints') { ctrlCtx = ''; updateGrabHint(); }
}));
$('#setUserSave').addEventListener('click', () => {
  try { auth.rename(account, $('#setUser').value); toast('Username updated'); renderTopbar(); } catch (e) { toast(e.message); }
});
$('#resetScores').addEventListener('click', () => {
  if (!confirm('Clear all your saved scores and ghost runs?')) return;
  store.clearScores(PARKS);
  toast('Scores cleared');
});
$('#setSignOut').addEventListener('click', () => signOut());

// ------------------------------------------------------------------ auth
function showAuth() {
  state = 'auth';
  account = null;
  show('auth');
  overlay('topbar', false);
  ['hud', 'gondolaUI', 'replayUI', 'touch'].forEach((o) => overlay(o, false));
}
function setAuthTab(t) {
  $$('#authTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  $('#signInForm').hidden = t !== 'in';
  $('#signUpForm').hidden = t !== 'up';
  $$('.auth-err').forEach((e) => (e.textContent = ''));
}
$$('#authTabs button').forEach((b) => b.addEventListener('click', () => setAuthTab(b.dataset.tab)));
$$('[data-switch]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); setAuthTab(a.dataset.switch); }));
$$('.eye').forEach((b) => b.addEventListener('click', () => {
  const inp = b.parentElement.querySelector('input');
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  b.classList.toggle('on', show);
  b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
}));
$('#signInForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try { onSignedIn(await auth.signIn(f.login.value, f.password.value)); }
  catch (err) { f.querySelector('.auth-err').textContent = err.message; }
});
$('#signUpForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  try { onSignedIn(await auth.signUp({ username: f.username.value, email: f.email.value, password: f.password.value }), true); }
  catch (err) { f.querySelector('.auth-err').textContent = err.message; }
});

function setupGoogle() {
  const box = $('#googleBtn');
  if (!GOOGLE_CLIENT_ID) {
    box.innerHTML = `<button type="button" class="gbtn"><svg viewBox="0 0 48 48" width="20" height="20"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.5z"/></svg><span>Continue with Google</span></button>`;
    box.querySelector('button').addEventListener('click', () => {
      $('#googleNote').textContent = 'Google sign-in isn’t switched on for this site yet. The site owner needs to add a Google Client ID in js/config.js (see the README). You can make a Cork9 account in the meantime.';
    });
    return;
  }
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client';
  s.async = true;
  s.onload = () => {
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (resp) => {
        try { const payload = decodeJwt(resp.credential); onSignedIn(auth.googleSignIn(payload)); }
        catch (err) { $('#googleNote').textContent = 'Google sign-in failed. Please try again.'; console.error(err); }
      },
    });
    google.accounts.id.renderButton(box, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: 300 });
  };
  s.onerror = () => { $('#googleNote').textContent = 'Couldn’t load Google sign-in. Check your connection.'; };
  document.head.appendChild(s);
}

function onSignedIn(acc, isNew = false) {
  account = acc;
  store = new Store(acc.id);
  store.data.onlineName = acc.username;
  online = new Online(store);
  sport = store.data.sport;
  sfx.enabled = store.data.settings.sound;
  sfx.setEnabled(store.data.settings.sound, store.data.settings.volume);
  const p = PARKS.find((x) => x.id === store.data.park) || PARKS[0];
  if (!world || p.id !== park.id) loadPark(p); else applyQuality();
  refreshRider();
  setSport(sport);
  thumbs.cache.clear();
  goMenu();
  toast(isNew ? `Welcome to Cork9, ${acc.username}! Here are 500 coins to start.` : `Welcome back, ${acc.username}`);
}
function signOut() {
  auth.signOut();
  showAuth();
  setAuthTab('in');
}

// ------------------------------------------------------------------ run flow
function selectPark(p) {
  if (!world || p.id !== park.id) loadPark(p);
  startGondola();
}

function startGondola() {
  state = 'gondola';
  show(null);
  ['hud', 'replayUI', 'touch'].forEach((o) => overlay(o, false));
  $('#gondolaPark').textContent = park.name;
  $('#gondolaTag').textContent = park.tag;
  overlay('gondolaUI', true);
  gondola = { t: 0, dur: 7.5 };
  world.introCabin.visible = true;
  player.resetRun(0, world.startZ, 0);
}
$('#gondolaUI').addEventListener('click', () => { if (state === 'gondola') startRun(); });

function startRun() {
  overlay('gondolaUI', false);
  world.introCabin.visible = false;
  show(null);
  overlay('replayUI', false);
  overlay('hud', true);
  overlay('touch', document.body.classList.contains('touch'));
  player.resetRun(0, world.startZ, 0);
  applyPlayerSettings();
  riderModel.root.visible = true;
  runTime = 0; acc = 0; recording = []; recNext = 0; finishTimer = 0;
  ghostFrames = null; ghostEnd = 0;
  ghostModel.root.visible = false;
  $('#progGhost').style.display = 'none';
  const runId = ++runSerial;
  if (store.data.settings.ghost && !race) {
    loadGhost(park.id, sport).then((g) => {
      if (runId !== runSerial || !g || !g.length) return;
      ghostFrames = g; ghostEnd = g[g.length - 1][0];
      $('#progGhost').style.display = 'block';
    });
  }
  $('#standings').classList.toggle('on', !!race);
  holdUntil = race ? race.startAt : 0;
  $('#trickFeed').innerHTML = '';
  trails.clear();
  tracks.clear();
  ctrlCtx = '';
  camDir.set(0, 0, 1);
  snapCamera();
  state = 'play';
  if (!race) centerMsg('DROP IN', 'go', 900);
  updateGrabHint();
}

function pause() {
  if (state !== 'play') return;
  state = 'paused';
  $('#restartBtn').hidden = !!race; $('#pauseParks').hidden = !!race;
  $('#pauseMenu').textContent = race ? 'Leave race' : 'Main menu';
  show('pause');
  sfx.silence();
}
function resume() {
  if (state !== 'paused') return;
  show(null);
  state = 'play';
}
$('#pauseBtn').addEventListener('click', pause);
$('#resumeBtn').addEventListener('click', resume);
$('#restartBtn').addEventListener('click', () => { show(null); startRun(); });
$('#pauseSettings').addEventListener('click', () => { overlay('hud', false); overlay('touch', false); goScreen('settings'); });
$('#pauseParks').addEventListener('click', () => { overlay('hud', false); overlay('touch', false); goScreen('parks'); });
$('#pauseMenu').addEventListener('click', () => { if (race) leaveRace(); goMenu(); });

function finishRun() {
  state = 'finishing';
  finishTimer = 0;
  finishAt = performance.now();
  centerMsg('FINISH', 'go', 1500);
}

let lastResult = null, runSerial = 0, holdUntil = 0;
function showResults() {
  state = 'results';
  overlay('hud', false); overlay('touch', false);
  ghostModel.root.visible = false;
  trails.clear();
  const s = player.stats;
  const score = player.score;
  const prevBest = store.best(park.id, sport);
  const entry = { name: account.username, score, time: runTime, date: Date.now() };
  const rank = store.addRun(park.id, sport, entry);
  const pb = score > prevBest && score > 0;
  if (!race && pb) saveGhost(park.id, sport, recording);
  else if (!race && !prevBest) saveGhost(park.id, sport, recording);
  const coins = Math.round(score / 60) + 50 + (pb && prevBest ? 250 : 0);
  store.data.coins += coins;
  const st = store.data.stats;
  st.runs++; st.tricks += s.tricks + s.rails; st.airtime += s.airtime; st.bestScore = Math.max(st.bestScore, score);
  store.save();
  lastResult = { frames: recording.slice() };
  $('#resPark').textContent = `${park.name} · ${sport === 'ski' ? 'Skis' : 'Snowboard'}`;
  $('#resScore').textContent = fmt(score);
  $('#resPB').textContent = prevBest ? 'New personal best' : 'First run logged';
  $('#resPB').classList.toggle('show', pb);
  $('#resCoins').innerHTML = `<span class="coin"></span>+${fmt(coins)} coins${pb && prevBest ? ' (includes 250 personal-best bonus)' : ''}`;
  const stat = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
  $('#resStats').innerHTML = [
    stat('Time', fmtTime(runTime)),
    stat('Best trick', s.best ? esc(s.best.name) : '—'),
    stat('Tricks landed', s.tricks + s.rails),
    stat('Total air', s.airtime.toFixed(1) + ' s'),
    stat('Biggest air', s.bestAir.toFixed(2) + ' s'),
    stat('Highest air', (s.bestHeight || 0).toFixed(1) + ' m'),
    stat('Top speed', speedText(s.topSpeed)),
    stat('Rail distance', s.railDist.toFixed(0) + ' m'),
    stat('Bails', s.bails),
  ].join('');
  const board = store.board(park.id, sport);
  $('#resBoard').innerHTML = board.map((e, i) => `<li class="${i === rank ? 'me' : ''}">${esc(e.name)} <small>${fmtTime(e.time)}</small><b>${fmt(e.score)}</b></li>`).join('');
  const inRace = !!race;
  $('#resRace').hidden = !inRace;
  $('#lobbyBackBtn').hidden = !(inRace && !race.ranked);
  ['againBtn', 'resParks'].forEach((id) => { $('#' + id).hidden = inRace; });
  if (inRace) raceFinished(score, runTime);
  else if (online && score > 0) online.submitScore(park.id, sport, score, runTime).catch(() => {});
  show('results');
  renderRiderCard();
}
$('#againBtn').addEventListener('click', () => { show(null); startRun(); });
$('#resShop').addEventListener('click', () => goScreen('shop'));
$('#resParks').addEventListener('click', () => goScreen('parks'));
$('#resMenu').addEventListener('click', () => { if (race) leaveRace(); goMenu(); });
$('#lobbyBackBtn').addEventListener('click', () => { const r = race; endRaceView(); race = null; if (r && r.room) { mp.room = r.room; goScreen('mp'); renderLobby(); } else goMenu(); });
$('#replayBtn').addEventListener('click', () => startReplay(lastResult && lastResult.frames));

// ------------------------------------------------------------------ best-run ghosts (IndexedDB: long runs are too big for localStorage)
const ghostDb = new Promise((res) => {
  try {
    const r = indexedDB.open('cork9', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('ghosts');
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  } catch { res(null); }
});
const ghostKey = (pk, sp) => `${account ? account.id : 'guest'}.${pk}.${sp}`;
async function loadGhost(pk, sp) {
  const db = await ghostDb;
  if (!db) return store.ghost(pk, sp);
  return new Promise((res) => {
    const r = db.transaction('ghosts').objectStore('ghosts').get(ghostKey(pk, sp));
    r.onsuccess = () => res(r.result || null);
    r.onerror = () => res(null);
  });
}
async function saveGhost(pk, sp, frames) {
  if (!frames || frames.length < 2) return;
  const packed = frames.map((f) => f.map((v, i) => (i < 4 ? Math.round(v * 100) / 100 : Math.round(v * 1000) / 1000)));
  const db = await ghostDb;
  if (!db) { store.setGhost(pk, sp, packed); return; }
  db.transaction('ghosts', 'readwrite').objectStore('ghosts').put(packed, ghostKey(pk, sp));
}

// ------------------------------------------------------------------ online: shared helpers
const mp = { room: null, busy: false };
function onlineError(e) {
  const m = String((e && e.message) || e || '');
  if (/fetch|network|Failed|import|connect|reach/i.test(m)) return "Can't reach the Cork9 servers. Check your internet connection and try again.";
  return m || 'Something went wrong. Try again.';
}
async function onlineMe() {
  await online.ensure(account.username);
  return online.refresh();
}
function myInfo(extra = {}) {
  const L = store.data.look;
  return { name: online.profile ? online.profile.name : account.username, rating: online.me ? online.me.rating : 1000, sport, look: { jacket: L.jacket, pants: L.pants, helmet: L.helmet, trim: L.trim }, ...extra };
}
const parkById = (id) => PARKS.find((p) => p.id === id) || PARKS[0];
const parkImg = (p) => `img/parks/${p.id}.jpg`;

// ------------------------------------------------------------------ multiplayer (room codes)
function renderMp() {
  $('#mpErr').textContent = '';
  const inRoom = !!mp.room;
  $('#mpJoin').hidden = inRoom;
  $('#mpLobby').hidden = !inRoom;
  if (inRoom) renderLobby();
  if (!$('#lobbyPick').options.length) $('#lobbyPick').innerHTML = PARKS.map((p) => `<option value="${p.id}">${esc(p.name)} · ${esc(p.tag)}</option>`).join('');
}
function lobbyHandlers(ranked = false) {
  return {
    onPeers: () => { if (!ranked && state !== 'play' && $('#mp').classList.contains('show')) renderLobby(); if (ranked) rankedPeers(); },
    onStart: (pl) => beginRace(pl, ranked),
    onState: () => {},
    onFinish: (f) => { if (race) { race.results.set(f.id, f); if (state === 'results') renderRaceResults(); } },
    onLeave: (id) => { if (race) removeRemote(id); },
    onPark: () => { if (!ranked) renderLobby(); },
  };
}
async function joinRoom(code) {
  if (mp.busy) return;
  mp.busy = true; $('#mpErr').textContent = 'Connecting…';
  try {
    await onlineMe();
    mp.room = await online.joinRoom(code, myInfo({ park: park.id }), lobbyHandlers(false));
    renderMp();
  } catch (e) { $('#mpErr').textContent = onlineError(e); }
  mp.busy = false;
}
$('#mpCreate').addEventListener('click', () => { sfx.click(); joinRoom(randomCode()); });
$('#mpJoinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const code = $('#mpCode').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 5) { $('#mpErr').textContent = 'Room codes are 5 letters and numbers.'; return; }
  joinRoom(code);
});
$('#mpCode').addEventListener('keydown', (e) => e.stopPropagation());
function leaveRoom() { if (mp.room) mp.room.leave(); mp.room = null; }
$('#lobbyLeave').addEventListener('click', () => { leaveRoom(); renderMp(); });
$('#mpBack').addEventListener('click', () => { leaveRoom(); goMenu(); });
$('#lobbyCopy').addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(mp.room.code); toast('Room code copied'); });
$('#lobbyPick').addEventListener('change', () => {
  if (!mp.room || !mp.room.isHost()) return;
  mp.room.update({ park: $('#lobbyPick').value }).then(() => mp.room.send('park', { park: $('#lobbyPick').value }));
  renderLobby();
});
$$('#lobbySport [data-lsport]').forEach((b) => b.addEventListener('click', () => {
  setSport(b.dataset.lsport);
  if (mp.room) mp.room.update({ sport });
  renderLobby();
}));
function renderLobby() {
  const r = mp.room; if (!r) return;
  const members = r.members(), host = r.isHost();
  const hp = parkById(members[0] && members[0].park);
  $('#lobbyCode').textContent = r.code;
  $('#lobbyPark').innerHTML = `<img src="${parkImg(hp)}" alt="" onerror="this.style.visibility='hidden'"><div><b>${esc(hp.name)}</b><small>${(hp.length / 1000).toFixed(1)} km · ${esc(hp.tag)}</small></div>`;
  $('#lobbyPickWrap').hidden = !host;
  if (host) $('#lobbyPick').value = hp.id;
  $('#lobbyCount').textContent = `(${members.length}/8)`;
  $('#lobbyList').innerHTML = members.map((m, i) => {
    const t = tier(m.rating || 1000);
    return `<li><span class="dot" style="background:${esc((m.look && m.look.jacket) || '#888')}"></span><b>${esc(m.name)}${m.id === r.myId ? ' (you)' : ''}</b>${i === 0 ? '<span class="host">Host</span>' : ''}<em>${m.sport === 'board' ? 'Snowboard' : 'Skis'}</em><span class="tier" style="color:${t.color}">${t.name}</span></li>`;
  }).join('');
  $$('#lobbySport [data-lsport]').forEach((b) => b.classList.toggle('on', b.dataset.lsport === sport));
  $('#lobbyStart').hidden = !host;
  $('#lobbyNote').textContent = host
    ? (members.length < 2 ? 'Share the code with friends. You can start alone, or wait for them to join.' : 'Pick the course, then start when everyone is in.')
    : 'Waiting for the host to start the race…';
}
$('#lobbyStart').addEventListener('click', () => {
  const r = mp.room; if (!r || !r.isHost()) return;
  const members = r.members();
  if (members.length > 8) { toast('Rooms hold up to 8 riders'); return; }
  const payload = { park: $('#lobbyPick').value, match: r.code + '-' + Date.now().toString(36), startAt: Date.now() + 5000, riders: members.map((m) => m.id) };
  r.send('start', payload);
  beginRace(payload, false);
});

// ------------------------------------------------------------------ race (shared by multiplayer and ranked)
const remotes = new Map(); // id -> { model, tag, pos, quat, tgt, tq, st, name }
let beginRace = function (pl, ranked) {
  const room = ranked ? rk.room : mp.room;
  if (!room) return;
  if (race) endRaceView();
  race = { room, ranked, match: pl.match, startAt: pl.startAt, riders: pl.riders || [], results: new Map(), sent: 0, cd: -1, done: false };
  const p = parkById(pl.park);
  if (!world || p.id !== park.id) loadPark(p);
  show(null);
  ['gondolaUI', 'replayUI'].forEach((o) => overlay(o, false));
  // if the start message arrived late, start right away rather than in the past
  if (race.startAt < Date.now() + 1500) race.startAt = Date.now() + 1500;
  startRun();
};
function raceCountdown() {
  const left = (holdUntil - Date.now()) / 1000;
  const n = Math.ceil(left);
  if (left <= 0) { holdUntil = 0; centerMsg('GO!', 'go', 900); sfx.pop(); return; }
  if (n !== race.cd && n <= 5) { race.cd = n; centerMsg(String(n), 'go', 800, race.ranked ? 'Ranked match' : `${race.riders.length} rider${race.riders.length === 1 ? '' : 's'}`); sfx.click(); }
}
function remoteFor(id, info) {
  let r = remotes.get(id);
  if (r) return r;
  const m = new RiderModel({ ...store.data.look, ...(info && info.look) }, (info && info.sport) || 'ski', { ghost: true });
  m.setSport((info && info.sport) || 'ski');
  scene.add(m.root);
  const tag = document.createElement('div');
  tag.className = 'name-tag';
  tag.textContent = (info && info.name) || 'Rider';
  $('#nameTags').appendChild(tag);
  r = { model: m, tag, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), tgt: new THREE.Vector3(), tq: new THREE.Quaternion(), st: null, fresh: true };
  remotes.set(id, r);
  return r;
}
function removeRemote(id) {
  const r = remotes.get(id); if (!r) return;
  scene.remove(r.model.root); r.tag.remove(); remotes.delete(id);
}
function endRaceView() {
  for (const id of [...remotes.keys()]) removeRemote(id);
  $('#standings').classList.remove('on');
  holdUntil = 0;
}
function leaveRace() {
  const r = race;
  endRaceView();
  race = null;
  if (r && r.ranked) { if (rk.room) rk.room.leave(); rk.room = null; }
  else if (r) leaveRoom();
}
const projV = new THREE.Vector3();
function updateRace(dt) {
  const room = race.room;
  // send my state ~12 times a second
  race.sent += dt;
  if (state === 'play' && race.sent > 1 / 12) {
    race.sent = 0;
    const c = player.com, q = player.viewQuat, r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
    room.send('st', { id: room.myId, p: [r2(c.x), r2(c.y), r2(c.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w)], c: r2(player.crouch), g: player.grab || 0, g2: player.grab2 || 0, a: player.mode === 'air' ? 1 : 0, b: player.mode === 'bail' ? 1 : 0, s: player.score, z: Math.round(c.z) });
  }
  // move the other riders' ghosts
  const W = innerWidth, H = innerHeight;
  for (const [id, peer] of room.peers) {
    if (!peer.st) continue;
    const r = remoteFor(id, peer.info);
    const st = peer.st, p = st.p;
    r.tgt.set(p[0], p[1], p[2]); r.tq.set(p[3], p[4], p[5], p[6]);
    if (r.fresh) { r.pos.copy(r.tgt); r.quat.copy(r.tq); r.fresh = false; }
    const k = 1 - Math.exp(-14 * dt);
    if (r.pos.distanceToSquared(r.tgt) > 400) r.pos.copy(r.tgt); else r.pos.lerp(r.tgt, k);
    r.quat.slerp(r.tq, k);
    const fin = race.results.has(id);
    r.model.root.visible = !fin;
    r.model.root.position.copy(r.pos);
    r.model.root.quaternion.copy(r.quat);
    r.model.update({ crouch: st.c, grab: st.g, grab2: st.g2, bail: !!st.b, t: player.time, air: !!st.a }, dt);
    projV.copy(r.pos); projV.y += 1.3; projV.project(camera);
    const vis = !fin && projV.z < 1 && Math.abs(projV.x) < 1.1 && Math.abs(projV.y) < 1.1 && r.pos.distanceTo(camera.position) < 260;
    r.tag.style.display = vis ? 'block' : 'none';
    if (vis) { r.tag.style.left = ((projV.x + 1) / 2) * W + 'px'; r.tag.style.top = ((1 - projV.y) / 2) * H + 'px'; }
  }
  // live standings
  if (state === 'play') {
    race.tick = (race.tick || 0) + dt;
    if (race.tick > 0.25) { race.tick = 0; renderStandings(); }
  }
}
function standingsRows() {
  const room = race.room;
  const rows = [{ id: room.myId, name: room.info.name, score: state === 'play' ? player.score : (race.results.get(room.myId) || {}).score || player.score, done: race.results.has(room.myId), time: (race.results.get(room.myId) || {}).time, me: true }];
  for (const [id, peer] of room.peers) {
    if (race.riders.length && !race.riders.includes(id)) continue;
    const f = race.results.get(id);
    rows.push({ id, name: peer.info.name, score: f ? f.score : peer.st ? peer.st.s : 0, done: !!f, time: f && f.time });
  }
  // riders who finished and then left the room still count
  for (const [id, f] of race.results) if (!rows.some((r) => r.id === id)) rows.push({ id, name: f.name, score: f.score, done: true, time: f.time });
  return rows.sort((a, b) => b.score - a.score);
}
function renderStandings() {
  $('#standings').innerHTML = standingsRows().slice(0, 8).map((r, i) => `<li class="${r.me ? 'me' : ''} ${r.done ? 'done' : ''}"><i>${i + 1}</i><span>${esc(r.name)}</span><b>${fmt(r.score)}</b></li>`).join('');
}
async function raceFinished(score, time) {
  const room = race.room;
  const fin = { id: room.myId, name: room.info.name, score, time: Math.round(time * 10) / 10 };
  race.results.set(room.myId, fin);
  room.send('fin', fin);
  // resend once in case it was missed
  setTimeout(() => { if (race && race.room === room) room.send('fin', fin); }, 1500);
  $('#resRaceTitle').textContent = race.ranked ? 'Ranked match' : 'Race results';
  $('#resBoardTitle').textContent = 'Your best runs on this course';
  renderRaceResults();
  if (online && score > 0) online.submitScore(park.id, sport, score, time).catch(() => {});
  if (race.ranked) {
    const r = race, before = online.me ? online.me.rating : 1000;
    $('#resRaceNote').textContent = 'Waiting for your opponent to finish…';
    try {
      await online.submitRanked(r.match, 2, score);
      for (let i = 0; i < 90 && race === r; i++) {
        const me = await online.refresh();
        if (me.rating !== before || me.ranked_played > r.playedBefore) {
          const d = me.rating - before, t = tier(me.rating);
          $('#resRaceNote').innerHTML = `Rating <b style="color:${d >= 0 ? '#7ef0a6' : '#ff8a73'}">${d >= 0 ? '+' : ''}${d}</b> → ${me.rating} · <span style="color:${t.color}">${t.name}</span>`;
          return;
        }
        await new Promise((res) => setTimeout(res, 2000));
      }
      if (race === r) $('#resRaceNote').textContent = "Your opponent hasn't finished. Your rating updates when they do; if they quit, the match doesn't count.";
    } catch (e) { if (race === r) $('#resRaceNote').textContent = onlineError(e); }
  } else $('#resRaceNote').textContent = '';
}
function renderRaceResults() {
  if (!race) return;
  const rows = standingsRows();
  $('#resRaceList').innerHTML = rows.map((r, i) => `<li class="${r.me ? 'me' : ''} ${i === 0 && r.done ? 'win' : ''}">${esc(r.name)} <small>${r.done ? (r.time ? fmtTime(r.time) : 'finished') : 'still riding…'}</small><b>${fmt(r.score)}</b></li>`).join('');
}

// ------------------------------------------------------------------ ranked
const rk = { search: null, room: null, tries: 0 };
async function renderRanked() {
  $('#rkErr').textContent = '';
  $('#rkSearch').hidden = !rk.search;
  $('#rkFind').hidden = !!rk.search;
  $$('#rkSport [data-rsport]').forEach((b) => b.classList.toggle('on', b.dataset.rsport === sport));
  $('#rkBadge').innerHTML = '<div class="spinner"></div>';
  try {
    const me = await onlineMe();
    const t = tier(me.rating);
    $('#rkBadge').innerHTML = `<div class="medal" style="background:${t.color}">${t.name[0]}</div><b style="color:${t.color}">${t.name}</b><small>${me.rating} rating · ${me.ranked_wins}W / ${me.ranked_played - me.ranked_wins}L</small>`;
  } catch (e) { $('#rkBadge').innerHTML = ''; $('#rkErr').textContent = onlineError(e); }
}
$$('#rkSport [data-rsport]').forEach((b) => b.addEventListener('click', () => { setSport(b.dataset.rsport); renderRanked(); }));
$('#rkFind').addEventListener('click', () => { sfx.click(); startSearch(); });
$('#rkCancel').addEventListener('click', () => { cancelSearch(); renderRanked(); });
$('#rkBack').addEventListener('click', () => { cancelSearch(); goMenu(); });
function cancelSearch() { if (rk.search) rk.search.cancel(); rk.search = null; clearTimeout(rk.wait); if (rk.room && !race) { rk.room.leave(); rk.room = null; } }
async function startSearch() {
  $('#rkErr').textContent = '';
  try {
    const me = await onlineMe();
    $('#rkFind').hidden = true; $('#rkSearch').hidden = false;
    $('#rkStatus').textContent = 'Searching for a rider near ' + me.rating + '…';
    rk.search = await online.findMatch({ name: online.profile.name, rating: me.rating }, {
      onTick: ({ waiting, window }) => { $('#rkStatus').textContent = `Searching… ${waiting} in queue · ±${window} rating`; },
      onMatch: (m) => { rk.search = null; joinRanked(m, me); },
    });
  } catch (e) { $('#rkErr').textContent = onlineError(e); $('#rkFind').hidden = false; $('#rkSearch').hidden = true; }
}
async function joinRanked(m, me) {
  const opp = m.players.find((p) => p.id !== online.profile.id);
  $('#rkStatus').textContent = `Matched with ${opp.name} (${opp.rating}). Connecting…`;
  try {
    rk.match = m; rk.playedBefore = me.ranked_played; rk.started = false;
    rk.room = await online.joinRoom(m.code, myInfo(), lobbyHandlers(true));
    rankedPeers();
    // if the other rider never shows up, go back to the queue
    rk.wait = setTimeout(() => { if (!race && rk.room) { rk.room.leave(); rk.room = null; $('#rkErr').textContent = 'Your opponent didn’t connect. Searching again…'; startSearch(); } }, 20000);
  } catch (e) { $('#rkErr').textContent = onlineError(e); renderRanked(); }
}
function rankedPeers() {
  const room = rk.room;
  if (!room || race || !rk.match) return;
  if (room.members().length >= 2 && rk.match.host && !rk.started) {
    rk.started = true;
    // course picked from the match code so it's random but fair
    let h = 0; for (const c of rk.match.code) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const pl = { park: PARKS[h % PARKS.length].id, match: rk.match.code, startAt: Date.now() + 6000, riders: room.members().map((x) => x.id) };
    setTimeout(() => { room.send('start', pl); beginRace(pl, true); }, 600);
  }
}
const _beginRace = beginRace;
beginRace = function (pl, ranked) {
  if (ranked) { clearTimeout(rk.wait); rk.started = true; }
  _beginRace(pl, ranked);
  if (ranked && race) race.playedBefore = rk.playedBefore || 0;
};

// ------------------------------------------------------------------ leaderboards
const lb = { tab: 'ranked', sport: null };
function renderLeaders() {
  if (!lb.sport) lb.sport = sport;
  const tabs = [['ranked', 'Ranked rating'], ...PARKS.map((p) => [p.id, p.name])];
  $('#lbTabs').innerHTML = tabs.map(([id, n]) => `<button data-lb="${id}" class="${id === lb.tab ? 'on' : ''}">${esc(n)}</button>`).join('');
  $$('#lbTabs [data-lb]').forEach((b) => b.addEventListener('click', () => { lb.tab = b.dataset.lb; renderLeaders(); }));
  $$('#lbSport [data-lbsport]').forEach((b) => b.classList.toggle('on', b.dataset.lbsport === lb.sport));
  $('#lbSport').style.visibility = lb.tab === 'ranked' ? 'hidden' : 'visible';
  loadBoard();
}
$$('#lbSport [data-lbsport]').forEach((b) => b.addEventListener('click', () => { lb.sport = b.dataset.lbsport; renderLeaders(); }));
async function loadBoard() {
  const tab = lb.tab, sp = lb.sport;
  $('#lbTitle').textContent = tab === 'ranked' ? 'Top ranked riders' : `${parkById(tab).name} · ${sp === 'ski' ? 'Skis' : 'Snowboard'}`;
  $('#lbList').innerHTML = '<li class="empty"><div class="spinner"></div></li>';
  try {
    if (!online.profile) await online.ensure(account.username).catch(() => {});
    const myId = online.profile && online.profile.id;
    const rows = tab === 'ranked' ? await online.ratingBoard() : await online.leaderboard(tab, sp);
    if (lb.tab !== tab || lb.sport !== sp) return;
    if (!rows.length) { $('#lbList').innerHTML = `<li class="empty">No ${tab === 'ranked' ? 'ranked matches' : 'runs'} yet. Be the first!</li>`; return; }
    $('#lbList').innerHTML = rows.map((r) => {
      const t = tier(r.rating);
      const right = tab === 'ranked' ? `<small>${r.ranked_wins}W / ${r.ranked_played - r.ranked_wins}L</small><b>${r.rating}</b>` : `<small>${fmtTime(r.run_time)}</small><b>${fmt(r.score)}</b>`;
      return `<li class="${r.player_id === myId ? 'me' : ''}"><i>${r.rank}</i><span>${esc(r.name)} <span class="tier" style="color:${t.color}">${t.name}</span></span>${right}</li>`;
    }).join('');
  } catch (e) { $('#lbList').innerHTML = `<li class="empty">${esc(onlineError(e))}</li>`; }
}

// ------------------------------------------------------------------ replay
const replay = { frames: null, t: 0, end: 0, playing: true, speed: 1, cam: 0, tripod: new THREE.Vector3(), tripodZ: -1e9 };
function startReplay(frames) {
  if (!frames || frames.length < 2) { toast('No replay recorded'); return; }
  replay.frames = frames; replay.t = 0; replay.end = frames[frames.length - 1][0];
  replay.playing = true; replay.speed = 1; replay.tripodZ = -1e9;
  $('#rpPlay').textContent = '❚❚'; $('#rpSpeed').textContent = '1×';
  state = 'replay';
  show(null);
  overlay('replayUI', true);
  trails.clear();
}
$('#rpPlay').addEventListener('click', () => { replay.playing = !replay.playing; $('#rpPlay').textContent = replay.playing ? '❚❚' : '▶'; });
$('#rpSpeed').addEventListener('click', () => { replay.speed = replay.speed === 1 ? 0.5 : replay.speed === 0.5 ? 0.25 : 1; $('#rpSpeed').textContent = replay.speed + '×'; });
$('#rpCam').addEventListener('click', () => { replay.cam = (replay.cam + 1) % 2; $('#rpCam').textContent = replay.cam ? 'Cam: Chase' : 'Cam: Film'; replay.tripodZ = -1e9; });
$('#rpExit').addEventListener('click', () => { overlay('replayUI', false); trails.clear(); state = 'results'; show('results'); });
$('#rpScrub').addEventListener('input', (e) => { replay.t = (e.target.value / 1000) * replay.end; replay.tripodZ = -1e9; trails.clear(); });

const fr = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), crouch: 0, grab: 0, bail: 0, air: 0, spin: 0, flip: 0, tweak: 0, shifty: 0, grab2: 0, roll: 0 };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), rpVel = new THREE.Vector3();
function sampleFrames(frames, t, out) {
  let lo = 0, hi = frames.length - 1;
  if (t <= frames[0][0]) hi = 0;
  else if (t >= frames[hi][0]) lo = hi;
  else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (frames[m][0] <= t) lo = m; else hi = m; }
  const a = frames[lo], b = frames[hi];
  const f = hi === lo ? 0 : (t - a[0]) / (b[0] - a[0]);
  out.pos.set(a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f);
  qa.set(a[4], a[5], a[6], a[7]); qb.set(b[4], b[5], b[6], b[7]);
  out.quat.slerpQuaternions(qa, qb, f);
  out.crouch = a[8] + (b[8] - a[8]) * f;
  out.grab = a[9]; out.bail = a[10]; out.air = a[11] || 0; out.spin = a[12] || 0; out.flip = a[13] || 0; out.tweak = a[14] || 0; out.shifty = a[15] || 0; out.grab2 = a[16] || 0; out.roll = a[17] || 0;
  return out;
}

// ------------------------------------------------------------------ HUD
const feed = $('#trickFeed');
function showTrick(name, pts, q) {
  [...feed.children].forEach((c) => c.classList.add('old'));
  const el = document.createElement('div');
  el.className = 'trick';
  el.innerHTML = `<b>${esc(name)}</b><span>+${fmt(pts)}</span>${q === 'sketchy' ? '<em>Sketchy</em>' : ''}`;
  feed.prepend(el);
  while (feed.children.length > 3) feed.lastChild.remove();
  setTimeout(() => el.classList.add('out'), 2000);
  setTimeout(() => el.remove(), 2600);
}
let centerTimer = 0;
function centerMsg(text, cls, ms, sub = '') {
  const c = $('#centerMsg');
  c.innerHTML = `<div class="msg ${cls}"><b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
  clearTimeout(centerTimer);
  centerTimer = setTimeout(() => { c.innerHTML = ''; }, ms);
}
let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}
function speedText(v) { return store.data.settings.units === 'mph' ? Math.round(v * 2.237) + ' mph' : Math.round(v * 3.6) + ' km/h'; }
let ctrlCtx = '';
const K = (keys, label, id = '') => `<span${id ? ` data-k="${id}"` : ''}>${keys.map((k) => `<kbd>${k}</kbd>`).join('')}${label}</span>`;
function ctrlBarHtml(ctx) {
  const g = GRAB_NAMES[sport];
  const rows = {
    ground: [K(['A', 'D'], 'Carve'), K(['W'], 'Tuck · skate'), K(['S'], 'Brake'), K(['Shift'], 'Skid / hockey stop'), K(['Space'], 'Hold to charge, release to pop'), K(['A', 'D'], '+ pop = pre-wind spin'), K(['Q'], 'Nose butter'), K(['E'], 'Tail butter')],
    butter: [K(['A', 'D'], 'Spin the butter'), K(['Q', 'E'], 'Release to land it'), K(['Space'], 'Pop out (nollie)')],
    air: [K(['A', 'D'], 'Spin'), K(['W', 'S'], 'Front / back flip'), K(['Q', 'E'], 'Cork / side flip'), ...['J', 'K', 'L', 'U', 'I', 'O'].map((key, i) => K([key], g[i], 'g' + (i + 1))), K(['Shift'], 'Tweak grab / shifty'), K(['2 keys'], 'Double grab'), K(['Z'], 'Chill (slow spin)')],
    rail: [K(['A', 'D'], 'Balance'), K(['Q', 'E'], 'Nose / tail press'), K(['X'], 'Swap'), K(['Space'], 'Pop off'), K(['A', 'D'], '+ pop = 270 out')],
  };
  const always = [K(['C'], 'Camera'), K(['R'], 'Restart'), K(['Esc'], 'Pause'), K(['H'], 'Hide')];
  const list = rows[ctx] || rows.ground;
  return `<div class="ctx">${ctx === 'butter' ? 'Butter' : ctx === 'air' ? 'In the air' : ctx === 'rail' ? 'On the rail' : 'On the snow'}</div>${list.join('')}<i class="sep"></i>${always.join('')}`;
}
function updateGrabHint(ctx = 'ground') {
  ctrlCtx = ctx;
  const el = $('#grabHint');
  el.innerHTML = ctrlBarHtml(ctx);
  el.style.display = store.data.settings.hints ? '' : 'none';
  const g = GRAB_NAMES[sport];
  $$('[data-touch]').forEach((b) => { const k = b.dataset.touch; if (/^\d$/.test(k)) b.textContent = g[+k - 1]; });
}
function buildProgressMarks() {
  const m = $('#progMarks');
  m.innerHTML = '';
  for (const f of world.features) {
    const el = document.createElement('i');
    if (f.type === 'onramp') el.className = 'rail';
    el.style.top = (clamp((f.z + f.lipU) / park.length, 0, 1) * 100).toFixed(1) + '%';
    m.appendChild(el);
  }
}
const hudScore = $('#hudScore'), hudCombo = $('#hudCombo'), hudTime = $('#hudTime'), hudSpeed = $('#hudSpeed'), hudUnit = $('#hudUnit'), progDot = $('#progDot'), progGhost = $('#progGhost');
function updateHud() {
  hudScore.textContent = fmt(player.score);
  const c = player.combo;
  if (c.count > 0) {
    hudCombo.classList.add('show');
    hudCombo.querySelector('span').textContent = `${fmt(c.pot)} × ${player.comboMult().toFixed(1)}`;
    hudCombo.querySelector('i').style.transform = `scaleX(${clamp(c.timer / 3.2, 0, 1)})`;
  } else hudCombo.classList.remove('show');
  hudTime.textContent = fmtTime(runTime);
  const mph = store.data.settings.units === 'mph';
  hudSpeed.textContent = Math.round(player.speed * (mph ? 2.237 : 3.6));
  hudUnit.textContent = mph ? 'mph' : 'km/h';
  progDot.style.top = clamp(player.pos.z / park.length, 0, 1) * 100 + '%';
  const ctx = player.context === 'bail' ? ctrlCtx : player.context;
  if (ctx !== ctrlCtx && store.data.settings.hints) updateGrabHint(ctx);
  $$('#grabHint [data-k]').forEach((el) => el.classList.toggle('on', el.dataset.k === 'g' + player.grab || el.dataset.k === 'g' + player.grab2));
  const bal = $('#balance');
  if (player.mode === 'rail') {
    bal.classList.add('show');
    bal.querySelector('i').style.left = 50 + clamp(player.bal, -1, 1) * 46 + '%';
    bal.classList.toggle('danger', Math.abs(player.bal) > 0.7);
  } else bal.classList.remove('show');
}

// ------------------------------------------------------------------ camera
const camScale = () => ({ close: 0.82, normal: 1, far: 1.35 })[store.data.settings.camera] || 1;
function snapCamera() {
  const t = player.com;
  camPos.set(t.x - camDir.x * 3.7, t.y + 1.25, t.z - camDir.z * 3.7);
  camLook.copy(t);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}
let airCam = 0, debugCam = null;
function chaseCamera(dt, target, vel, heading, inAir, lean = 0) {
  tmpV.set(vel.x, 0, vel.z);
  if (tmpV.lengthSq() < 1) tmpV.set(Math.sin(heading), 0, Math.cos(heading));
  tmpV.normalize();
  camDir.lerp(tmpV, 1 - Math.exp(-3.2 * dt)).normalize();
  airCam += ((inAir ? 1 : 0) - airCam) * (1 - Math.exp(-(inAir ? 2.5 : 1.8) * dt));
  const sc = camScale();
  // modes: 0 = close follow (default, Cork7-style), 1 = wide, 2 = low & tight
  const dist = [2.85, 7.5, 2.2][camMode] * sc * (1 + airCam * 0.22);
  const height = [1.0, 3.2, 0.65][camMode] * sc + airCam * 0.45;
  tmpV2.set(target.x - camDir.x * dist, target.y + height, target.z - camDir.z * dist);
  const gy = world.height(tmpV2.x, tmpV2.z) + 0.55;
  if (tmpV2.y < gy) tmpV2.y = gy;
  camPos.lerp(tmpV2, 1 - Math.exp(-10 * dt));
  if (camPos.y < gy) camPos.y = gy;
  camera.position.copy(camPos);
  const sp = vel.length();
  // a little vibration at speed and a jolt on hard landings
  const buzz = store.data.settings.shake ? 0.01 * (sp / 20) ** 2 : 0;
  const j = shake + buzz;
  if (j > 0.001) { camera.position.x += (Math.random() - 0.5) * j; camera.position.y += (Math.random() - 0.5) * j; }
  shake *= Math.exp(-6 * dt);
  const ahead = 5 * (1 - airCam * 0.75);
  tmpV2.set(target.x + camDir.x * ahead, target.y + 0.35 - (1 - airCam) * 0.25, target.z + camDir.z * ahead);
  camLook.lerp(tmpV2, 1 - Math.exp(-12 * dt));
  camera.lookAt(camLook);
  camera.rotateZ(-lean * 0.12 * (1 - airCam));
  const fov = 60 + clamp(sp * 0.4, 0, 12) + airCam * 2;
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-3 * dt));
  camera.updateProjectionMatrix();
}

function filmCamera(dt, target) {
  if (target.z > replay.tripodZ + 6 || target.z < replay.tripodZ - 70) {
    const seg = Math.floor(target.z / 45);
    const z = (seg + 1) * 45 + 8;
    const side = seg % 2 ? 1 : -1;
    const cxz = world.cx(z);
    const x = clamp(target.x + side * (11 + (seg % 3) * 3), cxz - park.halfW + 2, cxz + park.halfW - 2);
    replay.tripod.set(x, world.height(x, z) + 3 + (seg % 4), z);
    replay.tripodZ = z;
  }
  camera.position.copy(replay.tripod);
  camera.lookAt(target);
  const d = camera.position.distanceTo(target);
  camera.fov = clamp((2 * Math.atan(7 / d) * 180) / Math.PI, 14, 70);
  camera.updateProjectionMatrix();
}

const startTarget = new THREE.Vector3();
function menuCamera(dt, mode) {
  const locker = mode === 'locker' || mode === 'shop';
  menuAngle += dt * (locker ? 0.25 : 0.12);
  const t = player.com;
  const r = locker ? 3.4 : 6.5;
  const a = locker ? Math.sin(menuAngle) * 0.8 : Math.PI * 0.74 + Math.sin(menuAngle * 1.6) * 0.35;
  camera.position.set(t.x + Math.sin(a) * r, t.y + (locker ? 0.45 : 0.9), t.z + Math.cos(a) * r);
  startTarget.copy(t);
  if (innerWidth > 760) {
    tmpV.set(Math.cos(a), 0, -Math.sin(a));
    startTarget.addScaledVector(tmpV, locker ? -1.25 : -2.4);
  } else startTarget.y -= locker ? 1.1 : 1.4;
  camera.lookAt(startTarget.x, startTarget.y + (locker ? -0.15 : 1.1), startTarget.z);
  camera.fov = 55; camera.updateProjectionMatrix();
}

const gPos = new THREE.Vector3();
function gondolaCamera(dt) {
  gondola.t += dt;
  const k = clamp(gondola.t / gondola.dur, 0, 1);
  const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  world.cablePoint(0.55 + 0.45 * e, gPos, true);
  world.introCabin.position.set(gPos.x, gPos.y - 2.7, gPos.z);
  camera.position.set(gPos.x + 9 - e * 3, gPos.y + 2 + e * 3, gPos.z + 16);
  camera.lookAt(gPos.x + 22, gPos.y - 12 - e * 4, gPos.z - 40);
  camera.fov = 58; camera.updateProjectionMatrix();
  if (gondola.t >= gondola.dur) startRun();
}

// ------------------------------------------------------------------ main loop
const FIXED = 1 / 120;
let last = performance.now(), clock = 0;
const idleInput = { steer: 0, flip: 0, tuck: false, brake: false, jump: false, jumpPressed: false, grab: 0 };

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  sky.uniforms.time.value = clock;

  if (input.hit('Escape')) { if (state === 'play') pause(); else if (state === 'paused') resume(); }
  if (input.hit('KeyF') && state === 'gondola') startRun();
  if (input.hit('KeyR') && !race && (state === 'play' || state === 'paused' || state === 'finishing')) { show(null); startRun(); }
  if (input.hit('KeyH') && state === 'play') { store.data.settings.hints = !store.data.settings.hints; store.save(); ctrlCtx = ''; updateGrabHint(player.context); }
  if (input.hit('KeyC') && (state === 'play' || state === 'finishing')) { camMode = (camMode + 1) % 3; toast(['Close cam', 'Wide cam', 'Low cam'][camMode]); }

  const inp = input.read();
  if (world) world.update(dt);

  if (state === 'play' || state === 'finishing' || state === 'results') {
    const held = state === 'play' && holdUntil && Date.now() < holdUntil;
    if (state === 'play' && holdUntil) raceCountdown();
    const live = state === 'play' && !held ? inp : idleInput;
    acc += held ? 0 : dt;
    let first = true;
    while (acc >= FIXED) {
      const step = first ? live : { ...live, jumpPressed: false };
      first = false;
      player.update(FIXED, step);
      acc -= FIXED;
      if (state === 'play') {
        runTime += FIXED;
        if (runTime >= recNext) {
          recNext += 1 / 30;
          const c = player.com, q = player.viewQuat;
          recording.push([runTime, c.x, c.y, c.z, q.x, q.y, q.z, q.w, player.crouch, player.grab, player.mode === 'bail' ? 1 : 0, player.mode === 'air' ? 1 : 0, player.mode === 'air' ? player.spinRate || 0 : 0, player.mode === 'air' ? player.flipRate || 0 : 0, player.tweak || 0, player.shifty || 0, player.grab2 || 0, player.mode === 'air' ? player.rollRate || 0 : 0]);
        }
      }
    }
    if (state === 'finishing') {
      finishTimer += dt;
      if (finishTimer > 2.2 || performance.now() - finishAt > 3000) showResults();
    }
    const inAir = player.mode === 'air';
    riderModel.root.position.copy(player.com);
    riderModel.root.quaternion.copy(player.viewQuat);
    riderModel.update({ crouch: player.crouch, grab: player.grab, grab2: player.grab2, tweak: player.tweak, shifty: player.shifty, bail: player.mode === 'bail', t: player.time, air: inAir, lean: player.mode === 'ground' ? player.lean : 0, turn: player.mode === 'ground' ? player.omega : 0, plantT: player.plantT, plantSide: player.plantSide, spin: inAir ? player.spinRate || 0 : 0, flip: inAir ? player.flipRate || 0 : 0, roll: inAir ? player.rollRate || 0 : 0, skate: player.skating }, dt);
    tracks.update(player, riderModel);
    trails.update(dt, store.data.settings.trails && inAir && player.airTime > 0.15, riderModel, 1);

    if (state === 'play' && ghostFrames) {
      if (runTime <= ghostEnd) {
        sampleFrames(ghostFrames, runTime, fr);
        ghostModel.root.visible = true;
        ghostModel.root.position.copy(fr.pos);
        ghostModel.root.quaternion.copy(fr.quat);
        ghostModel.update({ crouch: fr.crouch, grab: fr.grab, grab2: fr.grab2, tweak: fr.tweak, shifty: fr.shifty, bail: fr.bail, t: runTime, air: fr.air, spin: fr.spin, flip: fr.flip, roll: fr.roll }, dt);
        progGhost.style.top = clamp(fr.pos.z / park.length, 0, 1) * 100 + '%';
      } else ghostModel.root.visible = false;
    }

    if (race) updateRace(dt);
    if (player.spraying > 0 && player.mode === 'ground') spray.emit(player.pos, player.vel, Math.ceil(player.spraying * 3), 2.5, 1.6);
    if (state === 'results') menuCamera(dt, 'menu');
    else chaseCamera(dt, player.com, player.vel, player.heading, inAir, player.mode === 'ground' ? player.lean * (player.switch ? -1 : 1) : 0);
    if (state === 'play') updateHud();
    sfx.update(player.speed, player.spraying, inAir);
  } else if (state === 'paused') {
    // frozen
  } else if (state === 'replay') {
    if (replay.playing) replay.t += dt * replay.speed;
    if (replay.t > replay.end) { replay.t = replay.end; replay.playing = false; $('#rpPlay').textContent = '▶'; }
    sampleFrames(replay.frames, replay.t, fr);
    riderModel.root.position.copy(fr.pos);
    riderModel.root.quaternion.copy(fr.quat);
    riderModel.update({ crouch: fr.crouch, grab: fr.grab, grab2: fr.grab2, tweak: fr.tweak, shifty: fr.shifty, bail: fr.bail, t: replay.t, air: fr.air, spin: fr.spin, flip: fr.flip, roll: fr.roll }, dt);
    trails.update(dt, store.data.settings.trails && fr.air > 0.5, riderModel, 1);
    $('#rpScrub').value = Math.round((replay.t / replay.end) * 1000);
    if (replay.cam === 0) filmCamera(dt, fr.pos);
    else {
      sampleFrames(replay.frames, Math.max(0, replay.t - 0.1), { pos: tmpV2, quat: tmpQ });
      rpVel.copy(fr.pos).sub(tmpV2).multiplyScalar(10);
      chaseCamera(dt, fr.pos, rpVel, 0, fr.air > 0.5);
    }
  } else if (state === 'gondola') {
    gondolaCamera(dt);
    riderModel.update({ crouch: 0.2, grab: 0, bail: false, t: now / 1000, idle: true }, dt);
  } else if (world && player) {
    riderModel.root.position.copy(player.com);
    riderModel.root.quaternion.copy(player.viewQuat);
    riderModel.update({ crouch: 0.2, grab: 0, bail: false, t: now / 1000, idle: true }, dt);
    menuCamera(dt, state);
  }

  spray.update(dt);
  snowfall.update(dt, camera.position);
  if (debugCam) { camera.position.copy(debugCam.p); camera.lookAt(debugCam.l); camera.fov = 40; camera.updateProjectionMatrix(); }
  sky.mesh.position.copy(camera.position);
  const focus = player ? player.com : camera.position;
  sun.position.set(focus.x + sunDir.x * 140, focus.y + sunDir.y * 140, focus.z + sunDir.z * 140);
  sun.target.position.copy(focus);
  renderer.render(scene, camera);
  input.endFrame();
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
addEventListener('pointerdown', () => sfx.init(), { once: true });
addEventListener('keydown', () => sfx.init(), { once: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ------------------------------------------------------------------ boot
function boot() {
  const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  document.body.classList.toggle('touch', touch);
  input.bindTouch();
  setupGoogle();
  const acc0 = auth.current();
  if (acc0) { onSignedIn(acc0); return; }
  loadPark(PARKS[0]);
  refreshRider();
  showAuth();
  setAuthTab('up');
}

function startLoop() { requestAnimationFrame((t) => { last = t; frame(t); }); }

try {
  boot();
  startLoop();
  window.__cork9 = {
    snap: snapCamera, get player() { return player; }, get world() { return world; }, get state() { return state; },
    get store() { return store; }, startRun, selectPark, PARKS, input, goScreen,
    get race() { return race; }, remotes, get online() { return online; }, mp, rk, saveGhost, loadGhost,
    setCam(x, y, z, look) { debugCam = x === null ? null : { p: new THREE.Vector3(x, y, z), l: look.clone() }; },
  };
} catch (err) {
  console.error(err);
  $('#loading').classList.add('show');
  $('#loadMsg').textContent = 'Could not start the game: ' + err.message + '. Your browser needs WebGL.';
}
