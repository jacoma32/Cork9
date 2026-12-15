import { DEFAULT_LOOK } from './rider.js';

const KEY = 'cork9.v1';
const DEF = {
  name: 'Rider',
  sport: 'ski',
  park: 'birch',
  look: { ...DEFAULT_LOOK },
  settings: { sound: true, ghost: true, invertFlip: false, shadows: true },
  boards: {},
};

export class Store {
  constructor() {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { d = {}; }
    this.data = {
      ...JSON.parse(JSON.stringify(DEF)),
      ...d,
      look: { ...DEF.look, ...(d.look || {}) },
      settings: { ...DEF.settings, ...(d.settings || {}) },
      boards: d.boards || {},
    };
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage full or blocked */ } }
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
    try { return JSON.parse(localStorage.getItem(`cork9.ghost.${park}.${sport}`)); } catch { return null; }
  }
  setGhost(park, sport, frames) {
    try {
      const packed = frames.map((f) => f.map((v, i) => (i < 4 ? Math.round(v * 100) / 100 : Math.round(v * 1000) / 1000)));
      localStorage.setItem(`cork9.ghost.${park}.${sport}`, JSON.stringify(packed));
    } catch { /* ignore */ }
  }
}
