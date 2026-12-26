# VNG v0.1 — Versatile Next-gen Game Engine

A modular browser-based game engine built from the architecture of the **Homicide Browser** multiplayer FPS game. VNG provides a complete foundation for building 3D browser games with real-time networking, physics, combat, and AI.

## Architecture

```
engine/
├── core.js        — Game loop (fixed-tick), phase manager, engine core
├── entity.js      — ECS-lite entity system (players, items, bodies, crates, gore)
├── world.js       — Grid-based map system with 3 built-in maps
├── physics.js     — AABB collision, wall-sliding movement, raycasting, LOS
├── weapons.js     — 9 weapons, inventory management, fire/reload logic
├── health.js      — Limb-based damage, bleeding, pain, healing
├── renderer.js    — Three.js 3D rendering (top-down or FPS camera)
├── network.js     — Room management, snapshot-based networking
├── ai.js          — Bot AI with state machine (patrol/seek/combat/flee)
├── ui.js          — Canvas-based HUD overlay (health, weapons, minimap)
└── index.js       — Public API, system registration, createGame() helper
```

## Features

- **Fixed-tick game loop** — deterministic 20 Hz simulation with frame-rate-independent rendering
- **Phase system** — waiting → prep → active → ended lifecycle
- **Entity management** — players, items, bodies, crates, gore particles
- **Limb-based damage** — 6 body parts, bleeding, pain, crawling, limping
- **9 weapons** — fists, knife, baton, Glock, Deagle, MP5, AK-47, shotgun, grenades
- **Grid-based maps** — 3 maps (warehouse, office, depot) with walls, tables, doors, spawns
- **AABB collision** — wall-sliding movement, raycasting, line-of-sight
- **Three.js renderer** — 3D scene with shadows, fog, player capsules
- **Bot AI** — state machine behavior with target acquisition and strafing
- **Room networking** — create/join rooms, snapshot sync, connection lifecycle
- **HUD overlay** — health bars, weapon info, player list, crosshair, phase timer

## Quick Start

```html
<script type="module">
  import { createGame } from './engine/index.js';

  const game = createGame({
    canvas: document.getElementById('game-canvas'),
    hudCanvas: document.getElementById('hud-canvas'),
    map: 'warehouse',
  });

  game.addBot('Alpha', '#ff4444');
  game.addBot('Bravo', '#4488ff');
  game.start();
</script>
```

## Controls

| Key | Action |
|-----|--------|
| W/A/S/D | Move |
| Mouse | Look (pointer lock) |
| Left Click | Fire weapon |
| 1-4 | Switch weapon slot |
| R | Reload |
| C | Toggle crouch |
| Tab | Show player list |

## Engine API

### `createGame(config)`
Creates a fully-configured game instance with all systems wired up.

```js
const game = createGame({
  canvas: HTMLCanvasElement,      // Three.js render target
  hudCanvas: HTMLCanvasElement,   // 2D HUD overlay
  map: 'warehouse',               // 'warehouse' | 'office' | 'depot'
  tickRate: 20,                   // simulation Hz
  phases: {
    prepDuration: 10000,          // ms before round starts
    roundDuration: 180000,        // ms round length
    endDuration: 8000,            // ms after round ends
  },
});
```

### Systems
All systems implement `init(engine)` and optionally `update(dt, engine)` / `render(dt, engine)`.

- `PhysicsSystem` — movement with wall sliding, world bounds clamping
- `WeaponSystem` — reload timers, fire rate limiting
- `HealthSystem` — bleed ticks, pain decay
- `AISystem` — bot state machine updates
- `NetworkSystem` — snapshot broadcast to connected players
- `RendererSystem` — Three.js scene management and rendering

### Entity Model
```js
const player = createPlayer('Name', '#color', skinIndex);
player.transform.x = 10;      // position
player.transform.yaw = 1.5;   // facing direction
player.health.hp = 100;       // hit points
player.limbs.head.hp = 50;    // per-limb health
player.inventory.items[1] = { w: 'glock', mag: 17 };
```

### Weapons
```js
import { WEAPONS, addWeapon, tryFire } from './engine/index.js';

addWeapon(player, 'ak47');
const result = tryFire(player, Date.now(), entityManager, world);
// result: { kind: 'gun', results: [{ target, limb, damage }], weapon: 'ak47' }
```

## Built on Homicide's Architecture

VNG extracts and generalizes the core systems from the Homicide browser game:

- **Tick/broadcast model** — fixed-rate simulation with snapshot-based state sync
- **Room lifecycle** — create → waiting → prep → active → ended → cleanup
- **Limb damage** — per-limb HP, bleeding rates, crawling/limping penalties
- **Bot behavior** — patrol waypoints, target acquisition, combat strafing
- **Map format** — string-grid maps parsed into collision boxes, spawns, doors
- **Networking** — SSE-style streaming with join/msg/bye/ping protocol

## License

MIT
