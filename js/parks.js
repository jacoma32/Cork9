// Park definitions for Cork9.
// Coordinates: the run starts near z = 0 and goes downhill toward +z.
// x = 0 is the middle of the park. Features:
//   ['k', size, z, x]           kicker (S, M, L, XL, XXL)
//   ['rail', z, x, length]      rail with a small on-ramp
//   ['box', z, x, length]       wide box with a small on-ramp
//   ['d', z, x, height]         table drop (ride up, fly off the cliff)

// Lt = takeoff length, Ht = lip height, G = deck (gap) length, Ll = landing length, w = takeoff width
export const KICKERS = {
  S:   { Lt: 7,  Ht: 1.8, G: 5,  Ll: 14, w: 7 },
  M:   { Lt: 10, Ht: 2.8, G: 9,  Ll: 18, w: 8 },
  L:   { Lt: 13, Ht: 4.0, G: 13, Ll: 23, w: 9 },
  XL:  { Lt: 16, Ht: 5.2, G: 18, Ll: 28, w: 10 },
  XXL: { Lt: 20, Ht: 6.5, G: 24, Ll: 34, w: 12 },
};

export const PARKS = [
  {
    id: 'birch',
    name: 'Birch Yard',
    tag: 'Open Session',
    desc: 'The place to learn. Small to large kickers, boxes and rails all the way down.',
    difficulty: 1,
    grade: 0.21, length: 1150, halfW: 44, seed: 11,
    accent: '#ff5a36', rock: '#5d6470', clouds: 0.35, treeDensity: 1,
    light: {
      sunDir: [0.5, 0.62, 0.6], sunColor: '#fff1d6', sunInt: 2.8,
      hemiSky: '#d8e9ff', hemiGround: '#90a6c2', hemiInt: 1.0,
      skyTop: '#2563d6', skyHorizon: '#cfe5ff', fog: 0.0006, snow: 0.1, exposure: 1.0,
    },
    features: [
      ['k', 'S', 80, 0],
      ['box', 165, -10, 14], ['rail', 165, 10, 16],
      ['k', 'M', 230, 0],
      ['k', 'S', 330, -12], ['k', 'M', 330, 12],
      ['box', 430, 0, 20],
      ['k', 'L', 500, 0],
      ['rail', 610, -9, 18], ['rail', 610, 9, 18],
      ['k', 'M', 680, -12], ['k', 'L', 680, 12],
      ['k', 'L', 800, 0],
      ['box', 910, -10, 16], ['rail', 910, 10, 22],
      ['k', 'L', 980, 0],
    ],
    glades: [],
  },
  {
    id: 'ironpeak',
    name: 'Ironpeak Line',
    tag: 'Pro Grounds',
    desc: 'Huge kickers in golden light, finishing on an XXL. Carry speed and stomp it.',
    difficulty: 3,
    grade: 0.24, length: 1150, halfW: 44, seed: 23,
    accent: '#ffb020', rock: '#6a5d58', clouds: 0.2, treeDensity: 0.9,
    light: {
      sunDir: [-0.62, 0.3, 0.72], sunColor: '#ffc68a', sunInt: 3.0,
      hemiSky: '#ffe0c0', hemiGround: '#8a88aa', hemiInt: 0.95,
      skyTop: '#2f4f9c', skyHorizon: '#ffd3a3', fog: 0.0005, snow: 0, exposure: 1.05,
    },
    features: [
      ['k', 'L', 90, 0],
      ['k', 'XL', 200, 0],
      ['rail', 325, -9, 24], ['rail', 325, 9, 24],
      ['k', 'XL', 400, -11], ['k', 'L', 400, 12],
      ['k', 'XL', 520, 0],
      ['box', 640, 0, 26],
      ['k', 'XL', 720, 0],
      ['k', 'XL', 840, -11], ['rail', 840, 11, 22],
      ['k', 'XXL', 960, 0],
    ],
    glades: [],
  },
  {
    id: 'frostfall',
    name: 'Frostfall Ridge',
    tag: 'Backcountry',
    desc: 'Steep, snowy and wild. Table drops, a tree glade and park features on a long run.',
    difficulty: 2,
    grade: 0.27, length: 1250, halfW: 52, seed: 37,
    accent: '#38bdf8', rock: '#545c68', clouds: 0.9, treeDensity: 1.3,
    light: {
      sunDir: [0.25, 0.8, 0.35], sunColor: '#eaf1ff', sunInt: 1.3,
      hemiSky: '#e6edf7', hemiGround: '#a5b3c6', hemiInt: 1.55,
      skyTop: '#8a9fba', skyHorizon: '#dbe3ec', fog: 0.0019, snow: 1, exposure: 1.0,
    },
    features: [
      ['d', 100, 0, 4],
      ['k', 'S', 190, -13], ['k', 'M', 190, 13],
      ['d', 290, -12, 5], ['rail', 290, 14, 16],
      ['k', 'L', 390, 0],
      ['d', 490, 0, 6],
      ['k', 'M', 690, -14], ['k', 'L', 690, 14],
      ['d', 800, 0, 7],
      ['box', 900, -13, 18], ['k', 'XL', 900, 13],
      ['k', 'L', 1030, 0],
      ['d', 1130, -11, 5],
    ],
    glades: [[540, 650, 55], [1180, 1240, 10]],
  },
  {
    id: 'copper',
    name: 'Copper Canyon',
    tag: 'Sunset Slopestyle',
    desc: 'Red rock walls glowing at sunset. A full slopestyle line of rails, step-downs and kickers.',
    difficulty: 2,
    grade: 0.23, length: 1200, halfW: 40, seed: 53,
    accent: '#ff7a2f', rock: '#9a4f33', clouds: 0.45, treeDensity: 0.55,
    light: {
      sunDir: [-0.78, 0.2, 0.58], sunColor: '#ff9554', sunInt: 2.7,
      hemiSky: '#ffcf9e', hemiGround: '#8a5f55', hemiInt: 0.95,
      skyTop: '#3a3d8c', skyHorizon: '#ffaa6a', fog: 0.0008, snow: 0, exposure: 1.05,
    },
    features: [
      ['rail', 80, 0, 18],
      ['k', 'M', 150, -10], ['k', 'M', 150, 10],
      ['box', 250, -8, 16], ['rail', 250, 8, 20],
      ['k', 'L', 320, 0],
      ['d', 430, -12, 4], ['k', 'M', 430, 12],
      ['rail', 530, 0, 28],
      ['k', 'XL', 600, 0],
      ['box', 720, -9, 20], ['box', 720, 9, 20],
      ['k', 'XL', 790, 0],
      ['k', 'L', 910, -11], ['k', 'L', 910, 11],
      ['rail', 1030, 0, 30],
      ['k', 'L', 1090, 0],
    ],
    glades: [],
  },
  {
    id: 'aurora',
    name: 'Aurora Basin',
    tag: 'Night Session',
    desc: 'Twilight under the northern lights. A rail garden up top, then three XLs and an XXL.',
    difficulty: 2,
    grade: 0.25, length: 1250, halfW: 46, seed: 71,
    accent: '#a855f7', rock: '#3f4660', clouds: 0, treeDensity: 1.1, aurora: true, stars: true, lamps: true,
    light: {
      sunDir: [0.35, 0.35, -0.85], sunColor: '#b8c8ff', sunInt: 1.5,
      hemiSky: '#7d90c8', hemiGround: '#2c3458', hemiInt: 1.15,
      skyTop: '#040a22', skyHorizon: '#2a3d72', fog: 0.0011, snow: 0.25, exposure: 1.25,
    },
    features: [
      ['box', 70, -12, 14], ['rail', 70, 0, 16], ['box', 70, 12, 14],
      ['rail', 140, -8, 22], ['rail', 140, 8, 22],
      ['k', 'M', 210, 0],
      ['box', 300, -10, 24], ['rail', 300, 10, 26],
      ['k', 'L', 370, 0],
      ['k', 'XL', 480, 0],
      ['rail', 600, 0, 30],
      ['k', 'XL', 680, -11], ['k', 'XL', 680, 11],
      ['k', 'XL', 810, 0],
      ['box', 930, -10, 20], ['rail', 930, 10, 20],
      ['k', 'XXL', 1010, 0],
    ],
    glades: [],
  },
  {
    id: 'titan',
    name: 'Titan Big Air',
    tag: 'Big Air',
    desc: 'Four XXL kickers on a steep pitch. Long hang time for doubles and triples.',
    difficulty: 3,
    grade: 0.28, length: 900, halfW: 40, seed: 89,
    accent: '#22d3ee', rock: '#59606b', clouds: 0.6, treeDensity: 0.8,
    light: {
      sunDir: [0.3, 0.85, 0.4], sunColor: '#ffffff', sunInt: 2.9,
      hemiSky: '#d6e8ff', hemiGround: '#8aa0bf', hemiInt: 1.0,
      skyTop: '#1a56cc', skyHorizon: '#c4e1ff', fog: 0.0006, snow: 0, exposure: 1.0,
    },
    features: [
      ['k', 'L', 110, 0],
      ['k', 'XXL', 230, 0],
      ['k', 'XXL', 400, 0],
      ['k', 'XXL', 570, 0],
      ['k', 'XXL', 740, 0],
    ],
    glades: [],
  },
];

export function parkStats(p) {
  let kickers = 0, rails = 0, drops = 0;
  for (const f of p.features) {
    if (f[0] === 'k') kickers++;
    else if (f[0] === 'rail' || f[0] === 'box') rails++;
    else if (f[0] === 'd') drops++;
  }
  return { kickers, rails, drops };
}
