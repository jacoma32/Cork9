// Park definitions for Cork9.
// Coordinates: the run starts near z = 0 and goes downhill toward +z.
// x = 0 is the middle of the park. Features:
//   ['k', size, z, x]           kicker (S, M, L, XL)
//   ['rail', z, x, length]      rail with a small on-ramp
//   ['box', z, x, length]       wide box with a small on-ramp
//   ['d', z, x, height]         table drop (ride up, fly off the cliff)

export const KICKERS = {
  S:  { Lt: 5,  Ht: 1.2, G: 3,  Ll: 10, w: 6 },
  M:  { Lt: 7,  Ht: 2.0, G: 6,  Ll: 14, w: 7 },
  L:  { Lt: 9,  Ht: 3.0, G: 10, Ll: 18, w: 8 },
  XL: { Lt: 11, Ht: 4.0, G: 15, Ll: 23, w: 9 },
};

export const PARKS = [
  {
    id: 'birch',
    name: 'Birch Yard',
    tag: 'Open Session',
    desc: 'A friendly park to learn your spins. Small to large kickers, boxes and rails the whole way down.',
    difficulty: 1,
    grade: 0.2,
    length: 900,
    halfW: 42,
    seed: 11,
    accent: '#ff5a36',
    light: {
      sunDir: [0.5, 0.62, 0.6], sunColor: '#fff2d8', sunInt: 2.7,
      hemiSky: '#dcecff', hemiGround: '#9cb0c6', hemiInt: 1.05,
      skyTop: '#2a66d0', skyHorizon: '#cfe5ff', fog: 0.0007, snow: 0.12, exposure: 1.0,
    },
    features: [
      ['k', 'S', 70, 0],
      ['box', 130, -9, 12], ['rail', 130, 9, 14],
      ['k', 'M', 190, 0],
      ['k', 'M', 260, -11], ['k', 'S', 260, 11],
      ['box', 330, 0, 18],
      ['k', 'L', 400, 0],
      ['rail', 475, -8, 16], ['rail', 475, 8, 16],
      ['k', 'M', 535, -10], ['k', 'L', 535, 10],
      ['k', 'L', 615, 0],
      ['box', 685, -9, 14], ['rail', 685, 9, 20],
      ['k', 'L', 750, 0],
      ['k', 'M', 820, -10], ['k', 'M', 820, 10],
    ],
    glades: [],
  },
  {
    id: 'ironpeak',
    name: 'Ironpeak Line',
    tag: 'Pro Grounds',
    desc: 'Big kickers in golden light. Carry speed, go big and stomp it. Mistakes cost more here.',
    difficulty: 3,
    grade: 0.23,
    length: 820,
    halfW: 40,
    seed: 23,
    accent: '#ffb020',
    light: {
      sunDir: [-0.62, 0.3, 0.72], sunColor: '#ffc68a', sunInt: 2.9,
      hemiSky: '#ffe2c4', hemiGround: '#8b8db0', hemiInt: 0.95,
      skyTop: '#33539f', skyHorizon: '#ffd6aa', fog: 0.0006, snow: 0, exposure: 1.05,
    },
    features: [
      ['k', 'M', 70, 0],
      ['k', 'L', 140, 0],
      ['k', 'XL', 220, 0],
      ['rail', 305, -8, 22], ['rail', 305, 8, 22],
      ['k', 'XL', 370, -10], ['k', 'L', 370, 12],
      ['k', 'XL', 460, 0],
      ['box', 545, 0, 24],
      ['k', 'XL', 610, 0],
      ['k', 'XL', 700, -10], ['rail', 700, 10, 20],
      ['k', 'L', 765, 0],
    ],
    glades: [],
  },
  {
    id: 'frostfall',
    name: 'Frostfall Ridge',
    tag: 'Backcountry',
    desc: 'Steeper, snowy and wild. Table drops, tree glades and a mix of park features on a long run.',
    difficulty: 2,
    grade: 0.26,
    length: 1000,
    halfW: 50,
    seed: 37,
    accent: '#38bdf8',
    light: {
      sunDir: [0.25, 0.8, 0.35], sunColor: '#eaf1ff', sunInt: 1.25,
      hemiSky: '#e8eef6', hemiGround: '#a9b6c6', hemiInt: 1.55,
      skyTop: '#8da2bc', skyHorizon: '#dbe3ec', fog: 0.0021, snow: 1, exposure: 1.0,
    },
    features: [
      ['d', 90, 0, 3],
      ['k', 'S', 165, -12], ['k', 'M', 165, 12],
      ['d', 245, -12, 4], ['rail', 245, 14, 14],
      ['k', 'L', 335, 0],
      ['d', 420, 0, 5],
      ['k', 'M', 600, -13], ['k', 'L', 600, 13],
      ['d', 690, 0, 6],
      ['box', 775, -12, 16], ['k', 'XL', 770, 12],
      ['k', 'L', 870, 0],
      ['d', 935, -10, 4],
    ],
    glades: [[470, 570, 50], [965, 995, 10]],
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
