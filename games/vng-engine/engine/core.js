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
export class PhaseManager {
  constructor(config = {}) {
    this.phase = PHASE.WAITING;
    this.phaseEnd = 0;           // timestamp when current phase expires
    this.roundEnd = 0;           // timestamp when active round expires
    this.prepDuration = config.prepDuration ?? 10_000;   // ms
    this.roundDuration = config.roundDuration ?? 180_000; // ms (3 min)
    this.endDuration = config.endDuration ?? 8_000;       // ms
    this.winner = null;
    this.winReason = null;
    this._listeners = new Map(); // phase → [cb]
  }

  on(phase, cb) {
    if (!this._listeners.has(phase)) this._listeners.set(phase, []);
    this._listeners.get(phase).push(cb);
  }

  _emit(phase, data) {
    const cbs = this._listeners.get(phase) ?? [];
    for (const cb of cbs) cb(data);
  }

  /** Transition to a new phase. */
  transition(newPhase, now) {
    const old = this.phase;
    this.phase = newPhase;

    switch (newPhase) {
      case PHASE.PREP:
        this.phaseEnd = now + this.prepDuration;
        break;
      case PHASE.ACTIVE:
        this.roundEnd = now + this.roundDuration;
        this.phaseEnd = 0;
        break;
      case PHASE.ENDED:
        this.phaseEnd = now + this.endDuration;
        break;
      case PHASE.WAITING:
        this.phaseEnd = 0;
        this.roundEnd = 0;
        this.winner = null;
        this.winReason = null;
        break;
    }
    this._emit(newPhase, { from: old, now });
  }

  /** Check if current phase has expired; auto-transition. */
  update(now) {
    if (this.phaseEnd && now >= this.phaseEnd) {
      switch (this.phase) {
        case PHASE.PREP:
          this.transition(PHASE.ACTIVE, now);
          break;
        case PHASE.ENDED:
          this.transition(PHASE.WAITING, now);
          break;
      }
    }
    if (this.phase === PHASE.ACTIVE && now >= this.roundEnd) {
      this.transition(PHASE.ENDED, now);
    }
  }

  /** Force end the round with a winner. */
  endRound(winner, reason, now) {
    this.winner = winner;
    this.winReason = reason;
    this.transition(PHASE.ENDED, now);
  }

  getSnapshot(now) {
    return {
      phase: this.phase,
      phaseLeft: this.phaseEnd ? Math.max(0, this.phaseEnd - now) : 0,
      roundLeft: this.phase === PHASE.ACTIVE ? Math.max(0, this.roundEnd - now) : 0,
      winner: this.winner,
      winReason: this.winReason,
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
