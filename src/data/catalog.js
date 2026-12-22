// Complete data catalog for Hydro Dig: resources, tools, machines, pipes, upgrades, expansions, relics & contracts

export const RESOURCES = {
  dirt:      { id: 'dirt',      name: 'Dirt Clump',     short: 'Dirt',     color: 0x7c5032, metal: 0.0, rough: 0.96, value: 0,    tier: 0, kind: 'dirt',   icon: '🟫' },
  copper:    { id: 'copper',    name: 'Copper Ore',     short: 'Copper',   color: 0xd9733e, metal: 0.72, rough: 0.38, value: 18,   tier: 0, kind: 'ore',    smeltsTo: 'copper_bar', icon: '🟠' },
  iron:      { id: 'iron',      name: 'Iron Ore',       short: 'Iron',     color: 0x9ca7b4, metal: 0.78, rough: 0.34, value: 28,   tier: 0, kind: 'ore',    smeltsTo: 'iron_bar',   icon: '⚪' },
  gold:      { id: 'gold',      name: 'Gold Nugget',    short: 'Gold',     color: 0xffc83b, metal: 0.92, rough: 0.22, value: 65,   tier: 1, kind: 'ore',    smeltsTo: 'gold_bar',   icon: '🟡' },
  ruby:      { id: 'ruby',      name: 'Raw Ruby',       short: 'Ruby',     color: 0xe11d48, metal: 0.15, rough: 0.18, value: 110,  tier: 1, kind: 'gem',    polishesTo: 'cut_ruby',     icon: '♦' },
  sapphire:  { id: 'sapphire',  name: 'Raw Sapphire',   short: 'Sapphire', color: 0x2563eb, metal: 0.15, rough: 0.16, value: 145,  tier: 1, kind: 'gem',    polishesTo: 'cut_sapphire', icon: '🔷' },
  emerald:   { id: 'emerald',   name: 'Raw Emerald',    short: 'Emerald',  color: 0x10b981, metal: 0.15, rough: 0.15, value: 210,  tier: 2, kind: 'gem',    polishesTo: 'cut_emerald',  icon: '💚' },
  amethyst:  { id: 'amethyst',  name: 'Amethyst Shard', short: 'Amethyst', color: 0xa855f7, metal: 0.18, rough: 0.14, value: 290,  tier: 2, kind: 'gem',    polishesTo: 'cut_amethyst', icon: '🟣' },
  diamond:   { id: 'diamond',   name: 'Raw Diamond',    short: 'Diamond',  color: 0xcffafe, metal: 0.25, rough: 0.06, value: 480,  tier: 2, kind: 'gem',    polishesTo: 'cut_diamond',  emissive: 0x0e7490, icon: '💎' },
  cloutium:  { id: 'cloutium',  name: 'Cloutium Ore',   short: 'Cloutium', color: 0x38bdf8, metal: 0.95, rough: 0.16, value: 780,  tier: 3, kind: 'ore',    smeltsTo: 'cloutium_bar', emissive: 0x0ea5e9, icon: '💠' },
  rainbow:   { id: 'rainbow',   name: 'Aether Shard',   short: 'Aether',   color: 0xf472b6, metal: 0.55, rough: 0.08, value: 1450, tier: 3, kind: 'gem',    polishesTo: 'cut_rainbow',  emissive: 0xec4899, icon: '🌈' },

  // Smelted bars (2.4× raw ore value)
  copper_bar:   { id: 'copper_bar',   name: 'Copper Ingot',   short: 'Cu Bar',  color: 0xe37d44, metal: 0.92, rough: 0.2,  value: 43,   tier: 0, kind: 'bar', icon: '🟧' },
  iron_bar:     { id: 'iron_bar',     name: 'Iron Ingot',     short: 'Fe Bar',  color: 0xcbd5e1, metal: 0.95, rough: 0.18, value: 67,   tier: 0, kind: 'bar', icon: '⬜' },
  gold_bar:     { id: 'gold_bar',     name: 'Gold Ingot',     short: 'Au Bar',  color: 0xffd54f, metal: 0.98, rough: 0.14, value: 156,  tier: 1, kind: 'bar', emissive: 0x713f12, icon: '🟨' },
  cloutium_bar: { id: 'cloutium_bar', name: 'Cloutium Ingot', short: 'Cl Bar',  color: 0x38d6f5, metal: 0.98, rough: 0.12, value: 1872, tier: 3, kind: 'bar', emissive: 0x0284c7, icon: '🟦' },

  // Polished gems (2.8× raw gem value)
  cut_ruby:     { id: 'cut_ruby',     name: 'Cut Ruby',          short: 'C.Ruby',  color: 0xff2f5f, metal: 0.25, rough: 0.04, value: 308,  tier: 1, kind: 'cutgem', emissive: 0x9f1239, icon: '❤️' },
  cut_sapphire: { id: 'cut_sapphire', name: 'Cut Sapphire',      short: 'C.Sapph', color: 0x3b82f6, metal: 0.25, rough: 0.04, value: 406,  tier: 1, kind: 'cutgem', emissive: 0x1e40af, icon: '💙' },
  cut_emerald:  { id: 'cut_emerald',  name: 'Cut Emerald',       short: 'C.Emer',  color: 0x34d399, metal: 0.25, rough: 0.04, value: 588,  tier: 2, kind: 'cutgem', emissive: 0x065f46, icon: '🟢' },
  cut_amethyst: { id: 'cut_amethyst', name: 'Cut Amethyst',      short: 'C.Amet',  color: 0xc084fc, metal: 0.28, rough: 0.04, value: 812,  tier: 2, kind: 'cutgem', emissive: 0x6b21a8, icon: '💜' },
  cut_diamond:  { id: 'cut_diamond',  name: 'Brilliant Diamond', short: 'B.Diam',  color: 0xe0f7ff, metal: 0.35, rough: 0.02, value: 1344, tier: 2, kind: 'cutgem', emissive: 0x67e8f9, icon: '✨' },
  cut_rainbow:  { id: 'cut_rainbow',  name: 'Star Aether',       short: 'S.Aeth',  color: 0xf9a8d4, metal: 0.65, rough: 0.02, value: 4060, tier: 3, kind: 'cutgem', emissive: 0xd946ef, icon: '🌟' },
};

// Shop categories: machines | water | tools | upgrades | expansions | decor
export const SHOP_ITEMS = [
  // ======================== TOOLS & GEAR ========================
  {
    id: 'shovel_iron', category: 'tools', toolGroup: 'shovel', toolLevel: 2,
    name: 'Iron Shovel', icon: '🪓', tier: 1, price: 95,
    desc: 'Sturdy forged blade. Digs faster and spawns richer dirt clumps.',
    stats: ['Dig Power 2×', 'Bonus Ore +18%'],
  },
  {
    id: 'shovel_gold', category: 'tools', toolGroup: 'shovel', toolLevel: 3,
    name: 'Gilded Excavator', icon: '🥄', tier: 2, price: 480,
    desc: 'Wide brass scoop digs a deeper punch and yields extra nuggets.',
    stats: ['Dig Power 3.5×', 'Area Dig 1.5m'],
  },
  {
    id: 'shovel_cloutium', category: 'tools', toolGroup: 'shovel', toolLevel: 4,
    name: 'Cloutium Mega-Shovel', icon: '🔱', tier: 4, price: 2400,
    desc: 'Glowing mythic excavator that scoops massive multi-tile hauls!',
    stats: ['Dig Power 6×', '2×2 Mega Scoop'],
  },
  {
    id: 'pan_brass', category: 'tools', toolGroup: 'pan', toolLevel: 2,
    name: 'Brass Wash Pan', icon: '🥘', tier: 2, price: 140,
    desc: 'Holds 6 dirt clumps and sifts out +35% bonus ores & gems.',
    stats: ['Capacity: 6', 'Gem Luck +35%'],
  },
  {
    id: 'pan_hydro', category: 'tools', toolGroup: 'pan', toolLevel: 3,
    name: 'Hydro-Jet Pan', icon: '🌀', tier: 3, price: 760,
    desc: 'Pressurized vortex pan holds 10 clumps and washes double nuggets.',
    stats: ['Capacity: 10', '2× Nugget Yield'],
  },
  {
    id: 'pickaxe_steel', category: 'tools', toolGroup: 'pickaxe', toolLevel: 2,
    name: 'Steel Pickaxe', icon: '⛏', tier: 2, price: 220,
    desc: 'Crack hard Tier 2 rocky slate walls for gold, rubies & sapphires.',
    stats: ['Breaks Slate', 'Ore Bonus +25%'],
  },
  {
    id: 'pickaxe_diamond', category: 'tools', toolGroup: 'pickaxe', toolLevel: 3,
    name: 'Diamond Jackhammer', icon: '⚡', tier: 4, price: 1850,
    desc: 'Shreds deepest Tier 3 core veins at blistering speed.',
    stats: ['Breaks Core', '3× Vein Yield'],
  },
  {
    id: 'bucket_steel', category: 'tools', toolGroup: 'bucket', toolLevel: 2,
    name: 'Aqua Pressurized Flask', icon: '🪣', tier: 2, price: 165,
    desc: 'Endless self-refilling water flask for washing pans anywhere!',
    stats: ['Infinite Water', 'Instant Wash'],
  },
  {
    id: 'wrench_gold', category: 'tools', toolGroup: 'wrench', toolLevel: 2,
    name: 'Golden Torque Wrench', icon: '🔧', tier: 3, price: 520,
    desc: 'Instantly repairs nearby machines to 100% and overclocks +15%!',
    stats: ['AoE Repair', '+15% Overclock'],
  },
  {
    id: 'magnet_neo', category: 'tools', toolGroup: 'magnet', toolLevel: 2,
    name: 'Neodymium Magnet', icon: '🧲', tier: 2, price: 320,
    desc: 'Unlocks long-range auto-pickup magnet (toggle with M).',
    stats: ['Pull Radius 11m', 'Toggle: M'],
  },
  {
    id: 'scanner_gem', category: 'tools', toolGroup: 'scanner', toolLevel: 2,
    name: 'Crystal Vein Scanner', icon: '📡', tier: 3, price: 690,
    desc: 'Highlights high-value ore veins and deep gem hotspots in 3D!',
    stats: ['3D Vein Ping', '+15% Gem Rate'],
  },
  {
    id: 'lantern_flood', category: 'tools', toolGroup: 'lantern', toolLevel: 2,
    name: 'Miner Floodlight Rig', icon: '🔦', tier: 2, price: 240,
    desc: 'Powerful warm-white headlamp rig for illuminating deep night pits.',
    stats: ['3× Brighter', 'Deep Pit Glow'],
  },

  // ======================== MACHINES & AUTOMATION ========================
  {
    id: 'drill_t1', category: 'machines', placeable: true, machineType: 'drill_t1',
    name: 'Ram Drill Mk.I', icon: '🔩', tier: 1, price: 140,
    desc: 'Water-powered thumper drill. Place on dirt & connect a pressurized pipe!',
    stats: ['Needs Water', 'Interval: 4.0s', 'Tier 0–1 Ore'],
  },
  {
    id: 'conveyor', category: 'machines', placeable: true, machineType: 'conveyor',
    name: 'Conveyor Belt', icon: '➡️', tier: 1, price: 38,
    desc: 'Moves dirt, ores, ingots & gems smoothly along the belt.',
    stats: ['Speed: 3.0 m/s', 'Snap Grid'],
  },
  {
    id: 'conveyor_ramp', category: 'machines', placeable: true, machineType: 'conveyor_ramp',
    name: 'Inclined Ramp Belt', icon: '↗️', tier: 2, price: 68,
    desc: 'Lifts mined ores & gems upward out of deep excavation pits!',
    stats: ['Lifts +1.0m', 'Auto-Align'],
  },
  {
    id: 'conveyor_turbo', category: 'machines', placeable: true, machineType: 'conveyor_turbo',
    name: 'Turbo Conveyor', icon: '⏩', tier: 3, price: 115,
    desc: 'High-speed yellow chevron belt for mega-production lines.',
    stats: ['Speed: 6.2 m/s', 'Heavy Load'],
  },
  {
    id: 'auto_washer', category: 'machines', placeable: true, machineType: 'auto_washer',
    name: 'Hydro Harvester Washer', icon: '🚿', tier: 2, price: 260,
    desc: 'Automatically washes incoming dirt clumps into clean ores & gems!',
    stats: ['Needs Water', 'Auto-Wash', 'Bonus Gems'],
  },
  {
    id: 'crucible', category: 'machines', placeable: true, machineType: 'crucible',
    name: 'Crucible Furnace', icon: '🔥', tier: 1, price: 210,
    desc: 'Smelts raw ores dropped or conveyed in into glowing ingots (2.4× value).',
    stats: ['2.4× Value', 'Auto-Feed'],
  },
  {
    id: 'auto_smelter', category: 'machines', placeable: true, machineType: 'auto_smelter',
    name: 'Induction Auto-Smelter', icon: '🌋', tier: 3, price: 890,
    desc: 'Electric arcane forge! Instantly smelts incoming ores at 3.4× bonus.',
    stats: ['3.4× Value', 'Ultra Fast'],
  },
  {
    id: 'gem_polisher', category: 'machines', placeable: true, machineType: 'gem_polisher',
    name: 'Jeweler Gem Polisher', icon: '💠', tier: 3, price: 1150,
    desc: 'Cuts raw rubies, sapphires, emeralds, amethyst, diamonds & Aether for 2.8× value!',
    stats: ['2.8× Gems', 'Needs Water'],
  },
  {
    id: 'ore_sorter', category: 'machines', placeable: true, machineType: 'ore_sorter',
    name: 'Magnetic Ore Sorter', icon: '🔀', tier: 2, price: 310,
    desc: 'Boosts value of passing ores (+18%) and neatly aligns them straight.',
    stats: ['+18% Purity', 'Aligns Items'],
  },
  {
    id: 'auto_seller', category: 'machines', placeable: true, machineType: 'auto_seller',
    name: 'Auto-Seller Chute', icon: '💰', tier: 2, price: 420,
    desc: 'Sells every nugget, bar & gem conveyed or dropped in automatically!',
    stats: ['Instant Sell', '+5% Bonus'],
  },
  {
    id: 'drill_t2', category: 'machines', placeable: true, machineType: 'drill_t2',
    name: 'Rotary Drill Mk.II', icon: '⚙️', tier: 2, price: 620,
    desc: 'Twin-auger industrial drill. Fast output with rich gold & gem odds.',
    stats: ['Needs Water', 'Interval: 2.2s', 'Tier 0–2 Ore'],
  },
  {
    id: 'drill_t3', category: 'machines', placeable: true, machineType: 'drill_t3',
    name: 'Cloutium Core Drill', icon: '💎', tier: 3, price: 2250,
    desc: 'Glowing aqua turbine drill pulling diamonds, amethyst & Cloutium!',
    stats: ['Needs Water', 'Interval: 1.5s', 'Tier 1–3 Ore'],
  },
  {
    id: 'drill_t4', category: 'machines', placeable: true, machineType: 'drill_t4',
    name: 'Seismic Mega-Excavator', icon: '🏗️', tier: 4, price: 7800,
    desc: 'Colossal multi-nozzle rig ejecting twin high-purity ore bursts!',
    stats: ['Needs Water', '2× Burst', 'Interval: 1.2s', 'All Tiers!'],
  },
  {
    id: 'auto_spanner', category: 'machines', placeable: true, machineType: 'auto_spanner',
    name: 'Auto-Spanner Bot', icon: '🤖', tier: 3, price: 1450,
    desc: 'Keeps every nearby machine within 8m automatically repaired!',
    stats: ['8m Radius', 'Auto-Repair'],
  },
  {
    id: 'hopper', category: 'machines', placeable: true, machineType: 'hopper',
    name: 'Funnel Hopper', icon: '⏬', tier: 1, price: 95,
    desc: 'Sucks in loose nuggets from nearby ground and drops them straight ahead.',
    stats: ['3.5m Suction', 'Neat Output'],
  },
  {
    id: 'lamp_post', category: 'machines', placeable: true, machineType: 'lamp_post',
    name: 'Hydro Lamp Post', icon: '💡', tier: 1, price: 65,
    desc: 'Warm glowing brass lantern post for lighting deep excavation pits.',
    stats: ['Warm Light', 'Cozy Glow'],
  },

  // ======================== WATER & PIPES ========================
  {
    id: 'intake_iron', category: 'water', placeable: true, machineType: 'intake_iron',
    name: 'Cast-Iron Intake Pump', icon: '🚰', tier: 1, price: 85,
    desc: 'Place along the river edge to pump pressurized water into your pipe grid.',
    stats: ['Output: 120 PSI', 'River Edge'],
  },
  {
    id: 'pipe_straight', category: 'water', placeable: true, machineType: 'pipe_straight',
    name: 'Straight Water Pipe', icon: '━', tier: 1, price: 18,
    desc: 'Carries water pressure along your grid. Glows bright cyan when pressurized!',
    stats: ['Loss: -4 PSI', 'Auto-Connects'],
  },
  {
    id: 'pipe_corner', category: 'water', placeable: true, machineType: 'pipe_corner',
    name: 'Corner Pipe (L-Bend)', icon: '┗', tier: 1, price: 22,
    desc: 'Turns pipe runs 90 degrees around tight corners.',
    stats: ['Loss: -4 PSI', 'Rotatable (R)'],
  },
  {
    id: 'pipe_t', category: 'water', placeable: true, machineType: 'pipe_t',
    name: 'T-Junction Pipe', icon: '┳', tier: 1, price: 28,
    desc: 'Splits water flow in 3 directions to feed rows of drills.',
    stats: ['Loss: -4 PSI', '3-Way Split', 'Auto-Connects'],
  },
  {
    id: 'pipe_booster', category: 'water', placeable: true, machineType: 'pipe_booster',
    name: 'Pressure Booster Pump', icon: '🚀', tier: 2, price: 240,
    desc: 'Restores & surges water pressure by +130 PSI mid-line!',
    stats: ['+130 PSI Boost', 'High Flow'],
  },
  {
    id: 'intake_brass', category: 'water', placeable: true, machineType: 'intake_brass',
    name: 'Brass High-Flow Intake', icon: '⚡', tier: 2, price: 390,
    desc: 'Heavy twin-piston river intake delivering huge pressure across plots.',
    stats: ['Output: 260 PSI', 'River Edge'],
  },
  {
    id: 'intake_cloutium', category: 'water', placeable: true, machineType: 'intake_cloutium',
    name: 'Cloutium Turbine Intake', icon: '🌊', tier: 4, price: 1650,
    desc: 'Mythic hydro turbine outputting gigantic 520 PSI for giant arrays!',
    stats: ['Output: 520 PSI', 'River Edge'],
  },
  {
    id: 'sprinkler', category: 'water', placeable: true, machineType: 'sprinkler',
    name: 'Hydro Spray Sprinkler', icon: '💦', tier: 2, price: 195,
    desc: 'Sprays mist over a 4m area, washing any dirt clumps into ores automatically!',
    stats: ['Needs Water', '4m Auto-Wash'],
  },

  // ======================== PERMANENT UPGRADES (multi-level) ========================
  {
    id: 'upg_shovel', category: 'upgrades', maxLevel: 10, basePrice: 80, priceMult: 1.58,
    name: 'Shovel Strength', icon: '💪', tier: 1,
    desc: 'Boosts manual digging speed, dirt yield & bonus nuggets per scoop.',
    effect: '+22% dig yield per level',
  },
  {
    id: 'upg_luck', category: 'upgrades', maxLevel: 10, basePrice: 120, priceMult: 1.62,
    name: 'Prospecting Luck', icon: '🍀', tier: 2,
    desc: 'Raises chance of discovering Rubies, Emeralds, Diamonds & Aether!',
    effect: '+18% gem luck per level',
  },
  {
    id: 'upg_market', category: 'upgrades', maxLevel: 10, basePrice: 110, priceMult: 1.65,
    name: 'Market Haggling', icon: '📈', tier: 2,
    desc: 'Higher payouts from the Sell Scale, Vault & Auto-Seller Chutes!',
    effect: '+14% sell value per level',
  },
  {
    id: 'upg_forge', category: 'upgrades', maxLevel: 8, basePrice: 160, priceMult: 1.7,
    name: 'Forge Mastery', icon: '🔥', tier: 2,
    desc: 'Increases ingot smelt & polished gem value multipliers.',
    effect: '+16% forge bonus per level',
  },
  {
    id: 'upg_pressure', category: 'upgrades', maxLevel: 8, basePrice: 175, priceMult: 1.7,
    name: 'Hydro Pressure Tech', icon: '🌊', tier: 3,
    desc: 'Boosts PSI output of all intakes & boosters and lowers pipe drop.',
    effect: '+20% PSI output per level',
  },
  {
    id: 'upg_drill_speed', category: 'upgrades', maxLevel: 8, basePrice: 220, priceMult: 1.75,
    name: 'Drill Overclocking', icon: '⏱️', tier: 3,
    desc: 'Speeds up EVERY drill, washer, smelter & gem polisher you own!',
    effect: '+15% machine speed per level',
  },
  {
    id: 'upg_durability', category: 'upgrades', maxLevel: 6, basePrice: 190, priceMult: 1.72,
    name: 'Hardened Bearings', icon: '🛡️', tier: 2,
    desc: 'Reduces machine wear & tear drastically so drills keep humming.',
    effect: '-15% wear rate per level',
  },
  {
    id: 'upg_boots', category: 'upgrades', maxLevel: 6, basePrice: 95, priceMult: 1.6,
    name: 'Spring Miner Boots', icon: '🥾', tier: 1,
    desc: 'Move faster around your claim and leap easily out of deep pits!',
    effect: '+10% speed & jump per level',
  },
  {
    id: 'upg_magnet', category: 'upgrades', maxLevel: 8, basePrice: 130, priceMult: 1.6,
    name: 'Magnet Field Boost', icon: '🌀', tier: 2,
    desc: 'Expands auto-magnet scoop radius and adds vault storage bonus.',
    effect: '+2.5m magnet radius / level',
  },
  {
    id: 'upg_pipe_copper', category: 'upgrades', maxLevel: 5, basePrice: 260, priceMult: 1.8,
    name: 'Copper-Lined Pipes', icon: '🥉', tier: 3,
    desc: 'Upgrades every pipe in the world to sleek low-loss copper lining!',
    effect: '-15% pressure drop / level',
  },

  // ======================== CLAIM EXPANSIONS & WORLD ========================
  {
    id: 'exp_tier2', category: 'expansions', maxLevel: 1, basePrice: 550,
    name: 'Claim Expansion I: Slate Pit', icon: '⛏', tier: 2,
    desc: 'Excavate wider and deeper into rocky Slate! Unlocks rich Gold, Emerald & Amethyst.',
    stats: ['Depth -4m', 'Wider Grid'],
  },
  {
    id: 'exp_tier3', category: 'expansions', maxLevel: 1, basePrice: 2800,
    name: 'Claim Expansion II: Core Trench', icon: '💎', tier: 3,
    desc: 'Breaks open the mythic deep layer holding Diamonds, Cloutium & Aether shards!',
    stats: ['Depth -6m', 'Tier 3 Veins'],
  },
  {
    id: 'exp_terrace', category: 'expansions', maxLevel: 1, basePrice: 6200,
    name: 'Crystal Terrace Wing', icon: '🔮', tier: 4,
    desc: 'Spawns shimmering giant crystal clusters around your claim + 25% global gem luck!',
    stats: ['+25% Gems', '3D Crystals'],
  },
  {
    id: 'world_foundry', category: 'expansions', maxLevel: 1, basePrice: 1200,
    name: 'Grand Town Foundry', icon: '🏛️', tier: 3,
    desc: 'Upgrades the Trading Post with a towering chimney, banners & +25% sell bonus!',
    stats: ['+25% All Sales', '3D Upgrade'],
  },
  {
    id: 'world_mint', category: 'expansions', maxLevel: 5, basePrice: 900, priceMult: 2.1,
    name: 'Hydro-Coin Royal Mint', icon: '🏦', tier: 3,
    desc: 'Generates passive royalty income every second straight to your purse!',
    effect: '+$12/sec per level',
  },
  {
    id: 'world_helper', category: 'expansions', maxLevel: 3, basePrice: 1100, priceMult: 2.3,
    name: 'Hover Helper Drone', icon: '🛸', tier: 3,
    desc: 'A cute glowing 3D drone orbits your pit, scooping stray gems straight to your vault!',
    effect: '+1 Helper Bot / level',
  },

  // ======================== RELICS & FUN ========================
  {
    id: 'decor_fence', category: 'decor', maxLevel: 1, basePrice: 180,
    name: 'Claim Fence & Banners', icon: '🚩', tier: 1,
    desc: 'Cozy timber perimeter fence with fluttering golden banners around your dig.',
    stats: ['3D World Decor', 'Cozy Look'],
  },
  {
    id: 'decor_lights', category: 'decor', maxLevel: 1, basePrice: 320,
    name: 'Festival Lantern Strings', icon: '🏮', tier: 2,
    desc: 'Drape warm amber string lights overhead above your claim for magical nights!',
    stats: ['Overhead Glow', 'Warm Night Glow'],
  },
  {
    id: 'decor_jetboots', category: 'decor', maxLevel: 1, basePrice: 750,
    name: 'Hydro Jet-Boots', icon: '🚀', tier: 3,
    desc: 'Press Space mid-air for a pressurized water double-jump straight out of any pit!',
    stats: ['Double Jump', 'Water Burst'],
  },
  {
    id: 'decor_statue', category: 'decor', maxLevel: 1, basePrice: 3400,
    name: 'Golden Hydro Statue', icon: '🏆', tier: 3,
    desc: 'Erects a gleaming spinning monument by the bridge. Grants +15% all payouts!',
    stats: ['+15% Sales', '3D Monument'],
  },
  {
    id: 'decor_core', category: 'decor', maxLevel: 1, basePrice: 15000,
    name: 'Grand Hydro Core Relic', icon: '🌟', tier: 4,
    desc: 'Endgame levitating crystal spire! Unleashes permanent 2× value & speed aura!',
    stats: ['2× Value!', '2× Speed!'],
  },
];

export const CONTRACTS = [
  { id: 'c1', title: 'First Scoop',          metric: 'dirtDug',        target: 3,     reward: 120,   label: 'Dirt Dug' },
  { id: 'c2', title: 'Panning Gold',         metric: 'itemsWashed',    target: 4,     reward: 180,   label: 'Items Washed' },
  { id: 'c3', title: 'Cash In!',             metric: 'itemsSold',      target: 6,     reward: 240,   label: 'Items Sold' },
  { id: 'c4', title: 'Pipefitter Apprentice',metric: 'machinesPlaced', target: 4,     reward: 350,   label: 'Machines Placed' },
  { id: 'c5', title: 'Forge Fire',           metric: 'itemsSmelted',   target: 5,     reward: 500,   label: 'Ores Smelted' },
  { id: 'c6', title: 'Under Pressure',       metric: 'maxPressure',    target: 180,   reward: 700,   label: 'Peak PSI' },
  { id: 'c7', title: 'Deep Prospector',      metric: 'dirtDug',        target: 35,    reward: 1200,  label: 'Dirt Dug' },
  { id: 'c8', title: 'Tycoon Automation',    metric: 'machinesPlaced', target: 16,    reward: 2200,  label: 'Machines Placed' },
  { id: 'c9', title: 'Gem Baron',            metric: 'gemsFound',      target: 15,    reward: 3500,  label: 'Gems Found' },
  { id: 'c10',title: 'Hydro Mogul',          metric: 'totalEarned',    target: 25000, reward: 10000, label: 'Coins Earned' },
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
  const mult = Number.isFinite(item.priceMult) && item.priceMult > 0 ? item.priceMult : 1.6;
  return Math.round(base * Math.pow(mult, lvl));
}

export function formatMoney(n) {
  const raw = Number(n);
  if (!Number.isFinite(raw)) return '$0';
  const sign = raw < 0 ? '-' : '';
  const abs = Math.floor(Math.abs(raw));
  if (abs >= 999_995_000) return sign + '$' + (abs / 1_000_000_000).toFixed(2) + 'B';
  if (abs >= 999_950) return sign + '$' + (abs / 1_000_000).toFixed(2) + 'M';
  if (abs >= 100_000) return sign + '$' + (abs / 1000).toFixed(1) + 'K';
  return sign + '$' + abs.toLocaleString('en-US');
}
