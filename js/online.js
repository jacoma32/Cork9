// Online play: profiles, leaderboards, room-code multiplayer and ranked matchmaking.
// Uses Supabase (database functions + Realtime channels). Other riders are only ever
// drawn as ghosts, so nothing here touches physics.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';
let clientP = null;
function client() {
  if (window.__cork9FakeNet) return Promise.resolve(window.__cork9FakeNet);
  if (!clientP) {
    clientP = import(SDK).then((m) => m.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { params: { eventsPerSecond: 30 } },
    }));
    clientP.catch(() => { clientP = null; });
  }
  return clientP;
}
async function rpc(fn, args) {
  const sb = await client();
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message || String(error));
  return data;
}

export const TIERS = [
  [0, 'Bronze', '#c27c4a'], [900, 'Silver', '#b8c4d0'], [1050, 'Gold', '#f5c24b'],
  [1200, 'Platinum', '#5fd6c8'], [1350, 'Diamond', '#7cb7ff'], [1500, 'Legend', '#ff6b3d'],
];
export function tier(r) { let t = TIERS[0]; for (const x of TIERS) if (r >= x[0]) t = x; return { name: t[1], color: t[2] }; }

export function randomCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = ''; const b = crypto.getRandomValues(new Uint8Array(5));
  for (const x of b) s += A[x % A.length];
  return s;
}
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');

export class Online {
  constructor(store) { this.store = store; this.profile = store.data.online || null; this.me = null; }

  // create (once) and return this device's online profile for the signed-in account
  async ensure(name) {
    if (this.profile && this.profile.id) return this.profile;
    const secret = hex(24);
    const id = await rpc('register_player', { p_name: name, p_secret: secret });
    const sb = await client();
    const { data } = await sb.from('players').select('id,name,rating').eq('id', id).single();
    this.profile = { id, secret, name: data ? data.name : name };
    this.store.data.online = this.profile; this.store.save();
    return this.profile;
  }
  async refresh() {
    if (!this.profile) return null;
    const sb = await client();
    const { data, error } = await sb.from('players').select('id,name,rating,ranked_played,ranked_wins').eq('id', this.profile.id).single();
    if (error) throw new Error(error.message);
    this.me = data;
    return data;
  }
  async submitScore(park, sport, score, time) {
    const p = await this.ensure(this.store.data.onlineName || 'Rider');
    await rpc('submit_score', { p_id: p.id, p_secret: p.secret, p_park: park, p_sport: sport, p_score: Math.round(score), p_time: Math.max(10, Math.min(3600, time)) });
  }
  leaderboard(park, sport) { return rpc('leaderboard', { p_park: park, p_sport: sport, p_limit: 50 }); }
  ratingBoard() { return rpc('rating_leaderboard', { p_limit: 50 }); }
  async submitRanked(match, expected, score) {
    const p = this.profile;
    return rpc('submit_ranked', { p_id: p.id, p_secret: p.secret, p_match: match, p_expected: expected, p_score: Math.round(score) });
  }

  // ---------------- realtime room (room-code multiplayer and ranked races)
  async joinRoom(code, info, h) {
    const sb = await client();
    const ch = sb.channel(`cork9:room:${code}`, { config: { broadcast: { self: false, ack: false }, presence: { key: this.profile.id } } });
    const room = new Room(ch, code, this.profile.id, info, h);
    await room.subscribe();
    return room;
  }

  // ---------------- ranked queue: everyone in the queue runs the same pairing rule,
  // so both riders agree on the match without a server
  async findMatch(info, h) {
    const sb = await client();
    const ch = sb.channel('cork9:ranked', { config: { presence: { key: this.profile.id } } });
    const q = { ch, done: false, since: Date.now(), timer: 0 };
    const me = this.profile.id;
    const check = () => {
      if (q.done) return;
      const st = ch.presenceState();
      const list = Object.values(st).map((a) => a[0]).filter((x) => x && x.id && !x.matched);
      const now = Date.now();
      list.sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : 1));
      const used = new Set();
      for (const a of list) {
        if (used.has(a.id)) continue;
        let best = null;
        const win = (x) => 100 + 20 * Math.max(0, (now - x.since) / 1000);
        for (const b of list) {
          if (b.id === a.id || used.has(b.id)) continue;
          const d = Math.abs(a.rating - b.rating);
          if (d <= Math.max(win(a), win(b)) && (!best || d < best.d)) best = { b, d };
        }
        if (!best) continue;
        used.add(a.id); used.add(best.b.id);
        if (a.id === me || best.b.id === me) {
          const pair = [a, best.b].sort((x, y) => (x.id < y.id ? -1 : 1));
          const code = 'R' + pair.map((x) => x.id.slice(0, 6)).join('') + Math.min(a.since, best.b.since).toString(36);
          q.done = true;
          clearInterval(q.timer);
          ch.untrack().finally(() => sb.removeChannel(ch));
          h.onMatch({ code, players: pair, host: pair[0].id === me });
          return;
        }
      }
      if (h.onTick) h.onTick({ waiting: list.length, window: Math.round(win0()) });
    };
    const win0 = () => 100 + 20 * (Date.now() - q.since) / 1000;
    ch.on('presence', { event: 'sync' }, check);
    await new Promise((res, rej) => ch.subscribe((s) => { if (s === 'SUBSCRIBED') res(); else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') rej(new Error('Could not reach the ranked queue')); }));
    await ch.track({ id: me, name: info.name, rating: info.rating, since: q.since });
    q.timer = setInterval(check, 1000);
    return { cancel: () => { q.done = true; clearInterval(q.timer); ch.untrack().finally(() => sb.removeChannel(ch)); } };
  }
}

// A race room. Presence carries who is here (name, rating, sport, ready, joined time);
// broadcast carries the start signal, live rider states (~12/s) and finishes.
class Room {
  constructor(ch, code, myId, info, h) {
    this.ch = ch; this.code = code; this.myId = myId; this.info = { ...info, id: myId, joined: Date.now() }; this.h = h;
    this.peers = new Map(); // id -> { info, last state, finished }
    this.ch.on('presence', { event: 'sync' }, () => this._sync());
    this.ch.on('broadcast', { event: 'start' }, ({ payload }) => h.onStart && h.onStart(payload));
    this.ch.on('broadcast', { event: 'st' }, ({ payload }) => { const p = this.peers.get(payload.id); if (p) { p.st = payload; p.stAt = performance.now(); } h.onState && h.onState(payload); });
    this.ch.on('broadcast', { event: 'fin' }, ({ payload }) => { const p = this.peers.get(payload.id); if (p) p.fin = payload; h.onFinish && h.onFinish(payload); });
    this.ch.on('broadcast', { event: 'park' }, ({ payload }) => h.onPark && h.onPark(payload));
  }
  subscribe() {
    return new Promise((res, rej) => this.ch.subscribe(async (s) => {
      if (s === 'SUBSCRIBED') { await this.ch.track(this.info); res(); }
      else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') rej(new Error('Could not connect to the room'));
    }));
  }
  _sync() {
    const st = this.ch.presenceState();
    const seen = new Set();
    for (const [id, arr] of Object.entries(st)) {
      const info = arr[0]; if (!info) continue;
      seen.add(id);
      if (id === this.myId) continue;
      const p = this.peers.get(id);
      if (p) p.info = info; else this.peers.set(id, { info, st: null, fin: null });
    }
    for (const id of [...this.peers.keys()]) if (!seen.has(id)) { this.peers.delete(id); this.h.onLeave && this.h.onLeave(id); }
    this.h.onPeers && this.h.onPeers(this.members());
  }
  members() {
    const all = [this.info, ...[...this.peers.values()].map((p) => p.info)];
    return all.sort((a, b) => a.joined - b.joined || (a.id < b.id ? -1 : 1));
  }
  isHost() { const m = this.members(); return m.length > 0 && m[0].id === this.myId; }
  update(info) { Object.assign(this.info, info); return this.ch.track(this.info); }
  send(event, payload) { return this.ch.send({ type: 'broadcast', event, payload }); }
  leave() { try { this.ch.untrack(); } catch {} return client().then((sb) => sb.removeChannel(this.ch)); }
}
