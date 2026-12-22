# Hydro Dig

A 3D Hydroneer-style mining, water-pressure automation, and upgrade tycoon built with **Three.js**, **Vite**, and procedural **Web Audio**.

## Features

- **Diggable 3D Terrain:** Layered excavation (Topsoil → Dirt → Rocky Clay → Deep Slate → Core Mythril) with exposed glowing ore veins.
- **Live Water-Pressure Network:** Place intake pumps along the river edge and route straight, corner, and T-junction pipes plus pressure boosters using BFS-calculated PSI to power drills, washers, sprinklers, and gem polishers.
- **Automation & Processing:** Conveyor belts, inclined ramp belts, turbo belts, magnetic ore sorters, funnel hoppers, crucible furnaces, induction auto-smelters, gem polishers, auto-spanner repair bots, and auto-seller chutes.
- **57 Buyable Items & 120+ Upgrade Levels:** Tools, machines, water & pipe upgrades, permanent stats, claim expansions, passive Royal Mint income, orbiting Hover Helper Drones, Hydro Jet-Boots, and the endgame Grand Hydro Core Relic.
- **Juice & Persistence:** Procedural Web Audio sound effects, particles, floating world popups, 10 guild contracts, Ore Vault with batch smelting/selling, Day / Golden Hour / Night modes, and `localStorage` auto-save.

## Controls

| Key | Action |
| --- | --- |
| `WASD` / Arrow Keys | Move & steer |
| `Shift` | Sprint |
| `Space` | Jump (double-jump with Hydro Jet-Boots) |
| `Mouse` | Look around automatically (click canvas to lock cursor, `Esc` to unlock) |
| `Left-Click` | Dig, scoop, wash, swing pickaxe, repair, or place machine |
| `1–9` / Scroll Wheel | Switch hotbar slot |
| `R` | Rotate machine or pipe preview 90° |
| `X` | Pick up / refund machine under crosshair |
| `E` | Interact (Shop, Sell Scale, wash pan at river, smelt) |
| `B` | Open Hydro Depot Shop |
| `I` / `Tab` | Open Ore Vault & Claim Ledger |
| `Q` | Quick Sell carried & vault ores |
| `C` | Toggle 1st Person / 3rd Person Builder View |
| `M` | Toggle Auto-Magnet |
| `T` | Cycle Day / Golden Hour / Night |

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```
