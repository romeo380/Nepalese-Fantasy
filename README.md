# Nepalese Fantasy — 2.5D Isometric Action Strategy RPG

A playable 2.5D isometric fantasy action RPG built with **Three.js**, **TypeScript**, **React**, and **Tailwind CSS**.

## Features

- **256×256 Sprite Animation Pipeline**: Extracts and foot-aligns 4-directional `WALK`, `RUN`, `ATTACK`, `HEAVY_ATTACK`, `JUMP`, `SPECIAL_ATTACK` (Blue Lightning Dragon), plus `IDLE`, `JUMP_ATTACK`, `HIT`, and `DEATH` animations from the warrior sprite sheets into GPU-ready transparent atlases.
- **Three Playable 3D Environments** (lazy-loaded with full geometry/material disposal):
  1. **Abandoned Industrial Factory**: Ruined brick factory hall, twin striped smokestacks, spherical water tank, waterfall oasis & wooden bridge, wooden watchtower with red banner, rusted boiler tank, pickup truck, destructible crates & burning barrels, storage depot, and portal gate.
  2. **Barren Wasteland**: Sand canyon terrain, dead twisted trees, rocky formations, ruined outposts, hidden crystal veins, and ambushing enemies.
  3. **Desert Battlefield**: Ancient sandstone gates, brazier-lit arena pillars, fortress ramparts, treasure chests, and the **Obsidian Warlord** boss encounter.
- **Desktop & Mobile Controls**:
  - **Desktop**: `WASD` / Arrow Keys or Left-Click ground to move (A* pathfinding), `Shift` Sprint, `Space` Jump, `J` / Click Sword Slash, `K` Heavy Cleave, `L` Dragon Lightning Special, `E` Interact (Chests / Storage / Portals), `I` Armory & Forge, `1/2/3` Quick Potions, `Z/C` or Right-Drag Camera Yaw, Mouse Wheel Zoom, `Esc/P` Pause.
  - **Mobile**: Multi-touch Walking Touch Pad bottom-left (plus tap-on-ground walking), labeled Attack / Heavy / Special / Jump / Run / Use touch buttons bottom-right, responsive collapsible Quest & Battle Chronicle drawers, and compact tactical minimap.
- **Progression & Persistence**: XP & leveling, Weapon / Armor / Skill upgrades, carried-to-storage resource deposit (`wood`, `stone`, `gold`, `crystals`), alchemy potion crafting, quest rewards, and `localStorage` save/load.
- **Mobile & Android Packaging**:
  - **Direct Android Install (PWA / WebAPK)**: Open the app URL in Chrome on Android and tap **Android / Mobile App** (or **Install Mobile App**) to install fullscreen onto your home screen with offline caching.
  - **Android `.apk` Build (Capacitor)**: Pre-configured in `android/` via Capacitor. Requires JDK 21 & Android SDK (or run the included GitHub Actions workflow `.github/workflows/build-android-apk.yml`).

## Setup & Scripts

```bash
npm install
npm run dev          # Start development server on http://localhost:3000
npm run lint         # Run TypeScript typecheck
npm run build        # Build production bundle
npm run android:sync # Sync dist/ into the Capacitor android/ project
npm run android:apk  # Compile android/app/build/outputs/apk/debug/app-debug.apk
npx tsx --test src/game.test.ts  # Run unit tests
```
