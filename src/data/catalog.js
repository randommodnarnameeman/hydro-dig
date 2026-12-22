// Complete data catalog for Hydro Dig: 6 dig sites, resources, tools, machines, pipes, upgrades, expansions, relics & 22 contracts

export const DIG_SITES = [
  {
    id: 'riverbank',
    name: 'Riverbank Claim',
    short: 'Riverbank',
    icon: '🌿',
    price: 0,
    mult: 1.0,
    baseMaxDepth: 4,
    gridHalf: 5,
    gridLabel: '11×11',
    hardness: 1,
    minShovel: 1,
    minPickaxe: 1,
    desc: 'Classic starter valley along the clear river. Great for learning pipes, panning & early automation.',
    specialty: ['copper', 'iron', 'gold', 'ruby'],
    palette: {
      grassTint: 0xffffff,
      dirtTint: 0xffffff,
      clayTint: 0xffffff,
      slateTint: 0xffffff,
      coreTint: 0xffffff,
      wallTint: 0xffffff,
      groundTint: 0xffffff,
      hillColor: 0x4b8744,
      waterColor: 0x2ec0e8,
      skyBg: 0x88c9f0,
      fogColor: 0x9bd2f2,
      fogDensity: 0.0095,
      landmark: 'riverbank',
    },
    useHdrDay: true,
    signColor: '#38d6f5',
  },
  {
    id: 'sunset_clay',
    name: 'Sunset Clay Basin',
    short: 'Clay Basin',
    icon: '🏜️',
    price: 2500,
    mult: 1.65,
    gate: { prevSite: 'riverbank', dig: 12, machines: 4 },
    baseMaxDepth: 7,
    gridHalf: 6,
    gridLabel: '13×13',
    hardness: 2,
    minShovel: 2,
    minPickaxe: 1,
    desc: 'Sun-baked terracotta mesas hiding dense ochre clay, gold seams & blazing Sunstones!',
    specialty: ['gold', 'ruby', 'sapphire', 'sunstone'],
    palette: {
      grassTint: 0xd9a066,
      dirtTint: 0xc97a4b,
      clayTint: 0xb85832,
      slateTint: 0x7c4832,
      coreTint: 0x5c2c1d,
      wallTint: 0xa05a3c,
      groundTint: 0xd29c68,
      hillColor: 0xa9633c,
      waterColor: 0x25a3b8,
      skyBg: 0xf4a86c,
      fogColor: 0xe69f6a,
      fogDensity: 0.011,
      landmark: 'mesas',
    },
    useHdrDay: false,
    signColor: '#fb923c',
  },
  {
    id: 'emerald_canyon',
    name: 'Emerald Canyon',
    short: 'Emerald',
    icon: '💚',
    price: 9500,
    mult: 2.4,
    gate: { prevSite: 'sunset_clay', dig: 20, machines: 8 },
    baseMaxDepth: 8,
    gridHalf: 7,
    gridLabel: '15×15',
    hardness: 3,
    minShovel: 3,
    minPickaxe: 2,
    desc: 'Overgrown jade gorge glowing with giant crystal spires and high-purity Emerald & Amethyst veins.',
    specialty: ['emerald', 'amethyst', 'sunstone', 'diamond'],
    palette: {
      grassTint: 0x4fb87a,
      dirtTint: 0x3b7352,
      clayTint: 0x265f4f,
      slateTint: 0x1d4745,
      coreTint: 0x0f3b3a,
      wallTint: 0x2a6152,
      groundTint: 0x47a36e,
      hillColor: 0x22694c,
      waterColor: 0x10b981,
      skyBg: 0x57b8a8,
      fogColor: 0x4da89b,
      fogDensity: 0.0115,
      landmark: 'crystals',
    },
    useHdrDay: false,
    signColor: '#34d399',
  },
  {
    id: 'volcanic_basalt',
    name: 'Volcanic Basalt Pit',
    short: 'Volcano',
    icon: '🌋',
    price: 28000,
    mult: 3.6,
    gate: { prevSite: 'emerald_canyon', dig: 28, machines: 12 },
    baseMaxDepth: 9,
    gridHalf: 8,
    gridLabel: '17×17',
    hardness: 4,
    minShovel: 4,
    minPickaxe: 3,
    desc: 'Scorched obsidian caldera lined with magma fissures! Rich in Magma Core ore & Cloutium.',
    specialty: ['magma_core', 'cloutium', 'diamond', 'ruby'],
    palette: {
      grassTint: 0x5c4640,
      dirtTint: 0x433330,
      clayTint: 0x382826,
      slateTint: 0x2b2022,
      coreTint: 0x7c2d12,
      wallTint: 0x3d2b2b,
      groundTint: 0x523f3c,
      hillColor: 0x3b2a2a,
      waterColor: 0xf97316,
      skyBg: 0x5c3024,
      fogColor: 0x6b3526,
      fogDensity: 0.013,
      landmark: 'volcano',
    },
    useHdrDay: false,
    signColor: '#f97316',
  },
  {
    id: 'frost_glacier',
    name: 'Frost Glacier Quarry',
    short: 'Glacier',
    icon: '❄️',
    price: 85000,
    mult: 5.5,
    gate: { prevSite: 'volcanic_basalt', dig: 36, machines: 16 },
    baseMaxDepth: 10,
    gridHalf: 9,
    gridLabel: '19×19',
    hardness: 6,
    minShovel: 5,
    minPickaxe: 3,
    desc: 'Sub-zero permafrost quarry filled with translucent icebergs, Cryon ore & flawless Diamonds!',
    specialty: ['cryon', 'diamond', 'cloutium', 'rainbow'],
    palette: {
      grassTint: 0xcbe9ff,
      dirtTint: 0x8cc2e8,
      clayTint: 0x66a3d4,
      slateTint: 0x4174a8,
      coreTint: 0x244c7a,
      wallTint: 0x7fb4dc,
      groundTint: 0xd4efff,
      hillColor: 0x9acced,
      waterColor: 0x38bdf8,
      skyBg: 0x7ec8f2,
      fogColor: 0x9bd6f5,
      fogDensity: 0.0105,
      landmark: 'glacier',
    },
    useHdrDay: false,
    signColor: '#7dd3fc',
  },
  {
    id: 'aether_caldera',
    name: 'Aether Core Caldera',
    short: 'Aether',
    icon: '🌌',
    price: 240000,
    mult: 9.0,
    gate: { prevSite: 'frost_glacier', dig: 45, machines: 20 },
    baseMaxDepth: 12,
    gridHalf: 10,
    gridLabel: '21×21',
    hardness: 8,
    minShovel: 6,
    minPickaxe: 4,
    desc: 'Mythic levitating sanctuary pulsing with cosmic energy. Home to Void Shards & Solarite!',
    specialty: ['void_shard', 'solarite', 'rainbow', 'cryon'],
    palette: {
      grassTint: 0x6d50a8,
      dirtTint: 0x4e3580,
      clayTint: 0x3a2466,
      slateTint: 0x291a4d,
      coreTint: 0x6d28d9,
      wallTint: 0x3e2a6e,
      groundTint: 0x5c3f91,
      hillColor: 0x382366,
      waterColor: 0xd946ef,
      skyBg: 0x221647,
      fogColor: 0x2c1b59,
      fogDensity: 0.0125,
      landmark: 'aether',
    },
    useHdrDay: false,
    signColor: '#e879f9',
  },
];

export function getDigSite(id) {
  return DIG_SITES.find((s) => s.id === id) || DIG_SITES[0];
}

export const RESOURCES = {
  dirt:       { id: 'dirt',       name: 'Dirt Clump',     short: 'Dirt',     color: 0x7c5032, metal: 0.0,  rough: 0.96, value: 0,     tier: 0, kind: 'dirt',   icon: '🟫' },
  // Slightly rebalanced starter ores so progression stays engaging across 6 sites
  copper:     { id: 'copper',     name: 'Copper Ore',     short: 'Copper',   color: 0xd9733e, metal: 0.72, rough: 0.38, value: 12,    tier: 0, kind: 'ore',    smeltsTo: 'copper_bar',   icon: '🟠' },
  iron:       { id: 'iron',       name: 'Iron Ore',       short: 'Iron',     color: 0x9ca7b4, metal: 0.78, rough: 0.34, value: 20,    tier: 0, kind: 'ore',    smeltsTo: 'iron_bar',     icon: '⚪' },
  gold:       { id: 'gold',       name: 'Gold Nugget',    short: 'Gold',     color: 0xffc83b, metal: 0.92, rough: 0.22, value: 45,    tier: 1, kind: 'ore',    smeltsTo: 'gold_bar',     icon: '🟡' },
  ruby:       { id: 'ruby',       name: 'Raw Ruby',       short: 'Ruby',     color: 0xe11d48, metal: 0.15, rough: 0.18, value: 85,    tier: 1, kind: 'gem',    polishesTo: 'cut_ruby',     icon: '♦' },
  sapphire:   { id: 'sapphire',   name: 'Raw Sapphire',   short: 'Sapphire', color: 0x2563eb, metal: 0.15, rough: 0.16, value: 115,   tier: 1, kind: 'gem',    polishesTo: 'cut_sapphire', icon: '🔷' },
  emerald:    { id: 'emerald',    name: 'Raw Emerald',    short: 'Emerald',  color: 0x10b981, metal: 0.15, rough: 0.15, value: 175,   tier: 2, kind: 'gem',    polishesTo: 'cut_emerald',  icon: '💚' },
  amethyst:   { id: 'amethyst',   name: 'Amethyst Shard', short: 'Amethyst', color: 0xa855f7, metal: 0.18, rough: 0.14, value: 240,   tier: 2, kind: 'gem',    polishesTo: 'cut_amethyst', icon: '🟣' },
  diamond:    { id: 'diamond',    name: 'Raw Diamond',    short: 'Diamond',  color: 0xcffafe, metal: 0.25, rough: 0.06, value: 400,   tier: 2, kind: 'gem',    polishesTo: 'cut_diamond',  emissive: 0x0e7490, icon: '💎' },
  cloutium:   { id: 'cloutium',   name: 'Cloutium Ore',   short: 'Cloutium', color: 0x38bdf8, metal: 0.95, rough: 0.16, value: 680,   tier: 3, kind: 'ore',    smeltsTo: 'cloutium_bar', emissive: 0x0ea5e9, icon: '💠' },
  rainbow:    { id: 'rainbow',    name: 'Aether Shard',   short: 'Aether',   color: 0xf472b6, metal: 0.55, rough: 0.08, value: 1250,  tier: 3, kind: 'gem',    polishesTo: 'cut_rainbow',  emissive: 0xec4899, icon: '🌈' },

  // New biome-exclusive high-value ores & gems!
  sunstone:   { id: 'sunstone',   name: 'Raw Sunstone',   short: 'Sunstone', color: 0xfb923c, metal: 0.35, rough: 0.12, value: 1150,  tier: 3, kind: 'gem',    polishesTo: 'cut_sunstone', emissive: 0xea580c, icon: '🔥' },
  magma_core: { id: 'magma_core', name: 'Magma Core Ore', short: 'Magma',    color: 0xf97316, metal: 0.85, rough: 0.24, value: 2200,  tier: 4, kind: 'ore',    smeltsTo: 'magma_bar',    emissive: 0xdc2626, icon: '🌋' },
  cryon:      { id: 'cryon',      name: 'Cryon Crystal',  short: 'Cryon',    color: 0x7dd3fc, metal: 0.9,  rough: 0.1,  value: 3900,  tier: 4, kind: 'ore',    smeltsTo: 'cryon_bar',    emissive: 0x0284c7, icon: '❄️' },
  void_shard: { id: 'void_shard', name: 'Void Shard',     short: 'Void',     color: 0x9333ea, metal: 0.45, rough: 0.05, value: 6800,  tier: 5, kind: 'gem',    polishesTo: 'cut_void',     emissive: 0x7e22ce, icon: '🔮' },
  solarite:   { id: 'solarite',   name: 'Solarite Core',  short: 'Solarite', color: 0xfde047, metal: 0.98, rough: 0.08, value: 11500, tier: 5, kind: 'ore',    smeltsTo: 'solarite_bar', emissive: 0xf59e0b, icon: '☀️' },
  meteor_ore: { id: 'meteor_ore', name: 'Meteor Star-Ore', short: 'Star-Ore', color: 0xfef08a, metal: 0.88, rough: 0.08, value: 8500, tier: 5, kind: 'gem', emissive: 0xf97316, icon: '☄️' },

  // Smelted bars
  copper_bar:   { id: 'copper_bar',   name: 'Copper Ingot',   short: 'Cu Bar',   color: 0xe37d44, metal: 0.92, rough: 0.2,  value: 32,    tier: 0, kind: 'bar', icon: '🟧' },
  iron_bar:     { id: 'iron_bar',     name: 'Iron Ingot',     short: 'Fe Bar',   color: 0xcbd5e1, metal: 0.95, rough: 0.18, value: 54,    tier: 0, kind: 'bar', icon: '⬜' },
  gold_bar:     { id: 'gold_bar',     name: 'Gold Ingot',     short: 'Au Bar',   color: 0xffd54f, metal: 0.98, rough: 0.14, value: 120,   tier: 1, kind: 'bar', emissive: 0x713f12, icon: '🟨' },
  cloutium_bar: { id: 'cloutium_bar', name: 'Cloutium Ingot', short: 'Cl Bar',   color: 0x38d6f5, metal: 0.98, rough: 0.12, value: 1720,  tier: 3, kind: 'bar', emissive: 0x0284c7, icon: '🟦' },
  magma_bar:    { id: 'magma_bar',    name: 'Ignis Ingot',    short: 'Ig Bar',   color: 0xfb923c, metal: 0.96, rough: 0.14, value: 5720,  tier: 4, kind: 'bar', emissive: 0xea580c, icon: '🟥' },
  cryon_bar:    { id: 'cryon_bar',    name: 'Permafrost Bar', short: 'Cr Bar',   color: 0xbae6fd, metal: 0.98, rough: 0.08, value: 10920, tier: 4, kind: 'bar', emissive: 0x0ea5e9, icon: '🧊' },
  solarite_bar: { id: 'solarite_bar', name: 'Solarite Ingot', short: 'So Bar',   color: 0xfef08a, metal: 1.0,  rough: 0.06, value: 32200, tier: 5, kind: 'bar', emissive: 0xf59e0b, icon: '✨' },

  // Polished gems
  cut_ruby:     { id: 'cut_ruby',     name: 'Cut Ruby',          short: 'C.Ruby',  color: 0xff2f5f, metal: 0.25, rough: 0.04, value: 245,   tier: 1, kind: 'cutgem', emissive: 0x9f1239, icon: '❤️' },
  cut_sapphire: { id: 'cut_sapphire', name: 'Cut Sapphire',      short: 'C.Sapph', color: 0x3b82f6, metal: 0.25, rough: 0.04, value: 335,   tier: 1, kind: 'cutgem', emissive: 0x1e40af, icon: '💙' },
  cut_emerald:  { id: 'cut_emerald',  name: 'Cut Emerald',       short: 'C.Emer',  color: 0x34d399, metal: 0.25, rough: 0.04, value: 495,   tier: 2, kind: 'cutgem', emissive: 0x065f46, icon: '🟢' },
  cut_amethyst: { id: 'cut_amethyst', name: 'Cut Amethyst',      short: 'C.Amet',  color: 0xc084fc, metal: 0.28, rough: 0.04, value: 690,   tier: 2, kind: 'cutgem', emissive: 0x6b21a8, icon: '💜' },
  cut_diamond:  { id: 'cut_diamond',  name: 'Brilliant Diamond', short: 'B.Diam',  color: 0xe0f7ff, metal: 0.35, rough: 0.02, value: 1180,  tier: 2, kind: 'cutgem', emissive: 0x67e8f9, icon: '✨' },
  cut_rainbow:  { id: 'cut_rainbow',  name: 'Star Aether',       short: 'S.Aeth',  color: 0xf9a8d4, metal: 0.65, rough: 0.02, value: 3650,  tier: 3, kind: 'cutgem', emissive: 0xd946ef, icon: '🌟' },
  cut_sunstone: { id: 'cut_sunstone', name: 'Solar Sunstone',    short: 'S.Sun',   color: 0xfdba74, metal: 0.45, rough: 0.03, value: 3450,  tier: 3, kind: 'cutgem', emissive: 0xf97316, icon: '🧡' },
  cut_void:     { id: 'cut_void',     name: 'Astral Void Gem',   short: 'A.Void',  color: 0xd8b4fe, metal: 0.72, rough: 0.02, value: 20400, tier: 5, kind: 'cutgem', emissive: 0x9333ea, icon: '🌌' },
};

// Shop categories: machines | water | tools | upgrades | expansions | decor
// 92 total items (+35 brand new upgrades, machines, tools, water tech, expansions & relics!)
export const SHOP_ITEMS = [
  // ======================== TOOLS & GEAR (20) ========================
  {
    id: 'shovel_iron', category: 'tools', toolGroup: 'shovel', toolLevel: 2,
    name: 'Iron Shovel', icon: '🪓', tier: 1, price: 110,
    desc: 'Sturdy forged blade. Digs faster and breaks Sunset Clay strata.',
    stats: ['Dig Power 2×', 'Bonus Ore +18%'],
  },
  {
    id: 'shovel_gold', category: 'tools', toolGroup: 'shovel', toolLevel: 3,
    name: 'Gilded Excavator', icon: '🥄', tier: 2, price: 540,
    desc: 'Wide brass scoop digs deeper layers and unlocks Emerald Canyon strata.',
    stats: ['Dig Power 3.5×', 'Strata Power +2'],
  },
  {
    id: 'shovel_cloutium', category: 'tools', toolGroup: 'shovel', toolLevel: 4,
    name: 'Cloutium Mega-Shovel', icon: '🔱', tier: 3, price: 2800,
    desc: 'Glowing mythic excavator that crushes Volcanic Basalt crust!',
    stats: ['Dig Power 6×', '2×2 Mega Scoop'],
  },
  {
    id: 'shovel_titanium', category: 'tools', toolGroup: 'shovel', toolLevel: 5,
    name: 'Titanium Deep-Borer', icon: '🛡️', tier: 4, price: 8500,
    desc: 'Reinforced industrial borer built for Frost Glacier permafrost!',
    stats: ['Dig Power 10×', 'Strata Power +4'],
  },
  {
    id: 'shovel_aether', category: 'tools', toolGroup: 'shovel', toolLevel: 6,
    name: 'Aether Rift Shovel', icon: '🌌', tier: 4, price: 42000,
    desc: 'Warps deep rock straight out of the Aether Caldera crust!',
    stats: ['Dig Power 16×', 'Bonus Gems +40%'],
  },
  {
    id: 'shovel_cosmic', category: 'tools', toolGroup: 'shovel', toolLevel: 7,
    name: 'Cosmic Singularity Scoop', icon: '💫', tier: 4, price: 185000,
    desc: 'Ultimate endgame shovel pulling triple high-tier ore bursts every swing!',
    stats: ['Dig Power 28×', '3× Ore Pop!'],
  },
  {
    id: 'pan_brass', category: 'tools', toolGroup: 'pan', toolLevel: 2,
    name: 'Brass Wash Pan', icon: '🥘', tier: 2, price: 160,
    desc: 'Holds 6 dirt clumps and sifts out +35% bonus ores & gems.',
    stats: ['Capacity: 6', 'Gem Luck +35%'],
  },
  {
    id: 'pan_hydro', category: 'tools', toolGroup: 'pan', toolLevel: 3,
    name: 'Hydro-Jet Pan', icon: '🌀', tier: 3, price: 840,
    desc: 'Pressurized vortex pan holds 10 clumps and washes double nuggets.',
    stats: ['Capacity: 10', '2× Nugget Yield'],
  },
  {
    id: 'pan_plasma', category: 'tools', toolGroup: 'pan', toolLevel: 4,
    name: 'Plasma Vortex Pan', icon: '🔥', tier: 4, price: 5400,
    desc: 'Ionized turbine pan holding 16 clumps with 3× output!',
    stats: ['Capacity: 16', '3× Nugget Yield'],
  },
  {
    id: 'pan_quantum', category: 'tools', toolGroup: 'pan', toolLevel: 5,
    name: 'Quantum Sifter Pan', icon: '✨', tier: 4, price: 36000,
    desc: 'Bends probability to wash 24 clumps into 5× gleaming hauls!',
    stats: ['Capacity: 24', '5× Nugget Yield'],
  },
  {
    id: 'pickaxe_steel', category: 'tools', toolGroup: 'pickaxe', toolLevel: 2,
    name: 'Steel Pickaxe', icon: '⛏', tier: 2, price: 260,
    desc: 'Crack hard rocky slate walls for gold, rubies & sapphires.',
    stats: ['Breaks Slate', 'Ore Bonus +25%'],
  },
  {
    id: 'pickaxe_diamond', category: 'tools', toolGroup: 'pickaxe', toolLevel: 3,
    name: 'Diamond Jackhammer', icon: '⚡', tier: 3, price: 2100,
    desc: 'Shreds deepest volcanic basalt veins at blistering speed.',
    stats: ['Breaks Basalt', '3× Vein Yield'],
  },
  {
    id: 'pickaxe_plasma', category: 'tools', toolGroup: 'pickaxe', toolLevel: 4,
    name: 'Plasma Core Breaker', icon: '☄️', tier: 4, price: 9200,
    desc: 'Superheated plasma tip vaporizes Glacier & Aether seams!',
    stats: ['Breaks Core', '5× Vein Yield'],
  },
  {
    id: 'pickaxe_cosmic', category: 'tools', toolGroup: 'pickaxe', toolLevel: 5,
    name: 'Astral Matter Cleaver', icon: '🌟', tier: 4, price: 65000,
    desc: 'Cleaves dimensional veins for massive 8× Solarite & Void jackpots!',
    stats: ['8× Vein Yield', 'Crit Boost!'],
  },
  {
    id: 'bucket_steel', category: 'tools', toolGroup: 'bucket', toolLevel: 2,
    name: 'Aqua Pressurized Flask', icon: '🪣', tier: 2, price: 190,
    desc: 'Endless self-refilling water flask for washing pans anywhere!',
    stats: ['Infinite Water', 'Instant Wash'],
  },
  {
    id: 'wrench_gold', category: 'tools', toolGroup: 'wrench', toolLevel: 2,
    name: 'Golden Torque Wrench', icon: '🔧', tier: 3, price: 580,
    desc: 'Instantly repairs nearby machines to 100% and overclocks +15%!',
    stats: ['AoE Repair 8m', '+15% Overclock'],
  },
  {
    id: 'wrench_quantum', category: 'tools', toolGroup: 'wrench', toolLevel: 3,
    name: 'Quantum Overdrive Wrench', icon: '🛠️', tier: 4, price: 4800,
    desc: 'Repairs every machine within 16m and grants +35% global speed!',
    stats: ['AoE Repair 16m', '+35% Overclock'],
  },
  {
    id: 'magnet_neo', category: 'tools', toolGroup: 'magnet', toolLevel: 2,
    name: 'Neodymium Magnet', icon: '🧲', tier: 2, price: 360,
    desc: 'Unlocks long-range auto-pickup magnet (toggle with M).',
    stats: ['Pull Radius 11m', 'Toggle: M'],
  },
  {
    id: 'scanner_gem', category: 'tools', toolGroup: 'scanner', toolLevel: 2,
    name: 'Crystal Vein Scanner', icon: '📡', tier: 3, price: 780,
    desc: 'Highlights high-value ore veins and deep gem hotspots in 3D!',
    stats: ['3D Vein Ping', '+15% Gem Rate'],
  },
  {
    id: 'lantern_flood', category: 'tools', toolGroup: 'lantern', toolLevel: 2,
    name: 'Miner Floodlight Rig', icon: '🔦', tier: 2, price: 280,
    desc: 'Powerful warm-white headlamp rig for illuminating deep night pits.',
    stats: ['3× Brighter', 'Deep Pit Glow'],
  },

  // ======================== MACHINES & AUTOMATION (24) ========================
  {
    id: 'drill_t1', category: 'machines', placeable: true, machineType: 'drill_t1',
    name: 'Ram Drill Mk.I', icon: '🔩', tier: 1, price: 160,
    desc: 'Water-powered thumper drill. Place on dirt & connect a pressurized pipe!',
    stats: ['Needs Water', 'Interval: 4.0s', 'Tier 0–1 Ore'],
  },
  {
    id: 'conveyor', category: 'machines', placeable: true, machineType: 'conveyor',
    name: 'Conveyor Belt', icon: '➡️', tier: 1, price: 42,
    desc: 'Moves dirt, ores, ingots & gems smoothly along the belt.',
    stats: ['Speed: 3.0 m/s', 'Snap Grid'],
  },
  {
    id: 'conveyor_ramp', category: 'machines', placeable: true, machineType: 'conveyor_ramp',
    name: 'Inclined Ramp Belt', icon: '↗️', tier: 2, price: 75,
    desc: 'Lifts mined ores & gems upward out of deep excavation pits!',
    stats: ['Lifts +1.0m', 'Auto-Align'],
  },
  {
    id: 'conveyor_turbo', category: 'machines', placeable: true, machineType: 'conveyor_turbo',
    name: 'Turbo Conveyor', icon: '⏩', tier: 3, price: 135,
    desc: 'High-speed yellow chevron belt for mega-production lines.',
    stats: ['Speed: 6.2 m/s', 'Heavy Load'],
  },
  {
    id: 'conveyor_hyper', category: 'machines', placeable: true, machineType: 'conveyor_hyper',
    name: 'Hyper-Loop Conveyor', icon: '🚄', tier: 4, price: 950,
    desc: 'Mag-lev glowing rail belt blazing ores across your claim at 11.5 m/s!',
    stats: ['Speed: 11.5 m/s', '+12% Value'],
  },
  {
    id: 'auto_washer', category: 'machines', placeable: true, machineType: 'auto_washer',
    name: 'Hydro Harvester Washer', icon: '🚿', tier: 2, price: 290,
    desc: 'Automatically washes incoming dirt clumps into clean ores & gems!',
    stats: ['Needs Water', 'Auto-Wash', 'Bonus Gems'],
  },
  {
    id: 'crucible', category: 'machines', placeable: true, machineType: 'crucible',
    name: 'Crucible Furnace', icon: '🔥', tier: 1, price: 240,
    desc: 'Smelts raw ores dropped or conveyed in into glowing ingots (2.4× value).',
    stats: ['2.4× Value', 'Auto-Feed'],
  },
  {
    id: 'auto_smelter', category: 'machines', placeable: true, machineType: 'auto_smelter',
    name: 'Induction Auto-Smelter', icon: '🌋', tier: 3, price: 1050,
    desc: 'Electric arcane forge! Instantly smelts incoming ores at 3.4× bonus.',
    stats: ['3.4× Value', 'Ultra Fast'],
  },
  {
    id: 'plasma_refinery', category: 'machines', placeable: true, machineType: 'plasma_refinery',
    name: 'Plasma Auto-Refinery', icon: '⚗️', tier: 4, price: 18000,
    desc: 'All-in-one titan! Both smelts ores AND polishes gems at massive 4.2× boost!',
    stats: ['Smelts & Cuts', '4.2× Bonus'],
  },
  {
    id: 'gem_polisher', category: 'machines', placeable: true, machineType: 'gem_polisher',
    name: 'Jeweler Gem Polisher', icon: '💠', tier: 3, price: 1350,
    desc: 'Cuts raw gems into faceted beauties for huge value multipliers!',
    stats: ['2.8× Gems', 'Needs Water'],
  },
  {
    id: 'gem_synth', category: 'machines', placeable: true, machineType: 'gem_synth',
    name: 'Master Gem Synthesizer', icon: '💎', tier: 4, price: 48000,
    desc: 'Harmonic laser chamber that supercharges any passing gem or ingot by 2.2×!',
    stats: ['2.2× Boost', 'Needs Water'],
  },
  {
    id: 'ore_sorter', category: 'machines', placeable: true, machineType: 'ore_sorter',
    name: 'Magnetic Ore Sorter', icon: '🔀', tier: 2, price: 350,
    desc: 'Boosts value of passing ores (+18%) and neatly aligns them straight.',
    stats: ['+18% Purity', 'Aligns Items'],
  },
  {
    id: 'auto_seller', category: 'machines', placeable: true, machineType: 'auto_seller',
    name: 'Auto-Seller Chute', icon: '💰', tier: 2, price: 480,
    desc: 'Sells every nugget, bar & gem conveyed or dropped in automatically!',
    stats: ['Instant Sell', '+5% Bonus'],
  },
  {
    id: 'auto_seller_gold', category: 'machines', placeable: true, machineType: 'auto_seller_gold',
    name: 'Royal Vault Chute', icon: '👑', tier: 4, price: 6500,
    desc: 'Gilded express auction chute selling loot instantly for +45% premium!',
    stats: ['Instant Sell', '+45% Bonus'],
  },
  {
    id: 'auto_contract', category: 'machines', placeable: true, machineType: 'auto_contract',
    name: 'Auto-Contract Terminal', icon: '🖥️', tier: 4, price: 22000,
    desc: 'Global brokerage uplink! Grants +35% sell value boost per placed terminal (up to 3×).',
    stats: ['+35% Global', 'Stacks up to 5'],
  },
  {
    id: 'void_magnet', category: 'machines', placeable: true, machineType: 'void_magnet',
    name: 'Void Magnet Tower', icon: '🌀', tier: 4, price: 12500,
    desc: 'Vacuums every loose ore & gem within 14m straight into your Vault!',
    stats: ['14m Vacuum', 'Auto-Vault'],
  },
  {
    id: 'drill_t2', category: 'machines', placeable: true, machineType: 'drill_t2',
    name: 'Rotary Drill Mk.II', icon: '⚙️', tier: 2, price: 720,
    desc: 'Twin-auger industrial drill. Fast output with rich gold & gem odds.',
    stats: ['Needs Water', 'Interval: 2.2s', 'Tier 0–2 Ore'],
  },
  {
    id: 'drill_t3', category: 'machines', placeable: true, machineType: 'drill_t3',
    name: 'Cloutium Core Drill', icon: '💎', tier: 3, price: 2650,
    desc: 'Glowing aqua turbine drill pulling diamonds, amethyst & Cloutium!',
    stats: ['Needs Water', 'Interval: 1.5s', 'Tier 1–3 Ore'],
  },
  {
    id: 'drill_t4', category: 'machines', placeable: true, machineType: 'drill_t4',
    name: 'Seismic Mega-Excavator', icon: '🏗️', tier: 4, price: 9200,
    desc: 'Colossal multi-nozzle rig ejecting twin high-purity ore bursts!',
    stats: ['Needs Water', '2× Burst', 'Interval: 1.2s'],
  },
  {
    id: 'drill_t5', category: 'machines', placeable: true, machineType: 'drill_t5',
    name: 'Quantum Extractor Mk.V', icon: '⚛️', tier: 4, price: 28500,
    desc: 'Zero-point bore rig ejecting TRIPLE Magma, Cryon & Diamond bursts!',
    stats: ['Needs Water', '3× Burst', 'Interval: 0.95s'],
  },
  {
    id: 'drill_t6', category: 'machines', placeable: true, machineType: 'drill_t6',
    name: 'Orbital Laser Excavator', icon: '🛰️', tier: 4, price: 145000,
    desc: 'Ultimate sky-beam drill tearing QUAD Solarite & Void Shard hauls!',
    stats: ['Needs Water', '4× Burst', 'Interval: 0.70s'],
  },
  {
    id: 'auto_spanner', category: 'machines', placeable: true, machineType: 'auto_spanner',
    name: 'Auto-Spanner Bot', icon: '🤖', tier: 3, price: 1650,
    desc: 'Keeps every nearby machine within 8m automatically repaired!',
    stats: ['8m Radius', 'Auto-Repair'],
  },
  {
    id: 'hopper', category: 'machines', placeable: true, machineType: 'hopper',
    name: 'Funnel Hopper', icon: '⏬', tier: 1, price: 110,
    desc: 'Sucks in loose nuggets from nearby ground and drops them straight ahead.',
    stats: ['3.5m Suction', 'Neat Output'],
  },
  {
    id: 'lamp_post', category: 'machines', placeable: true, machineType: 'lamp_post',
    name: 'Hydro Lamp Post', icon: '💡', tier: 1, price: 75,
    desc: 'Warm glowing brass lantern post for lighting deep excavation pits.',
    stats: ['Warm Light', 'Cozy Glow'],
  },

  // ======================== WATER & PIPES (11) ========================
  {
    id: 'intake_iron', category: 'water', placeable: true, machineType: 'intake_iron',
    name: 'Cast-Iron Intake Pump', icon: '🚰', tier: 1, price: 95,
    desc: 'Place along the river edge to pump pressurized water into your pipe grid.',
    stats: ['Output: 120 PSI', 'River Edge'],
  },
  {
    id: 'pipe_straight', category: 'water', placeable: true, machineType: 'pipe_straight',
    name: 'Straight Water Pipe', icon: '━', tier: 1, price: 20,
    desc: 'Carries water pressure along your grid. Glows bright cyan when pressurized!',
    stats: ['Loss: -4 PSI', 'Auto-Connects'],
  },
  {
    id: 'pipe_corner', category: 'water', placeable: true, machineType: 'pipe_corner',
    name: 'Corner Pipe (L-Bend)', icon: '┗', tier: 1, price: 24,
    desc: 'Turns pipe runs 90 degrees around tight corners.',
    stats: ['Loss: -4 PSI', 'Rotatable (R)'],
  },
  {
    id: 'pipe_t', category: 'water', placeable: true, machineType: 'pipe_t',
    name: 'T-Junction Pipe', icon: '┳', tier: 1, price: 32,
    desc: 'Splits water flow in 3 directions to feed rows of drills.',
    stats: ['Loss: -4 PSI', '3-Way Split'],
  },
  {
    id: 'pipe_booster', category: 'water', placeable: true, machineType: 'pipe_booster',
    name: 'Pressure Booster Pump', icon: '🚀', tier: 2, price: 280,
    desc: 'Restores & surges water pressure by +130 PSI mid-line!',
    stats: ['+130 PSI Boost', 'High Flow'],
  },
  {
    id: 'pipe_booster_t2', category: 'water', placeable: true, machineType: 'pipe_booster_t2',
    name: 'Turbo Hydro Amplifier', icon: '⚡', tier: 4, price: 2400,
    desc: 'Super-charged inline pump boosting network pressure by +380 PSI!',
    stats: ['+380 PSI Boost', 'Mega Flow'],
  },
  {
    id: 'intake_brass', category: 'water', placeable: true, machineType: 'intake_brass',
    name: 'Brass High-Flow Intake', icon: '🔌', tier: 2, price: 460,
    desc: 'Heavy twin-piston river intake delivering huge pressure across plots.',
    stats: ['Output: 260 PSI', 'River Edge'],
  },
  {
    id: 'intake_cloutium', category: 'water', placeable: true, machineType: 'intake_cloutium',
    name: 'Cloutium Turbine Intake', icon: '🌊', tier: 3, price: 1950,
    desc: 'Mythic hydro turbine outputting gigantic 520 PSI for giant arrays!',
    stats: ['Output: 520 PSI', 'River Edge'],
  },
  {
    id: 'intake_cryo', category: 'water', placeable: true, machineType: 'intake_cryo',
    name: 'Cryo-Pressure Super-Pump', icon: '❄️', tier: 4, price: 16000,
    desc: 'Liquid-nitrogen cooled hydro cannon blasting an insane 1,250 PSI!',
    stats: ['Output: 1,250 PSI', 'River Edge'],
  },
  {
    id: 'sprinkler', category: 'water', placeable: true, machineType: 'sprinkler',
    name: 'Hydro Spray Sprinkler', icon: '💦', tier: 2, price: 220,
    desc: 'Sprays mist over a 4m area, washing any dirt clumps into ores automatically!',
    stats: ['Needs Water', '4m Auto-Wash'],
  },
  {
    id: 'sprinkler_mega', category: 'water', placeable: true, machineType: 'sprinkler_mega',
    name: 'Typhoon Mist Cannon', icon: '🌪️', tier: 4, price: 1900,
    desc: 'Blankets a massive 9m zone with pressurized mist to wash every clump!',
    stats: ['Needs Water', '9m Auto-Wash'],
  },

  // ======================== PERMANENT UPGRADES (20 multi-level) ========================
  {
    id: 'upg_shovel', category: 'upgrades', maxLevel: 12, basePrice: 95, priceMult: 1.62,
    name: 'Shovel Strength', icon: '💪', tier: 1,
    desc: 'Boosts manual digging speed, dirt yield & bonus nuggets per scoop.',
    effect: '+22% dig yield per level',
  },
  {
    id: 'upg_luck', category: 'upgrades', maxLevel: 12, basePrice: 145, priceMult: 1.66,
    name: 'Prospecting Luck', icon: '🍀', tier: 2,
    desc: 'Raises chance of discovering Gems, Cloutium, Cryon & Void Shards!',
    effect: '+18% gem luck per level',
  },
  {
    id: 'upg_market', category: 'upgrades', maxLevel: 12, basePrice: 135, priceMult: 1.68,
    name: 'Market Haggling', icon: '📈', tier: 2,
    desc: 'Higher payouts from the Sell Scale, Vault & Auto-Seller Chutes!',
    effect: '+14% sell value per level',
  },
  {
    id: 'upg_forge', category: 'upgrades', maxLevel: 10, basePrice: 190, priceMult: 1.72,
    name: 'Forge Mastery', icon: '🔥', tier: 2,
    desc: 'Increases ingot smelt & polished gem value multipliers.',
    effect: '+16% forge bonus per level',
  },
  {
    id: 'upg_pressure', category: 'upgrades', maxLevel: 10, basePrice: 210, priceMult: 1.74,
    name: 'Hydro Pressure Tech', icon: '🌊', tier: 3,
    desc: 'Boosts PSI output of all intakes & boosters and lowers pipe drop.',
    effect: '+20% PSI output per level',
  },
  {
    id: 'upg_drill_speed', category: 'upgrades', maxLevel: 10, basePrice: 260, priceMult: 1.78,
    name: 'Drill Overclocking', icon: '⏱️', tier: 3,
    desc: 'Speeds up EVERY drill, washer, smelter & gem polisher you own!',
    effect: '+15% machine speed per level',
  },
  {
    id: 'upg_durability', category: 'upgrades', maxLevel: 8, basePrice: 220, priceMult: 1.74,
    name: 'Hardened Bearings', icon: '🛡️', tier: 2,
    desc: 'Reduces machine wear & tear drastically so drills keep humming.',
    effect: '-15% wear rate per level',
  },
  {
    id: 'upg_boots', category: 'upgrades', maxLevel: 8, basePrice: 115, priceMult: 1.62,
    name: 'Spring Miner Boots', icon: '🥾', tier: 1,
    desc: 'Move faster around your claim and leap easily out of deep pits!',
    effect: '+10% speed & jump per level',
  },
  {
    id: 'upg_magnet', category: 'upgrades', maxLevel: 10, basePrice: 155, priceMult: 1.64,
    name: 'Magnet Field Boost', icon: '🌀', tier: 2,
    desc: 'Expands auto-magnet scoop radius around your prospector.',
    effect: '+2.5m magnet radius / level',
  },
  {
    id: 'upg_pipe_copper', category: 'upgrades', maxLevel: 5, basePrice: 300, priceMult: 1.82,
    name: 'Copper-Lined Pipes', icon: '🥉', tier: 3,
    desc: 'Upgrades every pipe in the world to sleek low-loss copper lining!',
    effect: '-15% pressure drop / level',
  },
  // +10 NEW multi-level stat upgrades!
  {
    id: 'upg_site_yield', category: 'upgrades', maxLevel: 10, basePrice: 450, priceMult: 1.82,
    name: 'Strata Compression', icon: '⛰️', tier: 3,
    desc: 'Compresses extracted minerals across all 6 dig sites for higher payout!',
    effect: '+18% global value / level',
  },
  {
    id: 'upg_dig_speed', category: 'upgrades', maxLevel: 8, basePrice: 380, priceMult: 1.78,
    name: 'Hydraulic Arms', icon: '🦾', tier: 2,
    desc: 'Smashes through tough Clay, Basalt, Glacier & Aether strata faster!',
    effect: '+1 strata damage / level',
  },
  {
    id: 'upg_double_drop', category: 'upgrades', maxLevel: 8, basePrice: 680, priceMult: 1.85,
    name: 'Twin-Vein Resonance', icon: '✌️', tier: 3,
    desc: 'Chance for any dig, pickaxe hit, or drill burst to duplicate loot!',
    effect: '+12% double drop / level',
  },
  {
    id: 'upg_smelt_speed', category: 'upgrades', maxLevel: 8, basePrice: 520, priceMult: 1.8,
    name: 'Thermite Flux', icon: '⚗️', tier: 3,
    desc: 'Refines molten ingots to hyper-purity for extra selling bonus!',
    effect: '+20% ingot value / level',
  },
  {
    id: 'upg_gem_purity', category: 'upgrades', maxLevel: 8, basePrice: 740, priceMult: 1.84,
    name: 'Laser Faceting', icon: '💎', tier: 3,
    desc: 'Precision optical cuts boost every raw & polished gem payout!',
    effect: '+22% gem value / level',
  },
  {
    id: 'upg_water_flow', category: 'upgrades', maxLevel: 6, basePrice: 820, priceMult: 1.9,
    name: 'Vortex Impellers', icon: '🌪️', tier: 3,
    desc: 'Supercharges how hard pressurized water accelerates every drill!',
    effect: '+25% PSI speed scaling / lv',
  },
  {
    id: 'upg_passive_roi', category: 'upgrades', maxLevel: 10, basePrice: 1500, priceMult: 1.95,
    name: 'Guild Royalties', icon: '🏛️', tier: 4,
    desc: 'Mining guild pays steady passive dividends every single second!',
    effect: '+$85/sec per level',
  },
  {
    id: 'upg_contract_mult', category: 'upgrades', maxLevel: 6, basePrice: 900, priceMult: 1.9,
    name: 'Bounty Broker', icon: '📜', tier: 3,
    desc: 'Negotiates fatter cash rewards whenever you clear a contract!',
    effect: '+25% contract payout / lv',
  },
  {
    id: 'upg_pickaxe_crit', category: 'upgrades', maxLevel: 6, basePrice: 1100, priceMult: 1.92,
    name: 'Seismic Strike', icon: '💥', tier: 4,
    desc: 'Chance for pickaxe hits to trigger a massive 3× ore vein jackpot!',
    effect: '+16% crit jackpot / level',
  },
  {
    id: 'upg_vault_interest', category: 'upgrades', maxLevel: 5, basePrice: 3200, priceMult: 2.2,
    name: 'Compound Vault', icon: '🔐', tier: 4,
    desc: 'Bulk-selling from your Vault pays hefty bonus dividends!',
    effect: '+6% vault sale bonus / lv',
  },

  // ======================== CLAIM EXPANSIONS & WORLD (9) ========================
  {
    id: 'exp_tier2', category: 'expansions', maxLevel: 1, basePrice: 650,
    name: 'Expansion I: Slate Pit', icon: '⛏', tier: 2,
    desc: 'Excavate deeper across every claim! +2 Max Depth everywhere.',
    stats: ['+2 Max Depth', 'Richer Strata'],
  },
  {
    id: 'exp_tier3', category: 'expansions', maxLevel: 1, basePrice: 3400,
    name: 'Expansion II: Core Trench', icon: '💎', tier: 3,
    desc: 'Breaks open deeper diamond & Cloutium seams across every site!',
    stats: ['+2 Max Depth', 'Tier 3 Veins'],
  },
  {
    id: 'exp_tier4', category: 'expansions', maxLevel: 1, basePrice: 14000,
    name: 'Expansion III: Magma Mantle', icon: '🌋', tier: 4,
    desc: 'Deep seismic blasting adds +2 depth layers to all 6 dig sites!',
    stats: ['+2 Max Depth', 'Magma Seams'],
  },
  {
    id: 'exp_tier5', category: 'expansions', maxLevel: 1, basePrice: 78000,
    name: 'Expansion IV: Astral Abyss', icon: '🌌', tier: 4,
    desc: 'Unlocks ultra-deep +3 abyssal layers holding Solarite & Void Shards!',
    stats: ['+3 Max Depth', 'Mythic Loot'],
  },
  {
    id: 'exp_terrace', category: 'expansions', maxLevel: 1, basePrice: 7200,
    name: 'Crystal Terrace Wing', icon: '🔮', tier: 4,
    desc: 'Spawns shimmering giant crystal clusters around your claim + 25% global gem luck!',
    stats: ['+25% Gems', '3D Crystals'],
  },
  {
    id: 'world_foundry', category: 'expansions', maxLevel: 1, basePrice: 1450,
    name: 'Grand Town Foundry', icon: '🏛️', tier: 3,
    desc: 'Upgrades the Trading Post with a towering chimney & +25% sell bonus + gem polishing!',
    stats: ['+25% All Sales', 'Vault Polish'],
  },
  {
    id: 'world_skyport', category: 'expansions', maxLevel: 1, basePrice: 34000,
    name: 'Airship Trade Dock', icon: '🚢', tier: 4,
    desc: 'High-altitude trade barge orbits above your valley granting +35% sell bonus!',
    stats: ['+35% All Sales', '3D Airship'],
  },
  {
    id: 'world_mint', category: 'expansions', maxLevel: 8, basePrice: 1100, priceMult: 2.05,
    name: 'Hydro-Coin Royal Mint', icon: '🏦', tier: 3,
    desc: 'Generates passive royalty income every second straight to your purse!',
    effect: '+$24/sec per level',
  },
  {
    id: 'world_helper', category: 'expansions', maxLevel: 5, basePrice: 1400, priceMult: 2.25,
    name: 'Hover Helper Drone', icon: '🛸', tier: 3,
    desc: 'Glowing 3D drones orbit your pit scooping stray gems straight to your vault!',
    effect: '+1 Helper Bot / level',
  },

  // ======================== EXCLUSIVE AETHER VEHICLES (2) ========================
  {
    id: 'veh_aether_buggy', category: 'expansions', vehicleId: 'aether_buggy',
    requiresSite: 'aether_caldera',
    name: 'Aether Hover-Buggy', icon: '🛸', tier: 5, maxLevel: 1,
    price: 420000, priceMult: 1, speedMult: 2.15, scoopRadius: 5.5,
    desc: 'Exclusive Aether Core Caldera hover-craft! Press F to hop in/out — glowing thrusters, dual headlights & 5.5m ore vacuum scoop.',
    stats: ['Speed 2.15×', 'Ore Scoop 5.5m', 'Press F to Drive'],
    effect: 'Aether Exclusive',
  },
  {
    id: 'veh_star_hauler', category: 'expansions', vehicleId: 'star_hauler',
    requiresSite: 'aether_caldera',
    name: 'Star-Hauler Mining Rig', icon: '🚜', tier: 5, maxLevel: 1,
    price: 1200000, priceMult: 1, speedMult: 2.75, scoopRadius: 9.0,
    desc: 'Colossal obsidian & gold hover-hauler exclusive to Aether Core Caldera! Blazing headlights & 9m auto-vacuum scoop while driving.',
    stats: ['Speed 2.75×', 'Ore Scoop 9.0m', 'Press F to Drive'],
    effect: 'Aether Exclusive',
  },

  // ======================== RELICS & FUN (8) ========================
  {
    id: 'decor_fence', category: 'decor', maxLevel: 1, basePrice: 200,
    name: 'Claim Fence & Banners', icon: '🚩', tier: 1,
    desc: 'Cozy timber perimeter fence with fluttering golden banners around your dig.',
    stats: ['3D World Decor', 'Cozy Look'],
  },
  {
    id: 'decor_lights', category: 'decor', maxLevel: 1, basePrice: 360,
    name: 'Festival Lantern Strings', icon: '🏮', tier: 2,
    desc: 'Drape warm amber string lights overhead above your claim for magical nights!',
    stats: ['Overhead Glow', 'Warm Night Glow'],
  },
  {
    id: 'decor_jetboots', category: 'decor', maxLevel: 1, basePrice: 850,
    name: 'Hydro Jet-Boots', icon: '🚀', tier: 3,
    desc: 'Press Space mid-air for a pressurized water double-jump straight out of any pit!',
    stats: ['Double Jump', 'Water Burst'],
  },
  {
    id: 'decor_statue', category: 'decor', maxLevel: 1, basePrice: 4200,
    name: 'Golden Hydro Statue', icon: '🏆', tier: 3,
    desc: 'Erects a gleaming spinning monument by the bridge. Grants +15% all payouts!',
    stats: ['+15% Sales', '3D Monument'],
  },
  {
    id: 'decor_core', category: 'decor', maxLevel: 1, basePrice: 24000,
    name: 'Grand Hydro Core Relic', icon: '🌟', tier: 4,
    desc: 'Levitating crystal spire! Unleashes permanent 2× value & 2× speed aura!',
    stats: ['2× Value!', '2× Speed!'],
  },
  {
    id: 'decor_obelisk', category: 'decor', maxLevel: 1, basePrice: 45000,
    name: 'Obsidian Prosperity Obelisk', icon: '🗿', tier: 4,
    desc: 'Ancient monolith surging with +40% global gem luck & richer strata!',
    stats: ['+40% Gem Luck', '3D Monument'],
  },
  {
    id: 'decor_aurora', category: 'decor', maxLevel: 1, basePrice: 120000,
    name: 'Aurora Prism Beacon', icon: '🌈', tier: 4,
    desc: 'Radiant sky-pillar sending prism rays aloft and boosting ALL machine speed +50%!',
    stats: ['+50% Speed', 'Sky Beacon'],
  },
  {
    id: 'decor_omega', category: 'decor', maxLevel: 1, basePrice: 450000,
    name: 'Omega Singularity Crown', icon: '👑', tier: 4,
    desc: 'Ultimate tycoon trophy! Permanent 3× ALL Payouts & 2× Drill Speed aura!',
    stats: ['3× Value!', '2× Speed!'],
  },
];

// 22 Contracts spanning starter mining, automation, upgrades, ALL 6 dig sites, and $1,000,000 endgame!
export const CONTRACTS = [
  { id: 'c1',  title: 'First Scoop',            metric: 'dirtDug',         target: 4,       reward: 120,     label: 'Dirt Dug' },
  { id: 'c2',  title: 'Panning Gold',           metric: 'itemsWashed',     target: 5,       reward: 180,     label: 'Items Washed' },
  { id: 'c3',  title: 'Cash In!',               metric: 'itemsSold',       target: 8,       reward: 240,     label: 'Items Sold' },
  { id: 'c4',  title: 'Gear Up!',               metric: 'upgradesBought',  target: 2,       reward: 320,     label: 'Upgrades Bought' },
  { id: 'c5',  title: 'Pipefitter Apprentice',  metric: 'machinesPlaced',  target: 4,       reward: 420,     label: 'Machines Placed' },
  { id: 'c6',  title: 'Forge Fire',             metric: 'itemsSmelted',    target: 6,       reward: 560,     label: 'Ores Smelted' },
  { id: 'c7',  title: 'Under Pressure',         metric: 'maxPressure',     target: 180,     reward: 780,     label: 'Peak PSI' },
  { id: 'c8',  title: 'New Horizons',           metric: 'sitesUnlocked',   target: 2,       reward: 1200,    label: 'Dig Sites Unlocked' },
  { id: 'c9',  title: 'Deep Prospector',        metric: 'dirtDug',         target: 45,      reward: 1600,    label: 'Dirt Dug' },
  { id: 'c10', title: 'Tycoon Automation',      metric: 'machinesPlaced',  target: 16,      reward: 2500,    label: 'Machines Placed' },
  { id: 'c11', title: 'Gem Baron',              metric: 'gemsFound',       target: 20,      reward: 3800,    label: 'Gems Found' },
  { id: 'c12', title: 'Emerald Expedition',     metric: 'sitesUnlocked',   target: 3,       reward: 5500,    label: 'Dig Sites Unlocked' },
  { id: 'c13', title: 'Shopaholic',             metric: 'upgradesBought',  target: 12,      reward: 7200,    label: 'Upgrades Bought' },
  { id: 'c14', title: 'Hydro Mogul',            metric: 'totalEarned',     target: 35000,   reward: 11000,   label: 'Coins Earned' },
  { id: 'c15', title: 'Volcanic Pioneer',       metric: 'sitesUnlocked',   target: 4,       reward: 15000,   label: 'Dig Sites Unlocked' },
  { id: 'c16', title: 'Master Refiner',         metric: 'itemsSmelted',    target: 55,      reward: 18000,   label: 'Ores Smelted' },
  { id: 'c17', title: 'High-Pressure Titan',    metric: 'maxPressure',     target: 600,     reward: 24000,   label: 'Peak PSI' },
  { id: 'c18', title: 'Glacier Conqueror',      metric: 'sitesUnlocked',   target: 5,       reward: 38000,   label: 'Dig Sites Unlocked' },
  { id: 'c19', title: 'Industrial Empire',      metric: 'machinesPlaced',  target: 35,      reward: 52000,   label: 'Machines Placed' },
  { id: 'c20', title: 'Aether Sovereign',       metric: 'sitesUnlocked',   target: 6,       reward: 85000,   label: 'Dig Sites Unlocked' },
  { id: 'c21', title: 'Relic Hunter',           metric: 'upgradesBought',  target: 30,      reward: 125000,  label: 'Upgrades Bought' },
  { id: 'c22', title: 'Hydro Billionaire',      metric: 'totalEarned',     target: 1000000, reward: 250000,  label: 'Coins Earned' },
];

export const HOTBAR_TOOLS = [
  { id: 'shovel',  name: 'Shovel',   icon: '🥄', type: 'tool' },
  { id: 'pan',     name: 'Wash Pan', icon: '🥘', type: 'tool' },
  { id: 'pickaxe', name: 'Pickaxe',  icon: '⛏', type: 'tool' },
  { id: 'bucket',  name: 'Water',    icon: '🪣', type: 'tool' },
  { id: 'wrench',  name: 'Wrench',   icon: '🔧', type: 'tool' },
  { id: 'hand',    name: 'Grab',     icon: '✋', type: 'tool' },
];

export function getShopItem(id) {
  return SHOP_ITEMS.find((it) => it.id === id) || null;
}

export function getItemPrice(item, currentLevel = 0) {
  if (!item) return 0;
  if (item.placeable || item.category === 'tools') return item.price ?? 0;
  const base = Number.isFinite(item.basePrice) ? item.basePrice : (item.price ?? 0);
  if (item.maxLevel === 1) return Math.round(base);
  const rawLvl = Math.max(0, Math.floor(Number(currentLevel) || 0));
  const lvl = Number.isFinite(item.maxLevel) && item.maxLevel > 1 ? Math.min(rawLvl, item.maxLevel - 1) : rawLvl;
  const mult = Number.isFinite(item.priceMult) && item.priceMult > 0 ? item.priceMult : 1.65;
  return Math.round(base * Math.pow(mult, lvl));
}

export function formatMoney(n) {
  const raw = Number(n);
  if (!Number.isFinite(raw)) return '$0';
  const sign = raw < 0 ? '-' : '';
  const abs = Math.floor(Math.abs(raw));
  const tiers = [
    [1e21, 'Sx'],
    [1e18, 'Qi'],
    [1e15, 'Qa'],
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
  ];
  for (let i = 0; i < tiers.length; i++) {
    const [val, suffix] = tiers[i];
    if (abs >= val * 0.999995) {
      return sign + '$' + (abs / val).toFixed(2) + suffix;
    }
  }
  if (abs >= 100_000) return sign + '$' + (abs / 1000).toFixed(1) + 'K';
  return sign + '$' + abs.toLocaleString('en-US');
}

export function formatExactMoney(n) {
  const raw = Number(n);
  if (!Number.isFinite(raw)) return '$0';
  const sign = raw < 0 ? '-' : '';
  const abs = Math.floor(Math.abs(raw));
  return sign + '$' + abs.toLocaleString('en-US');
}

// ==================== 10.0 PROGRESSION: ASCENSION, SITE GATES, MONUMENTS & EVENTS ====================

export const ASCENSION_THRESHOLD = 250_000_000; // $250M lifetime run earnings unlocks 1st Ascension

export const ASCENSION_PERKS = [
  {
    id: 'shard_fortune',
    name: 'Shard Fortune',
    icon: '🔮',
    maxLevel: 10,
    baseCost: 2,
    costMult: 1.8,
    effect: '+25% Hydro Shards per level',
    desc: 'Channel richer astral energy whenever you Ascend for bigger shard payouts.',
  },
  {
    id: 'starter_kit',
    name: 'Starter Drill Kit',
    icon: '🔩',
    maxLevel: 5,
    baseCost: 2,
    costMult: 2.0,
    effect: '+$1.5K, +1 Drill & +4 Pipes / lv',
    desc: 'Start every new Prestige run with bonus cash, Ram Drills & Straight Pipes ready to place!',
  },
  {
    id: 'hydro_surge',
    name: 'Hydro Surge',
    icon: '💧',
    maxLevel: 10,
    baseCost: 2,
    costMult: 1.75,
    effect: '+25% ALL Sell Value per level',
    desc: 'Permanent multiplicative boost to every ore, ingot, gem, and auto-seller payout.',
  },
  {
    id: 'overclock_core',
    name: 'Overclock Core',
    icon: '⚡',
    maxLevel: 10,
    baseCost: 3,
    costMult: 1.8,
    effect: '+20% Machine Speed per level',
    desc: 'Permanent super-charge accelerating every drill, washer, furnace, and polisher.',
  },
  {
    id: 'auto_smelt',
    name: 'Auto-Smelt Aura',
    icon: '🔥',
    maxLevel: 8,
    baseCost: 3,
    costMult: 1.9,
    effect: '+20% Forge & Gem Purity / lv',
    desc: 'Intensifies every ingot and polished gem value multiplier permanently across runs.',
  },
  {
    id: 'turbo_vehicles',
    name: 'Turbo Vehicles',
    icon: '🛸',
    maxLevel: 5,
    baseCost: 3,
    costMult: 2.0,
    effect: '+20% Speed & +2m Scoop / lv',
    desc: 'Boosts prospector & Aether vehicle speed plus widens your ore vacuum scoop radius!',
  },
  {
    id: 'guild_contracts',
    name: 'Guild Contracts+',
    icon: '📜',
    maxLevel: 8,
    baseCost: 2,
    costMult: 1.85,
    effect: '+35% Contract & +25% Mint / lv',
    desc: 'Bigger contract bounty payouts and stronger passive Royal Mint / Guild Royalties.',
  },
  {
    id: 'site_discount',
    name: 'Site Discount',
    icon: '🗺️',
    maxLevel: 6,
    baseCost: 3,
    costMult: 1.9,
    effect: '-10% Site & Upgrade Cost / lv',
    desc: 'Permanent guild rebate reducing all dig site unlocks and shop upgrade prices.',
  },
];

export function getAscensionPerk(id) {
  return ASCENSION_PERKS.find((p) => p.id === id) || null;
}

export function getAscensionPerkCost(perk, currentLevel = 0) {
  if (!perk) return 999999;
  const lvl = Math.max(0, Math.floor(Number(currentLevel) || 0));
  return Math.max(1, Math.round(perk.baseCost * Math.pow(perk.costMult || 1.8, lvl)));
}

export function calcPendingShards(runEarned, shardFortuneLvl = 0) {
  const earned = Number(runEarned) || 0;
  if (earned < ASCENSION_THRESHOLD) return 0;
  const ratio = earned / ASCENSION_THRESHOLD;
  const base = Math.max(3, Math.floor(3 * Math.pow(ratio, 0.38) * (1 + 0.25 * Math.log10(Math.max(1, ratio)))));
  const fortuneMult = 1 + Math.max(0, Math.floor(Number(shardFortuneLvl) || 0)) * 0.25;
  return Math.max(1, Math.floor(base * fortuneMult));
}

export function getSiteGateRequirement(site, prestige = 0) {
  if (!site || !site.gate) return null;
  const p = Math.max(0, Math.floor(Number(prestige) || 0));
  const scale = Math.max(0.4, 1 - p * 0.12);
  return {
    prevSite: site.gate.prevSite,
    dig: Math.max(4, Math.ceil(site.gate.dig * scale)),
    machines: Math.max(2, Math.ceil(site.gate.machines * scale)),
  };
}

export const MEGA_MONUMENTS = [
  {
    id: 'titan_obelisk',
    name: 'Titan Drill Obelisk',
    icon: '🔩',
    target: 1_000_000_000, // $1B
    reward: '+25% Ore Value',
    desc: 'Colossal gilded drilling obelisk rising behind the claim plaza. Boosts every squad payout!',
    color: '#fbbf24',
  },
  {
    id: 'crystal_tower',
    name: 'Crystal Hydro Tower',
    icon: '💎',
    target: 100_000_000_000, // $100B
    reward: '+30% Machine Speed',
    desc: 'Towering cyan prism spire surging pressurized hydro energy across every biome.',
    color: '#38bdf8',
  },
  {
    id: 'orbital_ring',
    name: 'Orbital Trade Ring',
    icon: '🛰️',
    target: 10_000_000_000_000, // $10T
    reward: '+50% Gem Luck',
    desc: 'Giant spinning cosmic halo uniting every prospector under boosted rare gem odds.',
    color: '#c084fc',
  },
  {
    id: 'infinity_citadel',
    name: 'Infinity Core Citadel',
    icon: '🏛️',
    target: 1_000_000_000_000_000, // $1Qa
    reward: 'Grand Ascended Core + 2× All Payouts',
    desc: 'Ultimate cooperative wonder! Radiates a permanent 2× payout aura for the whole squad.',
    color: '#f472b6',
  },
];

export const WORLD_EVENTS = {
  meteor_shower: {
    id: 'meteor_shower',
    name: 'Meteor Shower',
    icon: '☄️',
    color: '#fb923c',
    sub: 'Star-ores raining into your pit!',
  },
  golden_vein: {
    id: 'golden_vein',
    name: 'Golden Vein',
    icon: '✨',
    color: '#facc15',
    sub: '2.5× Gem Luck across all biomes!',
  },
  hydro_flood: {
    id: 'hydro_flood',
    name: 'Hydro Flood',
    icon: '🌊',
    color: '#38bdf8',
    sub: '2× Pipe PSI Surge everywhere!',
  },
};
