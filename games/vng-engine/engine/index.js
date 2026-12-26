/**
 * VNG v0.1 — Versatile Next-gen Game Engine
 * 
 * Main entry point. Assembles all systems, creates the game world,
 * and provides the public API for building games on top of VNG.
 * 
 * This is a 1:1 copy of the Homicide browser game mechanics:
 *   - Fixed-tick game loop
 *   - ECS-lite entity system (players, items, bodies, crates)
 *   - AABB collision and wall-sliding movement
 *   - Three.js 3D rendering
 *   - Weapon/inventory system with limb-based damage
 *   - Bot AI with state machine behavior
 *   - Room-based networking with snapshot sync
 * 
 * Running in SANDBOX mode:
 *   - No rounds or phases (always active)
 *   - Single open-air shooting range map
 *   - Target dummies for practice
 * 
 * @version 0.1.0
 * @license MIT
 */

// ── Core ─────────────────────────────────────────────────────────────────────
export { Engine, GameClock, PhaseManager, PHASE, TICK_RATE, TICK_MS, MAX_ROOMS } from './core.js';

// ── Entity ───────────────────────────────────────────────────────────────────
export {
  EntityManager,
  createPlayer,
  createItem,
  createBody,
  createCrate,
  createGorePiece,
  createTransform,
  createHealth,
  createInventory,
  createIdentity,
  createPhysics,
  createAI,
  createLimbs,
  genId,
  LIMB_NAMES,
  isCrawling,
  isLimping,
  getSpeedMultiplier,
} from './entity.js';

// ── World ────────────────────────────────────────────────────────────────────
export { World, Target, TargetManager, RANGE_CONFIG } from './world.js';

// ── Physics ──────────────────────────────────────────────────────────────────
export {
  PhysicsSystem,
  moveWithSlide,
  isBlocked,
  raycastAABB,
  hasLineOfSight,
  dist2D,
  dist2DSq,
  angleTo,
} from './physics.js';

// ── Weapons ──────────────────────────────────────────────────────────────────
export {
  WeaponSystem,
  WEAPONS,
  getWeapon,
  isMelee,
  isFirearm,
  isThrown,
  addWeapon,
  selectSlot,
  startReload,
  finishReload,
  tryFire,
} from './weapons.js';

// ── Health ───────────────────────────────────────────────────────────────────
export {
  HealthSystem,
  applyDamage,
  tickBleeding,
  useBandage,
  usePainkillers,
  useMedkit,
} from './health.js';

// ── Network ──────────────────────────────────────────────────────────────────
export {
  NetworkSystem,
  Room,
  createRoom,
  getRoom,
  listRooms,
  deleteRoom,
  buildRoomSnapshot,
} from './network.js';

// ── AI ───────────────────────────────────────────────────────────────────────
export {
  AISystem,
  BotController,
  BotState,
} from './ai.js';

// ── Renderer ─────────────────────────────────────────────────────────────────
export { RendererSystem } from './renderer.js';

// ── UI ───────────────────────────────────────────────────────────────────────
export {
  UIState,
  HUDRenderer,
} from './ui.js';

// ── Convenience: create a full game instance ─────────────────────────────────
import { Engine } from './core.js';
import { EntityManager, createPlayer } from './entity.js';
import { World, TargetManager } from './world.js';
import { PhysicsSystem } from './physics.js';
import { WeaponSystem } from './weapons.js';
import { HealthSystem } from './health.js';
import { NetworkSystem } from './network.js';
import { AISystem } from './ai.js';
import { RendererSystem } from './renderer.js';
import { HUDRenderer, UIState } from './ui.js';

/**
 * Create a fully-configured VNG game instance (sandbox mode).
 * @param {object} config
 * @param {HTMLCanvasElement} config.canvas - Three.js render canvas
 * @param {HTMLCanvasElement} config.hudCanvas - 2D HUD overlay canvas
 * @returns {object} Game instance with engine, systems, and helpers
 */
export function createGame(config = {}) {
  const engine = new Engine({
    tickRate: config.tickRate ?? 20,
  });

  // Create world (shooting range)
  const world = new World();
  engine.world = world;
  engine.doors = [];

  // Entity manager
  const entityManager = new EntityManager();
  engine.entityManager = entityManager;

  // Target manager
  const targetManager = new TargetManager();
  engine.targetManager = targetManager;

  // Register systems in order
  const physics = new PhysicsSystem();
  const weapons = new WeaponSystem();
  const health = new HealthSystem();
  const ai = new AISystem();
  const network = new NetworkSystem();

  engine.registerSystem(physics);
  engine.registerSystem(weapons);
  engine.registerSystem(health);
  engine.registerSystem(ai);
  engine.registerSystem(network);

  // Renderer
  let renderer = null;
  let hud = null;
  if (config.canvas) {
    renderer = new RendererSystem(config.canvas);
    engine.registerSystem(renderer);
  }
  if (config.hudCanvas) {
    hud = new HUDRenderer(config.hudCanvas);
    hud.resize();
    window.addEventListener('resize', () => hud.resize());
  }

  // Helper: add a player
  function addPlayer(name, color, skin) {
    const spawn = world.getRandomSpawn();
    const player = createPlayer(name, color, skin);
    player.transform.x = spawn.x;
    player.transform.z = spawn.z;
    entityManager.add(player);
    return player;
  }

  // Helper: add a bot
  function addBot(name, color) {
    const spawn = world.getRandomSpawn();
    const player = createPlayer(name, color, Math.floor(Math.random() * 4));
    player.transform.x = spawn.x + (Math.random() - 0.5) * 5;
    player.transform.z = spawn.z + (Math.random() - 0.5) * 5;
    player.network.key = 'bot-' + Math.random().toString(36).slice(2, 10);
    entityManager.add(player);
    ai.addBot(player);
    return player;
  }

  // Helper: reset all targets
  function resetTargets() {
    targetManager.resetAll();
  }

  // Update targets each frame
  engine.onTick(() => {
    targetManager.update(1 / engine.config.tickRate);
  });

  // Render loop addon for HUD
  if (hud) {
    engine.onTick(() => {
      const snap = engine.snapshot();
      hud.state.update(snap);
      hud.render();
    });
  }

  return {
    engine,
    world,
    entityManager,
    targetManager,
    physics,
    weapons,
    health,
    ai,
    network,
    renderer,
    hud,
    addPlayer,
    addBot,
    resetTargets,

    start() { engine.start(); },
    stop() { engine.stop(); },
  };
}

// ── Version ──────────────────────────────────────────────────────────────────
export const VERSION = '0.1.0';
export const ENGINE_NAME = 'VNG';
