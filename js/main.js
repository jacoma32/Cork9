import * as THREE from 'three';
import { PARKS, parkStats } from './parks.js';
import { World } from './world.js';
import { Player, GRAB_NAMES } from './player.js';
import { RiderModel, PALETTE, LOOK_LABELS } from './rider.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { Store } from './store.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const fmtTime = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const store = new Store();
const input = new Input();
const sfx = new Sfx();
sfx.enabled = store.data.settings.sound;

// ------------------------------------------------------------------ renderer
const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = store.data.settings.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 9000);

const skyU = {
  top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(5000, 32, 16),
  new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0); vec3 c = mix(horizon, top, pow(h, 0.5));
        float s = max(dot(d, normalize(sunDir)), 0.0); c += sunColor * (pow(s, 900.0) * 6.0 + pow(s, 10.0) * 0.22);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }),
);
sky.frustumCulled = false;
sky.renderOrder = -1;
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 300 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const sunDir = new THREE.Vector3(0, 1, 0);

function applyLighting(L) {
  sunDir.set(...L.sunDir).normalize();
  sun.color.set(L.sunColor); sun.intensity = L.sunInt;
  hemi.color.set(L.hemiSky); hemi.groundColor.set(L.hemiGround); hemi.intensity = L.hemiInt;
  skyU.top.value.set(L.skyTop); skyU.horizon.value.set(L.skyHorizon);
  skyU.sunDir.value.copy(sunDir); skyU.sunColor.value.set(L.sunColor);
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
    this.N = 600;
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
      const i = this.i = (this.i + 1) % this.N;
      this.pos[i * 3] = p.x + (Math.random() - 0.5) * 0.5;
      this.pos[i * 3 + 1] = p.y + 0.05;
      this.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.5;
      this.vel[i * 3] = v.x * 0.4 + (Math.random() - 0.5) * spread;
      this.vel[i * 3 + 1] = up * (0.5 + Math.random());
      this.vel[i * 3 + 2] = v.z * 0.4 + (Math.random() - 0.5) * spread;
      this.life[i] = 0.5 + Math.random() * 0.5;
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
    this.N = 2200; this.intensity = 0;
    this.pos = new Float32Array(this.N * 3);
    for (let i = 0; i < this.N; i++) { this.pos[i * 3] = (Math.random() - 0.5) * 80; this.pos[i * 3 + 1] = Math.random() * 40; this.pos[i * 3 + 2] = (Math.random() - 0.5) * 80; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, map: flake, transparent: true, opacity: 0.85, depthWrite: false }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.t = 0;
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
      let rx = this.pos[k] - cam.x, ry = this.pos[k + 1] - cam.y, rz = this.pos[k + 2] - cam.z;
      if (rx > 40) this.pos[k] -= 80; else if (rx < -40) this.pos[k] += 80;
      if (rz > 40) this.pos[k + 2] -= 80; else if (rz < -40) this.pos[k + 2] += 80;
      if (ry < -15) this.pos[k + 1] += 40; else if (ry > 25) this.pos[k + 1] -= 40;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
const spray = new Spray();
const snowfall = new Snowfall();

// ------------------------------------------------------------------ game state
let state = 'loading';
let park = PARKS.find((p) => p.id === store.data.park) || PARKS[0];
let sport = store.data.sport;
let world = null, player = null;
let runTime = 0, acc = 0, recording = [], recNext = 0;
let ghostFrames = null, ghostEnd = 0;
let camMode = 0, menuAngle = 0, gondola = null, finishTimer = 0;
const riderModel = new RiderModel(store.data.look, sport);
const ghostModel = new RiderModel(store.data.look, sport, { ghost: true });
ghostModel.root.visible = false;
scene.add(riderModel.root, ghostModel.root);

const camDir = new THREE.Vector3(0, 0, 1), camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

const events = {
  onTrick(name, pts, q) { showTrick(name, pts, q); sfx.ding(q === 'clean' ? 1 : 0.6); },
  onBank(total, mult, count) { sfx.bank(); if (count > 1) centerMsg(`+${fmt(total)}`, 'bank', 1100, `${count} trick combo · ×${mult.toFixed(1)}`); },
  onBail(reason, lost) { sfx.crash(); centerMsg('BAIL!', 'bail', 1500, reason + (lost ? ` · combo lost (${fmt(lost)})` : '')); },
  onLand(q, impact) { sfx.thump(Math.min(1, impact / 10)); if (impact > 2) spray.emit(player.pos, player.vel, Math.min(40, impact * 5), 4, 2.5); },
  onTakeoff(type) { if (type === 'pop') sfx.pop(); },
  onRail(on) { sfx.rail(on); },
  onFinish() { finishRun(); },
  onRespawn() { toast('Back on your feet'); },
};

function loadPark(p) {
  if (world) world.dispose();
  park = p;
  store.data.park = p.id; store.save();
  world = new World(scene, p);
  applyLighting(p.light);
  player = new Player(world, sport, events);
  player.settings.invertFlip = store.data.settings.invertFlip;
  buildProgressMarks();
}

function setSport(s) {
  sport = s;
  store.data.sport = s; store.save();
  riderModel.setSport(s); ghostModel.setSport(s);
  if (player) player.sport = s;
  $$('.seg [data-sport]').forEach((b) => b.classList.toggle('on', b.dataset.sport === s));
  updateGrabHint();
  renderParks();
  renderRiderCard();
}

// ------------------------------------------------------------------ screens
function show(id) {
  $$('.screen').forEach((el) => el.classList.toggle('show', el.id === id));
}
function overlay(id, on) { $('#' + id).classList.toggle('show', on); }

function goMenu() {
  state = 'menu';
  show('title');
  ['hud', 'gondolaUI', 'replayUI', 'touch'].forEach((o) => overlay(o, false));
  player.resetRun(0, world.startZ, 0);
  riderModel.root.visible = true; ghostModel.root.visible = false;
  world.introCabin.visible = false;
  sfx.silence();
  renderRiderCard();
}

function goScreen(id) {
  if (id === 'title') return goMenu();
  if (id === 'parks') renderParks();
  if (id === 'locker') renderLocker();
  if (id === 'settings') renderSettings();
  state = id === 'locker' ? 'locker' : 'menu';
  show(id);
}

$$('[data-go]').forEach((b) => b.addEventListener('click', () => { sfx.init(); sfx.click(); goScreen(b.dataset.go); }));
$$('.seg [data-sport]').forEach((b) => b.addEventListener('click', () => { sfx.click(); setSport(b.dataset.sport); }));

function renderRiderCard() {
  const lines = PARKS.map((p) => {
    const b = store.best(p.id, sport);
    return `<div>${esc(p.name)}: <b style="font-size:1rem">${b ? fmt(b) : '—'}</b></div>`;
  }).join('');
  $('#riderCard').innerHTML = `<small>Rider</small><b>${esc(store.data.name)}</b><small style="margin-top:4px">${sport === 'ski' ? 'Skis' : 'Snowboard'} · best scores</small><div class="bests">${lines}</div>`;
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
    el.innerHTML = `
      <div class="tag">${esc(p.tag)}</div>
      <h3>${esc(p.name)}</h3>
      <div class="diff">${[1, 2, 3].map((i) => `<i class="${i <= p.difficulty ? 'on' : ''}"></i>`).join('')}</div>
      <p>${esc(p.desc)}</p>
      <div class="facts"><span><b>${(p.length / 1000).toFixed(2)}</b>km</span><span><b>${st.kickers}</b>kickers</span><span><b>${st.rails}</b>rails &amp; boxes</span>${st.drops ? `<span><b>${st.drops}</b>drops</span>` : ''}</div>
      <div class="pb"><span>Best (${sport === 'ski' ? 'skis' : 'board'})<br><b>${best ? fmt(best) : '—'}</b></span><span class="go">Ride ›</span></div>`;
    el.addEventListener('click', () => { sfx.init(); sfx.click(); selectPark(p); });
    list.appendChild(el);
  }
}

function renderLocker() {
  $('#riderName').value = store.data.name;
  const box = $('#swatches');
  box.innerHTML = '';
  for (const key of Object.keys(PALETTE)) {
    const row = document.createElement('div');
    row.className = 'sw-row';
    row.innerHTML = `<span>${LOOK_LABELS[key]}</span><div class="sw"></div>`;
    const sw = row.querySelector('.sw');
    for (const c of PALETTE[key]) {
      const b = document.createElement('button');
      b.style.background = c;
      b.title = c;
      b.classList.toggle('on', store.data.look[key] === c);
      b.addEventListener('click', () => {
        store.data.look[key] = c; store.save();
        riderModel.setLook(store.data.look); ghostModel.setLook(store.data.look);
        sw.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        sfx.click();
      });
      sw.appendChild(b);
    }
    box.appendChild(row);
  }
}
$('#riderName').addEventListener('input', (e) => {
  store.data.name = e.target.value.trim().slice(0, 14) || 'Rider';
  store.save();
});
$('#randomLook').addEventListener('click', () => {
  for (const k of Object.keys(PALETTE)) store.data.look[k] = PALETTE[k][Math.floor(Math.random() * PALETTE[k].length)];
  store.save();
  riderModel.setLook(store.data.look); ghostModel.setLook(store.data.look);
  renderLocker();
});

function renderSettings() {
  $$('[data-set]').forEach((el) => { el.checked = !!store.data.settings[el.dataset.set]; });
}
$$('[data-set]').forEach((el) => el.addEventListener('change', () => {
  const k = el.dataset.set;
  store.data.settings[k] = el.checked; store.save();
  if (k === 'sound') { sfx.init(); sfx.setEnabled(el.checked); }
  if (k === 'shadows') { renderer.shadowMap.enabled = el.checked; scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); }); }
  if (k === 'invertFlip' && player) player.settings.invertFlip = el.checked;
}));
$('#resetScores').addEventListener('click', () => {
  if (!confirm('Clear all your saved scores and ghost runs?')) return;
  store.data.boards = {}; store.save();
  for (const p of PARKS) for (const s of ['ski', 'board']) localStorage.removeItem(`cork9.ghost.${p.id}.${s}`);
  toast('Scores cleared');
});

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
  ['replayUI'].forEach((o) => overlay(o, false));
  overlay('hud', true);
  overlay('touch', document.body.classList.contains('touch'));
  player.resetRun(0, world.startZ, 0);
  player.settings.invertFlip = store.data.settings.invertFlip;
  riderModel.root.visible = true;
  runTime = 0; acc = 0; recording = []; recNext = 0; finishTimer = 0;
  ghostFrames = store.data.settings.ghost ? store.ghost(park.id, sport) : null;
  ghostEnd = ghostFrames && ghostFrames.length ? ghostFrames[ghostFrames.length - 1][0] : 0;
  ghostModel.root.visible = !!ghostFrames;
  $('#progGhost').style.display = ghostFrames ? 'block' : 'none';
  $('#trickFeed').innerHTML = '';
  camDir.set(0, 0, 1);
  snapCamera();
  state = 'play';
  centerMsg('DROP IN', 'go', 900);
  updateGrabHint();
}

function pause() {
  if (state !== 'play') return;
  state = 'paused';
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
$('#pauseParks').addEventListener('click', () => { overlay('hud', false); overlay('touch', false); goScreen('parks'); });
$('#pauseMenu').addEventListener('click', goMenu);

let finishAt = 0;
function finishRun() {
  state = 'finishing';
  finishTimer = 0;
  finishAt = performance.now();
  centerMsg('FINISH', 'go', 1500);
}

let lastResult = null;
function showResults() {
  state = 'results';
  overlay('hud', false); overlay('touch', false);
  ghostModel.root.visible = false;
  const s = player.stats;
  const score = player.score;
  const prevBest = store.best(park.id, sport);
  const entry = { name: store.data.name, score, time: runTime, date: Date.now() };
  const rank = store.addRun(park.id, sport, entry);
  const pb = score > prevBest && score > 0;
  if (pb || !store.ghost(park.id, sport)) store.setGhost(park.id, sport, recording);
  lastResult = { frames: recording.slice() };
  $('#resPark').textContent = `${park.name} · ${sport === 'ski' ? 'Skis' : 'Snowboard'}`;
  $('#resScore').textContent = fmt(score);
  $('#resPB').textContent = prevBest ? 'New personal best' : 'First run logged';
  $('#resPB').classList.toggle('show', pb);
  const stat = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
  $('#resStats').innerHTML = [
    stat('Time', fmtTime(runTime)),
    stat('Best trick', s.best ? esc(s.best.name) : '—'),
    stat('Tricks landed', s.tricks + s.rails),
    stat('Total air', s.airtime.toFixed(1) + ' s'),
    stat('Biggest air', s.bestAir.toFixed(2) + ' s'),
    stat('Top speed', Math.round(s.topSpeed * 3.6) + ' km/h'),
    stat('Rail distance', s.railDist.toFixed(0) + ' m'),
    stat('Bails', s.bails),
  ].join('');
  const board = store.board(park.id, sport);
  $('#resBoard').innerHTML = board.map((e, i) => `<li class="${i === rank ? 'me' : ''}">${esc(e.name)} <small>${fmtTime(e.time)}</small><b>${fmt(e.score)}</b></li>`).join('');
  show('results');
  renderRiderCard();
}
$('#againBtn').addEventListener('click', () => { show(null); startRun(); });
$('#resParks').addEventListener('click', () => goScreen('parks'));
$('#resMenu').addEventListener('click', goMenu);
$('#replayBtn').addEventListener('click', () => startReplay(lastResult && lastResult.frames));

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
}
$('#rpPlay').addEventListener('click', () => { replay.playing = !replay.playing; $('#rpPlay').textContent = replay.playing ? '❚❚' : '▶'; });
$('#rpSpeed').addEventListener('click', () => { replay.speed = replay.speed === 1 ? 0.5 : replay.speed === 0.5 ? 0.25 : 1; $('#rpSpeed').textContent = replay.speed + '×'; });
$('#rpCam').addEventListener('click', () => { replay.cam = (replay.cam + 1) % 2; $('#rpCam').textContent = replay.cam ? 'Cam: Chase' : 'Cam: Film'; replay.tripodZ = -1e9; });
$('#rpExit').addEventListener('click', () => { overlay('replayUI', false); showResults2(); });
$('#rpScrub').addEventListener('input', (e) => { replay.t = (e.target.value / 1000) * replay.end; replay.tripodZ = -1e9; });
function showResults2() { state = 'results'; show('results'); }

const fr = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), crouch: 0, grab: 0, bail: 0 };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), rpVel = new THREE.Vector3();
function sampleFrames(frames, t, out) {
  let lo = 0, hi = frames.length - 1;
  if (t <= frames[0][0]) hi = 0;
  else if (t >= frames[hi][0]) lo = hi;
  else {
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (frames[m][0] <= t) lo = m; else hi = m; }
  }
  const a = frames[lo], b = frames[hi];
  const f = hi === lo ? 0 : (t - a[0]) / (b[0] - a[0]);
  out.pos.set(a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f);
  qa.set(a[4], a[5], a[6], a[7]); qb.set(b[4], b[5], b[6], b[7]);
  out.quat.slerpQuaternions(qa, qb, f);
  out.crouch = a[8] + (b[8] - a[8]) * f;
  out.grab = a[9]; out.bail = a[10];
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
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}
function updateGrabHint() {
  const g = GRAB_NAMES[sport];
  $('#grabHint').innerHTML = `<span><kbd>J</kbd>${g[0]}</span><span><kbd>K</kbd>${g[1]}</span><span><kbd>L</kbd>${g[2]}</span><span><kbd>C</kbd>Camera</span><span><kbd>R</kbd>Restart</span>`;
  $$('[data-touch]').forEach((b) => { const k = b.dataset.touch; if (k !== 'pop') b.textContent = g[+k - 1]; });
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
const hudScore = $('#hudScore'), hudCombo = $('#hudCombo'), hudTime = $('#hudTime'), hudSpeed = $('#hudSpeed'), progDot = $('#progDot'), progGhost = $('#progGhost');
function updateHud() {
  hudScore.textContent = fmt(player.score);
  const c = player.combo;
  if (c.count > 0) {
    hudCombo.classList.add('show');
    hudCombo.querySelector('span').textContent = `${fmt(c.pot)} × ${player.comboMult().toFixed(1)}`;
    hudCombo.querySelector('i').style.transform = `scaleX(${clamp(c.timer / 3.2, 0, 1)})`;
  } else hudCombo.classList.remove('show');
  hudTime.textContent = fmtTime(runTime);
  hudSpeed.textContent = Math.round(player.speed * 3.6);
  progDot.style.top = clamp(player.pos.z / park.length, 0, 1) * 100 + '%';
  const g = player.grab;
  $$('#grabHint span').forEach((s, i) => s.classList.toggle('on', i === g - 1));
}

// ------------------------------------------------------------------ camera
function snapCamera() {
  const t = player.com;
  camPos.set(t.x - camDir.x * 6.5, t.y + 2.6, t.z - camDir.z * 6.5);
  camLook.copy(t);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

function chaseCamera(dt, target, vel, heading, far = false) {
  tmpV.set(vel.x, 0, vel.z);
  if (tmpV.lengthSq() < 1) tmpV.set(Math.sin(heading), 0, Math.cos(heading));
  tmpV.normalize();
  camDir.lerp(tmpV, 1 - Math.exp(-2.8 * dt)).normalize();
  const mode = far ? 1 : camMode;
  const dist = mode === 0 ? 6.6 : mode === 1 ? 11 : 4.2;
  const height = mode === 0 ? 2.5 : mode === 1 ? 5 : 1.4;
  tmpV2.set(target.x - camDir.x * dist, target.y + height, target.z - camDir.z * dist);
  const gy = world.height(tmpV2.x, tmpV2.z) + 1.1;
  if (tmpV2.y < gy) tmpV2.y = gy;
  camPos.lerp(tmpV2, 1 - Math.exp(-7 * dt));
  if (camPos.y < gy) camPos.y = gy;
  camera.position.copy(camPos);
  tmpV2.set(target.x + camDir.x * 3, target.y + 0.4, target.z + camDir.z * 3);
  camLook.lerp(tmpV2, 1 - Math.exp(-10 * dt));
  camera.lookAt(camLook);
  const fov = 60 + clamp(vel.length() * 0.55, 0, 16);
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-3 * dt));
  camera.updateProjectionMatrix();
}

function filmCamera(dt, target) {
  // fixed "tripod" shots along the course
  if (target.z > replay.tripodZ + 6 || target.z < replay.tripodZ - 60) {
    const seg = Math.floor(target.z / 42);
    const z = (seg + 1) * 42 + 6;
    const side = seg % 2 ? 1 : -1;
    const x = clamp(target.x + side * (10 + (seg % 3) * 3), -park.halfW + 2, park.halfW - 2);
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
function menuCamera(dt, locker) {
  menuAngle += dt * (locker ? 0.25 : 0.12);
  const t = player.com;
  const r = locker ? 3.6 : 6.5;
  const a = locker ? Math.sin(menuAngle) * 0.9 : Math.PI * 0.74 + Math.sin(menuAngle * 1.6) * 0.35; // uphill side, looking down the park
  camera.position.set(t.x + Math.sin(a) * r, t.y + (locker ? 0.5 : 0.9), t.z + Math.cos(a) * r);
  startTarget.copy(t);
  if (innerWidth > 700) {
    // keep the rider on the right side of the screen, away from the menu
    tmpV.set(Math.cos(a), 0, -Math.sin(a));
    startTarget.addScaledVector(tmpV, locker ? -1.2 : -2.4);
  } else startTarget.y -= locker ? 1.1 : 1.4;
  camera.lookAt(startTarget.x, startTarget.y + (locker ? -0.1 : 1.1), startTarget.z);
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
let last = performance.now();
const idleInput = { steer: 0, flip: 0, tuck: false, brake: false, jump: false, jumpPressed: false, grab: 0 };

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // global keys
  if (input.hit('Escape')) { if (state === 'play') pause(); else if (state === 'paused') resume(); }
  if (input.hit('KeyF') && state === 'gondola') startRun();
  if (input.hit('KeyR') && (state === 'play' || state === 'paused' || state === 'finishing')) { show(null); startRun(); }
  if (input.hit('KeyC') && (state === 'play' || state === 'finishing')) { camMode = (camMode + 1) % 3; toast(['Chase cam', 'Far cam', 'Close cam'][camMode]); }

  const inp = input.read();
  if (world) world.update(dt);

  if (state === 'play' || state === 'finishing' || state === 'results') {
    const live = state === 'play' ? inp : idleInput;
    acc += dt;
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
          recording.push([runTime, c.x, c.y, c.z, q.x, q.y, q.z, q.w, player.crouch, player.grab, player.mode === 'bail' ? 1 : 0]);
        }
      }
    }
    if (state === 'finishing') {
      finishTimer += dt;
      if (finishTimer > 2.2 || performance.now() - finishAt > 3000) showResults();
    }
    riderModel.root.position.copy(player.com);
    riderModel.root.quaternion.copy(player.viewQuat);
    riderModel.update({ crouch: player.crouch, grab: player.grab, bail: player.mode === 'bail', t: player.time }, dt);

    // ghost
    if (state === 'play' && ghostFrames) {
      if (runTime <= ghostEnd) {
        sampleFrames(ghostFrames, runTime, fr);
        ghostModel.root.visible = true;
        ghostModel.root.position.copy(fr.pos);
        ghostModel.root.quaternion.copy(fr.quat);
        ghostModel.update({ crouch: fr.crouch, grab: fr.grab, bail: fr.bail, t: runTime }, dt);
        progGhost.style.top = clamp(fr.pos.z / park.length, 0, 1) * 100 + '%';
      } else ghostModel.root.visible = false;
    }

    if (player.spraying > 0 && player.mode === 'ground') spray.emit(player.pos, player.vel, Math.ceil(player.spraying * 3), 2.5, 1.6);
    if (state === 'results') menuCamera(dt, false);
    else chaseCamera(dt, player.com, player.vel, player.heading);
    if (state === 'play') updateHud();
    sfx.update(player.speed, player.spraying, player.mode === 'air');
  } else if (state === 'paused') {
    // frozen
  } else if (state === 'replay') {
    if (replay.playing) replay.t += dt * replay.speed;
    if (replay.t > replay.end) { replay.t = replay.end; replay.playing = false; $('#rpPlay').textContent = '▶'; }
    sampleFrames(replay.frames, replay.t, fr);
    riderModel.root.position.copy(fr.pos);
    riderModel.root.quaternion.copy(fr.quat);
    riderModel.update({ crouch: fr.crouch, grab: fr.grab, bail: fr.bail, t: replay.t }, dt);
    $('#rpScrub').value = Math.round((replay.t / replay.end) * 1000);
    if (replay.cam === 0) filmCamera(dt, fr.pos);
    else {
      sampleFrames(replay.frames, Math.max(0, replay.t - 0.1), { pos: tmpV2, quat: tmpQ });
      rpVel.copy(fr.pos).sub(tmpV2).multiplyScalar(10);
      chaseCamera(dt, fr.pos, rpVel, 0);
    }
  } else if (state === 'gondola') {
    gondolaCamera(dt);
    riderModel.update({ crouch: 0.2, grab: 0, bail: false, t: now / 1000, idle: true }, dt);
  } else if (world && player) {
    // menus: rider idles at the top of the park
    riderModel.root.position.copy(player.com);
    riderModel.root.quaternion.copy(player.viewQuat);
    riderModel.update({ crouch: 0.2, grab: 0, bail: false, t: now / 1000, idle: true }, dt);
    menuCamera(dt, state === 'locker');
  }

  spray.update(dt);
  snowfall.update(dt, camera.position);
  sky.position.copy(camera.position);
  const focus = player ? player.com : camera.position;
  sun.position.set(focus.x + sunDir.x * 120, focus.y + sunDir.y * 120, focus.z + sunDir.z * 120);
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
  loadPark(park);
  setSport(sport);
  renderRiderCard();
  goMenu();
  requestAnimationFrame((t) => { last = t; frame(t); });
}

try {
  boot();
  window.__cork9 = { snap: snapCamera, get player() { return player; }, get world() { return world; }, get state() { return state; }, startRun, selectPark, PARKS, input };
} catch (err) {
  console.error(err);
  $('#loadMsg').textContent = 'Could not start the game: ' + err.message + '. Your browser needs WebGL.';
}
