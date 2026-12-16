// Gear catalog. Every item boosts 0-4 stats; the price scales with the total boost,
// so the more expensive an item is, the more it helps you.
//   speed     - less drag, higher top speed
//   pop       - higher ollies and more pop off lips
//   spin      - faster spins
//   flip      - faster flips
//   stability - more forgiving landings
//   grind     - faster, higher-scoring rails

export const STATS = ['speed', 'pop', 'spin', 'flip', 'stability', 'grind'];
export const STAT_LABEL = { speed: 'Speed', pop: 'Pop', spin: 'Spin', flip: 'Flip', stability: 'Stability', grind: 'Grind' };
export const CATS = [
  { id: 'ski', label: 'Skis', sport: 'ski' },
  { id: 'board', label: 'Snowboards', sport: 'board' },
  { id: 'jacket', label: 'Jackets' },
  { id: 'pants', label: 'Pants' },
  { id: 'helmet', label: 'Helmets' },
  { id: 'goggles', label: 'Goggles' },
  { id: 'gloves', label: 'Gloves' },
];

const item = (cat, id, brand, name, stats, design = {}) => {
  const total = Object.values(stats).reduce((a, b) => a + b, 0);
  return { id, cat, brand, name, stats, total, price: total === 0 ? 0 : Math.round((total * 110 + total * total * 2) / 50) * 50, design };
};

export const ITEMS = [
  // ---------------- skis ----------------
  item('ski', 'ski_rental', 'Cork9', 'Rental Twin Tip', {}, { top: '#3b82f6', top2: '#1e3a8a', pattern: 'stripe', label: 'RENTAL' }),
  item('ski', 'ski_k2_mind', 'K2', 'Mindbender 85', { speed: 5, stability: 5 }, { top: '#e5e7eb', top2: '#ef4444', pattern: 'split', label: 'K2' }),
  item('ski', 'ski_line_chronic', 'Line', 'Chronic 94', { pop: 10, spin: 5 }, { top: '#facc15', top2: '#111827', pattern: 'chevron', label: 'LINE' }),
  item('ski', 'ski_faction_prodigy', 'Faction', 'Prodigy 2', { spin: 10, flip: 5, grind: 5 }, { top: '#0f172a', top2: '#22d3ee', pattern: 'fade', label: 'FACTION' }),
  item('ski', 'ski_armada_arv', 'Armada', 'ARV 96', { pop: 10, grind: 10, stability: 5 }, { top: '#f97316', top2: '#7c2d12', pattern: 'dots', label: 'ARMADA' }),
  item('ski', 'ski_atomic_bent', 'Atomic', 'Bent 100', { speed: 10, stability: 10, pop: 10 }, { top: '#7c3aed', top2: '#fde047', pattern: 'chevron', label: 'ATOMIC' }),
  item('ski', 'ski_volkl_revolt', 'Völkl', 'Revolt 104', { speed: 15, pop: 10, spin: 10 }, { top: '#16a34a', top2: '#f8fafc', pattern: 'stripe', label: 'VÖLKL' }),
  item('ski', 'ski_line_blend', 'Line', 'Blend', { spin: 15, flip: 15, grind: 10 }, { top: '#ec4899', top2: '#22d3ee', pattern: 'fade', label: 'LINE' }),
  item('ski', 'ski_armada_edollo', 'Armada', 'Edollo', { spin: 15, flip: 15, pop: 10, grind: 10 }, { top: '#f8fafc', top2: '#ef4444', pattern: 'split', label: 'ARMADA' }),
  item('ski', 'ski_faction_candide', 'Faction', 'Candide 2.0 Pro', { speed: 15, pop: 15, spin: 15, flip: 15, stability: 10 }, { top: '#111827', top2: '#fbbf24', pattern: 'chevron', label: 'CANDIDE' }),
  item('ski', 'ski_rossi_sprayer', 'Rossignol', 'Sprayer', { pop: 5, grind: 5 }, { top: '#22c55e', top2: '#facc15', pattern: 'dots', label: 'ROSSI' }),
  item('ski', 'ski_salomon_qst', 'Salomon', 'QST Spark', { speed: 10, stability: 5 }, { top: '#0ea5e9', top2: '#0f172a', pattern: 'split', label: 'SALOMON' }),
  item('ski', 'ski_k2_poacher', 'K2', 'Poacher', { pop: 10, spin: 10, grind: 5 }, { top: '#fde047', top2: '#7c3aed', pattern: 'stripe', label: 'POACHER' }),
  item('ski', 'ski_moment_wildcat', 'Moment', 'Wildcat 101', { speed: 15, stability: 15, pop: 10 }, { top: '#b91c1c', top2: '#fef3c7', pattern: 'chevron', label: 'MOMENT' }),
  item('ski', 'ski_4frnt_msp', '4FRNT', 'MSP CC', { speed: 15, spin: 15, flip: 10, grind: 10 }, { top: '#14b8a6', top2: '#111827', pattern: 'fade', label: '4FRNT' }),
  item('ski', 'ski_black_crows', 'Black Crows', 'Magnus Pro', { speed: 20, pop: 15, spin: 15, flip: 15, stability: 10, grind: 10 }, { top: '#09090b', top2: '#e5e7eb', pattern: 'chevron', label: 'B.CROWS' }),
  // ---------------- snowboards ----------------
  item('board', 'board_rental', 'Cork9', 'Rental Board', {}, { top: '#22c55e', top2: '#14532d', pattern: 'stripe', label: 'RENTAL' }),
  item('board', 'board_burton_ripcord', 'Burton', 'Ripcord', { stability: 10 }, { top: '#e5e7eb', top2: '#111827', pattern: 'split', label: 'BURTON' }),
  item('board', 'board_ride_twinpig', 'Ride', 'Twinpig', { pop: 10, speed: 5 }, { top: '#f472b6', top2: '#1e293b', pattern: 'dots', label: 'RIDE' }),
  item('board', 'board_capita_doa', 'CAPiTA', 'Defenders of Awesome', { pop: 10, spin: 10 }, { top: '#0ea5e9', top2: '#facc15', pattern: 'chevron', label: 'DOA' }),
  item('board', 'board_libtech_skate', 'Lib Tech', 'Skate Banana', { grind: 15, stability: 10 }, { top: '#facc15', top2: '#16a34a', pattern: 'fade', label: 'LIB TECH' }),
  item('board', 'board_gnu_headspace', 'GNU', 'Headspace', { spin: 10, flip: 10, grind: 10 }, { top: '#a855f7', top2: '#22d3ee', pattern: 'stripe', label: 'GNU' }),
  item('board', 'board_jones_twin', 'Jones', 'Mountain Twin', { speed: 15, stability: 15, pop: 10 }, { top: '#334155', top2: '#f97316', pattern: 'split', label: 'JONES' }),
  item('board', 'board_burton_process', 'Burton', 'Process', { spin: 15, flip: 10, pop: 10, grind: 10 }, { top: '#ef4444', top2: '#fef3c7', pattern: 'chevron', label: 'BURTON' }),
  item('board', 'board_capita_mercury', 'CAPiTA', 'Mercury', { speed: 15, pop: 15, spin: 15, stability: 10 }, { top: '#94a3b8', top2: '#0f172a', pattern: 'fade', label: 'MERCURY' }),
  item('board', 'board_burton_customx', 'Burton', 'Custom X', { speed: 20, pop: 15, spin: 15, flip: 15, stability: 5 }, { top: '#0f172a', top2: '#ef4444', pattern: 'stripe', label: 'CUSTOM X' }),
  item('board', 'board_salomon_huck', 'Salomon', 'Huck Knife', { pop: 10, stability: 5 }, { top: '#f43f5e', top2: '#0f172a', pattern: 'split', label: 'HUCK' }),
  item('board', 'board_nitro_alternator', 'Nitro', 'Alternator', { spin: 10, grind: 10 }, { top: '#84cc16', top2: '#1e293b', pattern: 'dots', label: 'NITRO' }),
  item('board', 'board_yes_basic', 'YES.', 'Basic', { pop: 10, spin: 10, grind: 5 }, { top: '#f8fafc', top2: '#2563eb', pattern: 'stripe', label: 'YES.' }),
  item('board', 'board_rome_artifact', 'Rome', 'Artifact Pro', { spin: 15, flip: 15, grind: 15 }, { top: '#fb923c', top2: '#18181b', pattern: 'fade', label: 'ROME' }),
  item('board', 'board_never_proto', 'Never Summer', 'Proto Slinger', { speed: 15, pop: 15, stability: 15, grind: 10 }, { top: '#0e7490', top2: '#fde68a', pattern: 'chevron', label: 'NEVER SUMMER' }),
  item('board', 'board_libtech_orca', 'Lib Tech', 'T.Rice Orca', { speed: 20, pop: 20, spin: 15, flip: 15, stability: 15 }, { top: '#0b1324', top2: '#f8fafc', pattern: 'split', label: 'ORCA' }),
  // ---------------- jackets ----------------
  item('jacket', 'jk_basic', 'Cork9', 'Basic Shell', {}, { color: '#ff5a36', trim: '#1f2937' }),
  item('jacket', 'jk_columbia', 'Columbia', 'Whirlibird', { stability: 5 }, { color: '#2563eb', trim: '#f8fafc' }),
  item('jacket', 'jk_volcom', 'Volcom', 'L Gore-Tex', { spin: 5, stability: 5 }, { color: '#84cc16', trim: '#111827' }),
  item('jacket', 'jk_picture', 'Picture', 'Naikoon', { flip: 5, speed: 5, stability: 5 }, { color: '#f59e0b', trim: '#0f172a' }),
  item('jacket', 'jk_burton_ak', 'Burton', '[ak] Cyclic', { speed: 10, stability: 10 }, { color: '#111827', trim: '#f97316' }),
  item('jacket', 'jk_arcteryx', "Arc'teryx", 'Sabre', { speed: 10, spin: 10, flip: 5, stability: 5 }, { color: '#dc2626', trim: '#1f2937' }),
  // ---------------- pants ----------------
  item('jacket', 'jk_patagonia', 'Patagonia', 'Snowshot', { stability: 5, grind: 5 }, { color: '#0d9488', trim: '#fef3c7' }),
  item('jacket', 'jk_oakley', 'Oakley', 'TNP Shell', { pop: 5, spin: 5, flip: 5 }, { color: '#7c3aed', trim: '#f8fafc' }),
  item('jacket', 'jk_686', '686', 'GORE-TEX Hydrastash', { speed: 10, pop: 5, grind: 5 }, { color: '#facc15', trim: '#111827' }),
  item('jacket', 'jk_rab', 'Rab', 'Khroma Kinetic', { speed: 10, stability: 10, flip: 10 }, { color: '#0ea5e9', trim: '#0f172a' }),
  item('jacket', 'jk_norrona', 'Norrøna', 'Lofoten Pro', { speed: 15, spin: 10, flip: 10, stability: 10 }, { color: '#be123c', trim: '#fde047' }),
  item('jacket', 'jk_tnf_summit', 'The North Face', 'Summit Verbier', { speed: 15, pop: 10, spin: 15, flip: 10, stability: 10 }, { color: '#f8fafc', trim: '#ef4444' }),
  item('pants', 'pt_basic', 'Cork9', 'Basic Pants', {}, { color: '#1f2937' }),
  item('pants', 'pt_burton_cargo', 'Burton', 'Cargo', { grind: 5 }, { color: '#57534e' }),
  item('pants', 'pt_686', '686', 'Smarty 3-in-1', { stability: 5, pop: 5 }, { color: '#0f766e' }),
  item('pants', 'pt_volcom', 'Volcom', 'L Gore-Tex', { pop: 5, grind: 5, spin: 5 }, { color: '#e5e7eb' }),
  item('pants', 'pt_arcteryx', "Arc'teryx", 'Sabre Bib', { speed: 10, stability: 10, grind: 5 }, { color: '#1e3a8a' }),
  // ---------------- helmets ----------------
  item('pants', 'pt_oakley', 'Oakley', 'Axis Insulated', { pop: 5, flip: 5 }, { color: '#b45309' }),
  item('pants', 'pt_picture', 'Picture', 'Exa', { spin: 5, grind: 10 }, { color: '#f472b6' }),
  item('pants', 'pt_rab', 'Rab', 'Khroma Bib', { speed: 10, pop: 5, stability: 10 }, { color: '#334155' }),
  item('pants', 'pt_norrona', 'Norrøna', 'Lofoten Bib', { speed: 15, spin: 10, stability: 10, grind: 5 }, { color: '#fde047' }),
  item('pants', 'pt_tnf', 'The North Face', 'Summit Pant', { speed: 15, pop: 10, flip: 10, stability: 10, grind: 10 }, { color: '#0f172a' }),
  item('helmet', 'hm_basic', 'Cork9', 'Rental Lid', {}, { color: '#f8fafc' }),
  item('helmet', 'hm_giro', 'Giro', 'Ledge', { stability: 5 }, { color: '#111827' }),
  item('helmet', 'hm_smith', 'Smith', 'Mission MIPS', { stability: 10, flip: 5 }, { color: '#ef4444' }),
  item('helmet', 'hm_poc', 'POC', 'Obex MIPS', { stability: 10, spin: 5, flip: 5 }, { color: '#f97316' }),
  item('helmet', 'hm_sweet', 'Sweet Protection', 'Trooper 2Vi', { stability: 15, flip: 10, spin: 5 }, { color: '#64748b' }),
  // ---------------- goggles ----------------
  item('helmet', 'hm_anon', 'Anon', 'Raider 3', { grind: 5, spin: 5 }, { color: '#a3e635' }),
  item('helmet', 'hm_oakley', 'Oakley', 'MOD5', { stability: 10, speed: 5, pop: 5 }, { color: '#1d4ed8' }),
  item('helmet', 'hm_salomon', 'Salomon', 'Driver Pro Sigma', { stability: 15, spin: 10, flip: 10, speed: 5 }, { color: '#e11d48' }),
  item('helmet', 'hm_poc_levator', 'POC', 'Levator MIPS', { stability: 20, flip: 15, spin: 10, speed: 10 }, { color: '#fbbf24' }),
  item('goggles', 'gg_basic', 'Cork9', 'Basic Goggles', {}, { color: '#ff8a00' }),
  item('goggles', 'gg_oakley_line', 'Oakley', 'Line Miner', { speed: 5 }, { color: '#38bdf8' }),
  item('goggles', 'gg_smith_io', 'Smith', 'I/O MAG', { speed: 5, spin: 5 }, { color: '#e879f9' }),
  item('goggles', 'gg_anon_m4', 'Anon', 'M4 Toric', { spin: 10, stability: 5 }, { color: '#a3e635' }),
  item('goggles', 'gg_oakley_fd', 'Oakley', 'Flight Deck Prizm', { speed: 10, spin: 10, flip: 5 }, { color: '#fbbf24' }),
  item('goggles', 'gg_dragon', 'Dragon', 'NFX2', { pop: 5, grind: 5 }, { color: '#fb7185' }),
  item('goggles', 'gg_giro', 'Giro', 'Contour RS', { speed: 10, flip: 5 }, { color: '#34d399' }),
  item('goggles', 'gg_smith_4d', 'Smith', '4D MAG', { speed: 10, spin: 10, flip: 10, stability: 5 }, { color: '#c084fc' }),
  item('goggles', 'gg_100_snowcraft', '100%', 'Snowcraft XL', { speed: 15, spin: 10, flip: 10, stability: 10 }, { color: '#22d3ee' }),
  // ---------------- gloves ----------------
  item('gloves', 'gl_basic', 'Cork9', 'Basic Gloves', {}, { color: '#14171c' }),
  item('gloves', 'gl_dakine', 'Dakine', 'Titan', { grind: 5 }, { color: '#57534e' }),
  item('gloves', 'gl_burton', 'Burton', 'Gore-Tex Mitt', { grind: 5, stability: 5 }, { color: '#f8fafc' }),
  item('gloves', 'gl_hestra', 'Hestra', 'Army Leather', { grind: 10, stability: 5, pop: 5 }, { color: '#92400e' }),
  item('gloves', 'gl_oakley', 'Oakley', 'Factory Winter 2.0', { spin: 10, flip: 5, grind: 5 }, { color: '#ef4444' }),
  item('gloves', 'gl_blackdiamond', 'Black Diamond', 'Guide', { grind: 15, stability: 10, speed: 5 }, { color: '#2563eb' }),
  item('gloves', 'gl_arcteryx', "Arc'teryx", 'Fission SV', { grind: 15, spin: 10, flip: 10, stability: 10 }, { color: '#facc15' }),
];

export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const DEFAULT_EQUIP = { ski: 'ski_rental', board: 'board_rental', jacket: 'jk_basic', pants: 'pt_basic', helmet: 'hm_basic', goggles: 'gg_basic', gloves: 'gl_basic' };
export const STARTER_OWNED = Object.values(DEFAULT_EQUIP);

// total stat boosts from the gear equipped for this sport, each stat capped at 100
export function gearStats(equip, sport) {
  const out = Object.fromEntries(STATS.map((s) => [s, 0]));
  const slots = [sport === 'board' ? 'board' : 'ski', 'jacket', 'pants', 'helmet', 'goggles', 'gloves'];
  for (const slot of slots) {
    const it = ITEM[equip[slot]];
    if (!it) continue;
    for (const [k, v] of Object.entries(it.stats)) out[k] = Math.min(100, out[k] + v);
  }
  return out;
}
