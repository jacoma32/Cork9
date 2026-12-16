// Park definitions for Cork9.
// Coordinates: the run starts near z = 0 and goes downhill toward +z.
// x = 0 is the middle of the park. Features:
//   ['k', size, z, x]           kicker (S, M, L, XL, XXL)
//   ['rail', z, x, length]      rail with a small on-ramp
//   ['box', z, x, length]       wide box with a small on-ramp
//   ['d', z, x, height]         table drop (ride up, fly off the cliff)

// Lt = takeoff length, Ht = lip height, G = deck (gap) length, Ll = landing length, w = takeoff width,
// D = how far the hill steps down under the landing (jumps are built on stepped terrain, like real slopestyle courses).
// Sizes are tuned so that 85–150 km/h (S) up to 125–150 km/h (XXL) lands on the steep part of the landing: 4–13 m above the lip.
export const KICKERS = {
  S:   { Lt: 9,    Ht: 4.6,  G: 47, Ll: 95,  D: 31, w: 12, runIn: 90, inrun: 8 },
  M:   { Lt: 10.5, Ht: 6.2,  G: 59, Ll: 100, D: 46, w: 13, runIn: 105, inrun: 13 },
  L:   { Lt: 12,   Ht: 7.8,  G: 68, Ll: 110, D: 61, w: 15, runIn: 120, inrun: 19 },
  XL:  { Lt: 18,   Ht: 8.5,  G: 80, Ll: 145, D: 71, w: 17, runIn: 140, inrun: 26 },
  XXL: { Lt: 22,   Ht: 10,   G: 95, Ll: 135, D: 71, w: 20, runIn: 160, inrun: 32 },
};

export const PARKS = [
  {
    id: 'birch', name: 'Birch Yard', tag: 'Open Session',
    desc: 'A long open session: 17 kickers from S to XL with rail zones in between. Find your line.',
    difficulty: 1, grade: 0.25, length: 3600, halfW: 46, seed: 11, curve: 100,
    accent: '#ff5a36', rock: '#5d6470', clouds: 0.35, treeDensity: 1,
    light: { sunDir: [0.5, 0.62, 0.6], sunColor: '#fff1d6', sunInt: 2.8, hemiSky: '#d8e9ff', hemiGround: '#90a6c2', hemiInt: 1.0, skyTop: '#2563d6', skyHorizon: '#cfe5ff', fog: 0.0005, snow: 0.1, exposure: 1.0 },
    features: [
      ['k', 'S', 80, 0],
      ['box', 230, -10, 16], ['rail', 230, 10, 18],
      ['k', 'S', 320, 0],
      ['k', 'M', 470, 0],
      ['rail', 620, 0, 24],
      ['k', 'M', 720, 0],
      ['k', 'S', 880, -12], ['k', 'M', 880, 12],
      ['box', 1040, -9, 20], ['rail', 1040, 9, 22],
      ['k', 'L', 1140, 0],
      ['d', 1320, -14, 4], ['rail', 1320, 12, 20],
      ['k', 'L', 1420, 0],
      ['rail', 1590, -8, 26], ['rail', 1590, 8, 26],
      ['k', 'M', 1680, -12], ['k', 'L', 1680, 13],
      ['k', 'L', 1860, 0],
      ['box', 2030, 0, 28],
      ['k', 'XL', 2110, 0],
      ['k', 'L', 2300, 0],
      ['rail', 2470, -10, 20], ['box', 2470, 10, 20],
      ['k', 'XL', 2550, 0],
      ['k', 'L', 2740, -12], ['k', 'M', 2740, 13],
      ['rail', 2910, 0, 30],
      ['k', 'XL', 3000, 0],
      ['k', 'L', 3190, 0],
      ['box', 3360, -9, 18], ['rail', 3360, 9, 18],
    ],
    glades: [],
  },
  {
    id: 'ironpeak', name: 'Ironpeak Line', tag: 'Pro Grounds',
    desc: 'Big lines and precise landings: XLs and two XXLs in golden light. Bring speed.',
    difficulty: 3, grade: 0.27, length: 2100, halfW: 46, seed: 23, curve: 70,
    accent: '#ffb020', rock: '#6a5d58', clouds: 0.2, treeDensity: 0.9,
    light: { sunDir: [-0.62, 0.3, 0.72], sunColor: '#ffc68a', sunInt: 3.0, hemiSky: '#ffe0c0', hemiGround: '#8a88aa', hemiInt: 0.95, skyTop: '#2f4f9c', skyHorizon: '#ffd3a3', fog: 0.0004, snow: 0, exposure: 1.05 },
    features: [
      ['k', 'L', 100, 0],
      ['k', 'XL', 230, 0],
      ['rail', 380, -9, 26], ['rail', 380, 9, 26],
      ['k', 'XL', 460, 0],
      ['k', 'XXL', 620, 0],
      ['box', 830, 0, 30],
      ['k', 'XL', 920, 0],
      ['k', 'XXL', 1110, 0],
      ['rail', 1330, -9, 24], ['rail', 1330, 9, 24],
      ['k', 'XL', 1420, 0],
    ],
    glades: [],
  },
  {
    id: 'frostfall', name: 'Frostfall Ridge', tag: 'Backcountry',
    desc: 'Natural drops, tree glades and powder faces on a long, wild descent.',
    difficulty: 2, grade: 0.28, length: 2500, halfW: 56, seed: 37, curve: 120,
    accent: '#38bdf8', rock: '#545c68', clouds: 0.9, treeDensity: 1.3,
    light: { sunDir: [0.25, 0.8, 0.35], sunColor: '#eaf1ff', sunInt: 1.3, hemiSky: '#e6edf7', hemiGround: '#a5b3c6', hemiInt: 1.55, skyTop: '#8a9fba', skyHorizon: '#dbe3ec', fog: 0.0017, snow: 1, exposure: 1.0 },
    features: [
      ['d', 100, 0, 4],
      ['d', 230, -14, 5], ['k', 'M', 230, 14],
      ['d', 380, 0, 6],
      ['k', 'L', 500, 0],
      ['d', 660, -12, 7], ['rail', 660, 14, 18],
      ['d', 800, 0, 5],
      ['k', 'L', 1060, -14], ['k', 'XL', 1060, 14],
      ['d', 1250, 0, 8],
      ['k', 'M', 1380, -13], ['d', 1380, 14, 5],
      ['d', 1530, 0, 6],
      ['k', 'XL', 1640, 0],
      ['d', 1810, -12, 6], ['box', 1810, 12, 22],
      ['d', 1950, 0, 9],
      ['k', 'L', 2080, 0],
      ['d', 2380, 0, 6],
    ],
    glades: [[895, 1000, 55], [2245, 2345, 45]],
  },
  {
    id: 'copper', name: 'Copper Canyon', tag: 'Sunset Slopestyle',
    desc: 'A 5.3 km slopestyle line between red rock walls: 17 kickers, rail zones and a run of XLs to finish.',
    difficulty: 2, grade: 0.25, length: 3800, halfW: 44, seed: 53, curve: 110,
    accent: '#ff7a2f', rock: '#9a4f33', clouds: 0.45, treeDensity: 0.55,
    light: { sunDir: [-0.78, 0.2, 0.58], sunColor: '#ff9554', sunInt: 2.7, hemiSky: '#ffcf9e', hemiGround: '#8a5f55', hemiInt: 0.95, skyTop: '#3a3d8c', skyHorizon: '#ffaa6a', fog: 0.0006, snow: 0, exposure: 1.05 },
    features: [
      ['rail', 80, 0, 20],
      ['k', 'S', 160, 0],
      ['box', 300, -8, 18], ['rail', 300, 8, 20],
      ['k', 'M', 380, 0],
      ['k', 'M', 540, -11], ['k', 'S', 540, 12],
      ['rail', 650, 0, 28],
      ['k', 'L', 730, 0],
      ['d', 850, -12, 4], ['rail', 850, 10, 22],
      ['k', 'L', 940, 0],
      ['box', 1060, -9, 22], ['box', 1060, 9, 22],
      ['k', 'L', 1140, -11], ['k', 'M', 1140, 12],
      ['k', 'XL', 1300, 0],
      ['rail', 1440, 0, 32],
      ['k', 'L', 1520, 0],
      ['k', 'XL', 1680, 0],
      ['box', 1820, -9, 24], ['rail', 1820, 9, 24],
      ['k', 'L', 1900, -11], ['k', 'L', 1900, 12],
      ['k', 'XL', 2060, 0],
      ['rail', 2200, 0, 34],
      ['k', 'XL', 2280, 0],
      ['k', 'L', 2440, 0],
      ['rail', 2570, -9, 26], ['rail', 2570, 9, 26],
      ['k', 'XL', 2650, 0],
      ['k', 'L', 2800, -11], ['k', 'M', 2800, 12],
      ['box', 2930, 0, 30],
      ['k', 'XL', 3020, 0],
      ['k', 'XXL', 3180, 0],
      ['rail', 3420, -9, 24], ['rail', 3420, 9, 24],
    ],
    glades: [],
  },
  {
    id: 'aurora', name: 'Aurora Basin', tag: 'Night Session',
    desc: 'Over 4 km under the northern lights: a rail garden up top, then XLs and an XXL.',
    difficulty: 2, grade: 0.26, length: 3000, halfW: 46, seed: 71, curve: 100,
    accent: '#a855f7', rock: '#3f4660', clouds: 0, treeDensity: 1.1, aurora: true, stars: true, lamps: true,
    light: { sunDir: [0.35, 0.35, -0.85], sunColor: '#b8c8ff', sunInt: 1.5, hemiSky: '#7d90c8', hemiGround: '#2c3458', hemiInt: 1.15, skyTop: '#040a22', skyHorizon: '#2a3d72', fog: 0.0009, snow: 0.25, exposure: 1.25 },
    features: [
      ['box', 70, -12, 14], ['rail', 70, 0, 16], ['box', 70, 12, 14],
      ['rail', 140, -8, 22], ['rail', 140, 8, 22],
      ['k', 'S', 220, 0],
      ['box', 310, -10, 24], ['rail', 310, 10, 26],
      ['k', 'M', 380, 0],
      ['k', 'L', 530, 0],
      ['rail', 660, 0, 30],
      ['k', 'L', 740, -12], ['k', 'L', 740, 13],
      ['k', 'XL', 900, 0],
      ['box', 1050, -10, 22], ['rail', 1050, 10, 22],
      ['k', 'XL', 1130, 0],
      ['k', 'L', 1290, -12], ['k', 'XL', 1290, 13],
      ['rail', 1450, -8, 28], ['rail', 1450, 8, 28],
      ['k', 'XL', 1540, 0],
      ['k', 'XXL', 1700, 0],
      ['box', 1930, 0, 30],
      ['k', 'XL', 2020, 0],
      ['k', 'XXL', 2180, 0],
      ['rail', 2410, -9, 26], ['rail', 2410, 9, 26],
      ['k', 'XL', 2500, 0],
      ['k', 'XXL', 2660, 0],
    ],
    glades: [],
  },
  {
    id: 'titan', name: 'Titan Big Air', tag: 'Big Air',
    desc: 'Drop fast, go big: a warm-up L and three XXL big-air hits with up to 7 s of hang time.',
    difficulty: 3, grade: 0.30, length: 1500, halfW: 42, seed: 89, curve: 40,
    accent: '#22d3ee', rock: '#59606b', clouds: 0.6, treeDensity: 0.8,
    light: { sunDir: [0.3, 0.85, 0.4], sunColor: '#ffffff', sunInt: 2.9, hemiSky: '#d6e8ff', hemiGround: '#8aa0bf', hemiInt: 1.0, skyTop: '#1a56cc', skyHorizon: '#c4e1ff', fog: 0.0005, snow: 0, exposure: 1.0 },
    features: [
      ['k', 'L', 120, 0],
      ['k', 'XXL', 280, 0],
      ['k', 'XXL', 520, 0],
      ['k', 'XXL', 760, 0],
      ['rail', 990, -8, 24], ['rail', 990, 8, 24],
    ],
    glades: [],
  },
  {
    id: 'village', name: 'Lindenhof Village', tag: 'Street Session',
    desc: 'Ride down an alpine village street: kickers, rails and roof-height drops between the chalets.',
    difficulty: 2, grade: 0.23, length: 2600, halfW: 32, seed: 101, curve: 80, village: true, lamps: true,
    accent: '#e11d48', rock: '#6b6460', clouds: 0.4, treeDensity: 0.6,
    light: { sunDir: [-0.55, 0.38, 0.74], sunColor: '#ffd2a1', sunInt: 2.7, hemiSky: '#ffe6cc', hemiGround: '#8d8fa8', hemiInt: 1.0, skyTop: '#3462b8', skyHorizon: '#ffd9b5', fog: 0.0006, snow: 0.15, exposure: 1.05 },
    features: [
      ['k', 'S', 90, 0],
      ['rail', 200, -7, 18], ['box', 200, 7, 18],
      ['k', 'M', 290, 0],
      ['d', 410, 0, 4],
      ['k', 'M', 520, 0],
      ['rail', 640, 0, 26],
      ['k', 'L', 720, 0],
      ['box', 860, -7, 22], ['rail', 860, 7, 22],
      ['k', 'L', 950, 0],
      ['k', 'M', 1110, 0],
      ['rail', 1230, 0, 30],
      ['k', 'L', 1310, 0],
      ['d', 1460, 0, 5],
      ['k', 'XL', 1580, 0],
      ['box', 1740, -7, 24], ['rail', 1740, 7, 24],
      ['k', 'L', 1830, 0],
      ['k', 'XL', 1990, 0],
      ['rail', 2150, -7, 26], ['rail', 2150, 7, 26],
      ['k', 'L', 2240, 0],
    ],
    glades: [],
  },
  {
    id: 'pinewood', name: 'Pinewood Rails', tag: 'Woodland Rail Park',
    desc: '4.2 km of long steel through the pines: rails and boxes, natural shelves and a few kickers.',
    difficulty: 2, grade: 0.24, length: 3000, halfW: 38, seed: 113, curve: 90,
    accent: '#16a34a', rock: '#5a5e55', clouds: 0.55, treeDensity: 1.8,
    light: { sunDir: [0.4, 0.55, 0.72], sunColor: '#fff4dc', sunInt: 2.4, hemiSky: '#d9ead9', hemiGround: '#7f927f', hemiInt: 1.1, skyTop: '#3a6ec2', skyHorizon: '#d8e8f0', fog: 0.0009, snow: 0.35, exposure: 1.0 },
    features: [
      ['rail', 80, 0, 30],
      ['box', 160, -8, 24], ['rail', 160, 8, 30],
      ['d', 260, 0, 4],
      ['rail', 340, -8, 36], ['box', 340, 8, 30],
      ['k', 'S', 440, 0],
      ['rail', 560, 0, 42],
      ['box', 650, -10, 26], ['box', 650, 10, 26],
      ['k', 'M', 740, 0],
      ['rail', 860, -8, 40], ['rail', 860, 8, 40],
      ['d', 960, 0, 5],
      ['box', 1040, 0, 44],
      ['k', 'L', 1130, 0],
      ['rail', 1270, -9, 34], ['box', 1270, 9, 30],
      ['rail', 1370, 0, 46],
      ['k', 'M', 1470, 0],
      ['d', 1590, -10, 5], ['rail', 1590, 10, 36],
      ['box', 1690, 0, 40],
      ['k', 'L', 1780, 0],
      ['rail', 1920, -8, 42], ['rail', 1920, 8, 42],
      ['k', 'XL', 2010, 0],
      ['box', 2180, -9, 32], ['rail', 2180, 9, 38],
      ['rail', 2280, 0, 50],
      ['k', 'L', 2380, 0],
      ['rail', 2520, -8, 36], ['box', 2520, 8, 36],
      ['d', 2630, 0, 6],
    ],
    glades: [[60, 900, 120], [900, 1800, 120], [1800, 2800, 130]],
  },
  {
    id: 'glacier', name: 'Glacier Pass', tag: 'Big Mountain',
    desc: 'The longest run: 6.3 km over blue ice and granite with XLs, three XXLs and huge drops.',
    difficulty: 3, grade: 0.26, length: 4500, halfW: 52, seed: 127, curve: 120,
    accent: '#0ea5e9', rock: '#7d9bb8', clouds: 0.3, treeDensity: 0.5,
    light: { sunDir: [0.2, 0.7, 0.68], sunColor: '#f4f8ff', sunInt: 3.0, hemiSky: '#dbeaff', hemiGround: '#90a8c8', hemiInt: 1.05, skyTop: '#1d4fbf', skyHorizon: '#cde6ff', fog: 0.0004, snow: 0, exposure: 1.0 },
    features: [
      ['d', 100, 0, 5],
      ['k', 'M', 220, 0],
      ['k', 'L', 380, 0],
      ['d', 540, -14, 6], ['rail', 540, 14, 30],
      ['k', 'XL', 650, 0],
      ['k', 'L', 850, -14], ['k', 'L', 850, 14],
      ['d', 1020, 0, 8],
      ['k', 'XL', 1140, 0],
      ['rail', 1320, -9, 34], ['box', 1320, 9, 34],
      ['k', 'XXL', 1420, 0],
      ['k', 'L', 1630, 0],
      ['d', 1790, 0, 9],
      ['k', 'XL', 1900, 0],
      ['k', 'XL', 2100, 0],
      ['rail', 2290, 0, 40],
      ['k', 'XXL', 2380, 0],
      ['d', 2590, -14, 7], ['k', 'M', 2590, 14],
      ['k', 'XL', 2710, 0],
      ['k', 'L', 2910, -14], ['k', 'XL', 2910, 14],
      ['d', 3110, 0, 8],
      ['k', 'XXL', 3220, 0],
      ['rail', 3430, -9, 36], ['rail', 3430, 9, 36],
      ['k', 'XL', 3530, 0],
      ['k', 'XXL', 3730, 0],
      ['d', 3950, 0, 7],
      ['k', 'L', 4060, 0],
    ],
    glades: [],
  },
  {
    id: 'summit', name: 'Summit Couloir', tag: 'High Alpine',
    desc: 'Starts right under the peak: a narrow, twisting gully between granite walls with cliff drops and XLs.',
    difficulty: 3, grade: 0.3, length: 3200, halfW: 38, seed: 139, curve: 130,
    accent: '#f97316', rock: '#55606e', clouds: 0.25, treeDensity: 0.25,
    light: { sunDir: [-0.3, 0.62, 0.72], sunColor: '#fff6e8', sunInt: 3.1, hemiSky: '#cfe0ff', hemiGround: '#8492a8', hemiInt: 1.0, skyTop: '#16409e', skyHorizon: '#bcd7f5', fog: 0.0003, snow: 0.1, exposure: 1.0 },
    features: [
      ['d', 120, 0, 6],
      ['k', 'L', 300, 0],
      ['d', 520, 0, 8],
      ['k', 'XL', 700, 0],
      ['rail', 950, 0, 34],
      ['k', 'L', 1050, 0],
      ['d', 1300, 0, 9],
      ['k', 'XL', 1480, 0],
      ['k', 'XXL', 1750, 0],
      ['d', 2050, 0, 8],
      ['k', 'XL', 2250, 0],
      ['k', 'XXL', 2550, 0],
    ],
    glades: [],
  },
  {
    id: 'sunset', name: 'Sunset Slopestyle', tag: 'Golden Hour',
    desc: 'A friendly slopestyle lap in low orange light: flowing rail lines, S and M kickers and one big L to finish.',
    difficulty: 1, grade: 0.24, length: 3000, halfW: 48, seed: 151, curve: 90,
    accent: '#fb923c', rock: '#7a5a4a', clouds: 0.5, treeDensity: 1.2,
    light: { sunDir: [-0.7, 0.16, 0.7], sunColor: '#ffb070', sunInt: 2.6, hemiSky: '#ffc9a0', hemiGround: '#7e6a8a', hemiInt: 0.95, skyTop: '#3d4fa8', skyHorizon: '#ffb27a', fog: 0.0008, snow: 0, exposure: 1.08 },
    features: [
      ['rail', 80, -9, 18], ['box', 80, 9, 18],
      ['k', 'S', 200, 0],
      ['box', 330, -10, 24], ['rail', 330, 10, 24],
      ['k', 'S', 420, -13], ['k', 'M', 420, 13],
      ['rail', 600, 0, 30],
      ['k', 'M', 700, 0],
      ['box', 880, -9, 26], ['rail', 880, 9, 26],
      ['k', 'M', 980, 0],
      ['rail', 1150, -8, 32], ['rail', 1150, 8, 32],
      ['k', 'M', 1250, -13], ['k', 'L', 1250, 13],
      ['box', 1450, 0, 36],
      ['k', 'L', 1560, 0],
    ],
    glades: [[100, 700, 110], [900, 1600, 120]],
  },
  {
    id: 'midnight', name: 'Midnight Express', tag: 'Night Speed Run',
    desc: 'Floodlit and fast: long straights to tuck, a string of XLs and XXLs, and lamp-lit rails between them.',
    difficulty: 3, grade: 0.28, length: 4200, halfW: 50, seed: 167, curve: 110,
    accent: '#22d3ee', rock: '#3a4258', clouds: 0, treeDensity: 1.0, stars: true, lamps: true,
    light: { sunDir: [-0.4, 0.4, -0.82], sunColor: '#c4d2ff', sunInt: 1.4, hemiSky: '#6d7fb8', hemiGround: '#252c4a', hemiInt: 1.2, skyTop: '#030716', skyHorizon: '#1e2c58', fog: 0.0008, snow: 0.45, exposure: 1.3 },
    features: [
      ['k', 'M', 200, 0],
      ['k', 'L', 420, 0],
      ['rail', 640, -9, 30], ['box', 640, 9, 30],
      ['k', 'XL', 760, 0],
      ['k', 'XL', 1050, 0],
      ['rail', 1330, 0, 40],
      ['k', 'XXL', 1450, 0],
      ['k', 'L', 1760, -14], ['k', 'XL', 1760, 14],
      ['box', 2050, -9, 32], ['rail', 2050, 9, 32],
      ['k', 'XXL', 2170, 0],
      ['k', 'XL', 2480, 0],
      ['k', 'XXL', 2780, 0],
    ],
    glades: [],
  },
];

// Faster speeds need longer courses: stretch every layout down the hill.
const STRETCH = 1.5;
for (const p of PARKS) {
  p.length = Math.round(p.length * STRETCH);
  for (const f of p.features) { if (f[0] === 'k') f[2] = Math.round(f[2] * STRETCH); else f[1] = Math.round(f[1] * STRETCH); }
  if (p.glades) p.glades = p.glades.map(([a, b, w]) => [Math.round(a * STRETCH), Math.round(b * STRETCH), w]);
}

// Bigger kickers need room: keep each course's order but push features down the
// hill so every jump gets a clean run-in, and side-by-side jumps never touch.
function footprint(f) {
  if (f[0] === 'k') { const k = KICKERS[f[1]]; return { len: k.Lt + k.G + k.Ll, hw: (k.w / 2) * 1.75 + k.Ht * 0.6, gap: 0, runIn: k.runIn }; }
  if (f[0] === 'd') { const D = f[3] || 4; return { len: Math.max(14, D * 4) + 8 + 45, hw: 9 + D, gap: 0, runIn: 35 }; }
  return { len: 4.4 + (f[3] || 14), hw: 2, gap: 0, runIn: 25 };
}
const zOf = (f) => (f[0] === 'k' ? f[2] : f[1]);
const setZ = (f, z) => { if (f[0] === 'k') f[2] = z; else f[1] = z; };
const offIdx = (f) => (f[0] === 'k' ? 3 : 2);
for (const p of PARKS) {
  const groups = new Map();
  for (const f of p.features) { const z = zOf(f); if (!groups.has(z)) groups.set(z, []); groups.get(z).push(f); }
  const keys = [...groups.keys()].sort((a, b) => a - b);
  let cursor = 40, kept = [];
  for (const z0 of keys) {
    const g = groups.get(z0);
    // side-by-side: spread so the footprints clear each other
    if (g.length === 2) {
      const [a, b] = g, fa = footprint(a), fb = footprint(b);
      const need = (fa.hw + fb.hw) / 2 + 1.5;
      const sa = Math.sign(a[offIdx(a)] || -1), sb = Math.sign(b[offIdx(b)] || 1);
      a[offIdx(a)] = sa * Math.max(Math.abs(a[offIdx(a)] || 0), need);
      b[offIdx(b)] = sb * Math.max(Math.abs(b[offIdx(b)] || 0), need);
    }
    const fp = g.map(footprint);
    const z = Math.max(z0, cursor + Math.max(...fp.map((x) => x.runIn)));
    const end = z + Math.max(...fp.map((x) => x.len));
    if (end > p.length - 140) break;
    for (const f of g) setZ(f, Math.round(z));
    kept.push(...g);
    cursor = end + (p.curve ? 85 : 0); // room to turn between features
  }
  p.features = kept;
}

export function parkStats(p) {
  let kickers = 0, rails = 0, drops = 0;
  for (const f of p.features) {
    if (f[0] === 'k') kickers++;
    else if (f[0] === 'rail' || f[0] === 'box') rails++;
    else if (f[0] === 'd') drops++;
  }
  return { kickers, rails, drops };
}
