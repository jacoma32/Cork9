import { DEFAULT_LOOK } from './rider.js';
import { DEFAULT_EQUIP, STARTER_OWNED } from './shop.js';

const DEF = {
  sport: 'ski',
  park: 'birch',
  look: { ...DEFAULT_LOOK },
  coins: 500,
  owned: [...STARTER_OWNED],
  equip: { ...DEFAULT_EQUIP },
  settings: {
    sound: true, volume: 0.8, ghost: true, invertFlip: false, shadows: true, quality: 'high',
    camera: 'normal', units: 'kmh', trails: true, hints: true, shake: true, assist: true, realisticAir: true,
  },
  boards: {},
  stats: { runs: 0, tricks: 0, airtime: 0, bestScore: 0 },
};

// Per-account saved data
export class Store {
  constructor(userId) {
    this.uid = userId;
    this.key = `cork9.u.${userId}`;
    let d = {};
    try { d = JSON.parse(localStorage.getItem(this.key)) || {}; } catch { d = {}; }
    const base = JSON.parse(JSON.stringify(DEF));
    this.data = {
      ...base, ...d,
      look: { ...base.look, ...(d.look || {}) },
      settings: { ...base.settings, ...(d.settings || {}) },
      equip: { ...base.equip, ...(d.equip || {}) },
      stats: { ...base.stats, ...(d.stats || {}) },
      owned: [...new Set([...(d.owned || []), ...STARTER_OWNED])],
      boards: d.boards || {},
    };
  }
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch { /* storage full or blocked */ } }
  board(park, sport) { return this.data.boards[`${park}.${sport}`] || []; }
  best(park, sport) { const b = this.board(park, sport); return b.length ? b[0].score : 0; }
  addRun(park, sport, entry) {
    const k = `${park}.${sport}`;
    const arr = (this.data.boards[k] || []).slice();
    arr.push(entry);
    arr.sort((a, b) => b.score - a.score);
    this.data.boards[k] = arr.slice(0, 8);
    this.save();
    return this.data.boards[k].indexOf(entry);
  }
  ghost(park, sport) {
    try { return JSON.parse(localStorage.getItem(`cork9.g.${this.uid}.${park}.${sport}`)); } catch { return null; }
  }
  setGhost(park, sport, frames) {
    try {
      const packed = frames.map((f) => f.map((v, i) => (i < 4 ? Math.round(v * 100) / 100 : Math.round(v * 1000) / 1000)));
      localStorage.setItem(`cork9.g.${this.uid}.${park}.${sport}`, JSON.stringify(packed));
    } catch { /* ignore */ }
  }
  clearScores(parks) {
    this.data.boards = {};
    for (const p of parks) for (const s of ['ski', 'board']) localStorage.removeItem(`cork9.g.${this.uid}.${p.id}.${s}`);
    this.save();
  }
}
