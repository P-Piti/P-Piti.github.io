/**
 * VNG v0.1 — Core Game Loop & Phase Manager
 * 
 * Provides the heartbeat of the engine: a fixed-timestep game loop with
 * configurable tick rate, game phase lifecycle (waiting → prep → active → ended),
 * and a registry system for hooking into ticks.
 * 
 * Inspired by the Homicide browser game's tick/broadcast architecture.
 */

// ── Constants ────────────────────────────────────────────────────────────────
export const TICK_RATE = 20;                    // ticks per second
export const TICK_MS = 1000 / TICK_RATE;        // ms between ticks
export const MAX_ROOMS = 64;                    // concurrent room cap
export const ROOM_IDLE_TIMEOUT = 120_000;       // ms before empty room auto-closes
export const PHASE = Object.freeze({
  WAITING: 'waiting',
  PREP:    'prep',
  ACTIVE:  'active',
  ENDED:   'ended',
});

// ── Game Clock ───────────────────────────────────────────────────────────────
export class GameClock {
  constructor() {
    this.now = Date.now();
    this.elapsed = 0;        // total ms since engine start
    this.ticks = 0;          // total ticks elapsed
    this.dt = 0;             // last frame delta in seconds
    this._lastFrame = 0;
  }

  /** Advance the clock. Call once per requestAnimationFrame. */
  update(timestamp) {
    this.dt = Math.min(0.1, (timestamp - this._lastFrame) / 1000);
    this._lastFrame = timestamp;
    this.now = Date.now();
    this.elapsed += this.dt * 1000;
  }
}

// ── Phase Manager ────────────────────────────────────────────────────────────
// Sandbox mode: phases are disabled, always stays in ACTIVE
export class PhaseManager {
  constructor(config = {}) {
    // Always active in sandbox mode
    this.phase = PHASE.ACTIVE;
    this.phaseEnd = 0;
    this.roundEnd = 0;
    this.prepDuration = config.prepDuration ?? 10_000;
    this.roundDuration = config.roundDuration ?? 180_000;
    this.endDuration = config.endDuration ?? 8_000;
    this.winner = null;
    this.winReason = null;
    this._listeners = new Map();
  }

  on(phase, cb) {
    if (!this._listeners.has(phase)) this._listeners.set(phase, []);
    this._listeners.get(phase).push(cb);
  }

  _emit(phase, data) {
    const cbs = this._listeners.get(phase) ?? [];
    for (const cb of cbs) cb(data);
  }

  /** No-op in sandbox mode — phases are disabled */
  transition(newPhase, now) {
    // Phases disabled in sandbox — always ACTIVE
    return;
  }

  /** No-op in sandbox mode */
  update(now) {
    // No phase transitions in sandbox
  }

  /** No-op in sandbox mode */
  endRound(winner, reason, now) {
    return;
  }

  getSnapshot(now) {
    return {
      phase: this.phase,       // always ACTIVE
      phaseLeft: 0,
      roundLeft: 0,
      winner: null,
      winReason: null,
    };
  }
}

// ── Engine Core ──────────────────────────────────────────────────────────────
export class Engine {
  constructor(config = {}) {
    this.config = {
      tickRate: config.tickRate ?? TICK_RATE,
      maxRooms: config.maxRooms ?? MAX_ROOMS,
      ...config,
    };
    this.clock = new GameClock();
    this.phases = new PhaseManager(config);
    this._tickAccum = 0;
    this._running = false;
    this._rafId = null;
    this._systems = [];          // registered systems (update order)
    this._rooms = new Map();     // roomId → Room
    this._lastActivity = new Map();
    this._onTick = [];           // global tick callbacks
    this._version = 0;           // world version counter
  }

  /** Register a system — its `update(dt, engine)` runs each tick. */
  registerSystem(system) {
    this._systems.push(system);
    system.engine = this;
    if (system.init) system.init(this);
    return this;
  }

  /** Add a global tick listener. */
  onTick(cb) {
    this._onTick.push(cb);
  }

  /** Start the game loop. */
  start() {
    if (this._running) return;
    this._running = true;
    this.clock._lastFrame = performance.now();
    this._loop(performance.now());
  }

  /** Stop the game loop. */
  stop() {
    this._running = false;
    if (this._rafId) cancelAnimationFrame(this._rafId);
  }

  _loop(timestamp) {
    if (!this._running) return;
    this._rafId = requestAnimationFrame((t) => this._loop(t));

    this.clock.update(timestamp);
    const dt = this.clock.dt;
    const now = this.clock.now;

    // Phase transitions
    this.phases.update(now);

    // Fixed-timestep tick accumulation
    this._tickAccum += dt * 1000;
    const tickMs = 1000 / this.config.tickRate;

    while (this._tickAccum >= tickMs) {
      this._tickAccum -= tickMs;
      this.clock.ticks++;
      this._version++;

      // Run all systems
      for (const sys of this._systems) {
        if (sys.update) sys.update(1 / this.config.tickRate, this);
      }

      // Global tick callbacks
      for (const cb of this._onTick) cb(this);

      // Room idle cleanup
      for (const [id, ts] of this._rooms.entries()) {
        // (rooms manage their own cleanup)
      }
    }

    // Variable-rate render/update (systems that need per-frame)
    for (const sys of this._systems) {
      if (sys.render) sys.render(dt, this);
    }
  }

  get worldVer() { return this._version; }

  /** Build a snapshot of engine state for networking. */
  snapshot() {
    const now = this.clock.now;
    return {
      type: 'snap',
      t: now,
      ...this.phases.getSnapshot(now),
      version: this._version,
    };
  }
}
