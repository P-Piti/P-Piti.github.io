/**
 * VNG v0.1 — Bot AI System
 * 
 * Simple but effective bot behavior: patrol, seek, engage, flee.
 * Uses the world grid for navigation targets and line-of-sight for combat.
 * Inspired by Homicide's bot logic with state machines and target acquisition.
 */

import { dist2D, hasLineOfSight, angleTo } from './physics.js';
import { getWeapon } from './weapons.js';

// ── Bot States ───────────────────────────────────────────────────────────────
export const BotState = Object.freeze({
  IDLE:    'idle',
  PATROL:  'patrol',
  SEEK:    'seek',
  COMBAT:  'combat',
  FLEE:    'flee',
});

// ── Bot Controller ───────────────────────────────────────────────────────────
export class BotController {
  constructor(player, world) {
    this.player = player;
    this.world = world;
    this.state = BotState.PATROL;
    this.targetX = 0;
    this.targetZ = 0;
    this.rethinkTimer = Math.random() * 3;
    this.combatTarget = null;
    this.lastFireTime = 0;
    this.strafeDir = Math.random() > 0.5 ? 1 : -1;
    this.strafeTimer = 0;
  }

  update(dt, entityManager, boxes) {
    const p = this.player;
    if (!p.health.alive) return;

    const t = p.transform;
    this.rethinkTimer -= dt;

    // State machine
    switch (this.state) {
      case BotState.IDLE:
        this._updateIdle(dt);
        break;
      case BotState.PATROL:
        this._updatePatrol(dt, entityManager, boxes);
        break;
      case BotState.SEEK:
        this._updateSeek(dt, entityManager, boxes);
        break;
      case BotState.COMBAT:
        this._updateCombat(dt, entityManager, boxes);
        break;
      case BotState.FLEE:
        this._updateFlee(dt, entityManager, boxes);
        break;
    }
  }

  _updateIdle(dt) {
    if (this.rethinkTimer <= 0) {
      this._pickPatrolTarget();
      this.state = BotState.PATROL;
    }
  }

  _updatePatrol(dt, entityManager, boxes) {
    // Check for enemies while patrolling
    const enemy = this._findNearestEnemy(entityManager, boxes, 25);
    if (enemy) {
      this.combatTarget = enemy;
      this.state = BotState.COMBAT;
      return;
    }

    // Move toward patrol target
    this._moveToward(this.targetX, this.targetZ, dt);

    // Reached target or timeout → new target
    if (this.rethinkTimer <= 0 || dist2D(this.player.transform.x, this.player.transform.z, this.targetX, this.targetZ) < 1.5) {
      this._pickPatrolTarget();
    }
  }

  _updateSeek(dt, entityManager, boxes) {
    const enemy = this._findNearestEnemy(entityManager, boxes, 30);
    if (enemy) {
      this.combatTarget = enemy;
      this.state = BotState.COMBAT;
      return;
    }

    if (this.rethinkTimer <= 0) {
      this._pickPatrolTarget();
      this.state = BotState.PATROL;
    }
  }

  _updateCombat(dt, entityManager, boxes) {
    const target = this.combatTarget;
    if (!target || !target.health.alive) {
      this.combatTarget = null;
      this.state = BotState.PATROL;
      this.rethinkTimer = 1 + Math.random() * 2;
      return;
    }

    const t = this.player.transform;
    const dist = dist2D(t.x, t.z, target.transform.x, target.transform.z);

    // Lose sight
    if (!hasLineOfSight(boxes, t.x, t.z, target.transform.x, target.transform.z)) {
      this.state = BotState.SEEK;
      this.targetX = target.transform.x;
      this.targetZ = target.transform.z;
      this.rethinkTimer = 4;
      return;
    }

    // Face target
    t.yaw = angleTo(t.x, t.z, target.transform.x, target.transform.z);

    // Strafe while in combat
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeDir *= -1;
      this.strafeTimer = 0.5 + Math.random() * 1.5;
    }

    const perpX = -Math.cos(t.yaw) * this.strafeDir;
    const perpZ = Math.sin(t.yaw) * this.strafeDir;
    const strafeSpeed = 2.5;

    // Move: closer if far, strafe if close
    if (dist > 12) {
      this._moveToward(target.transform.x, target.transform.z, dt);
    } else if (dist < 4) {
      // Back up slightly
      const awayX = t.x + Math.sin(t.yaw) * 2;
      const awayZ = t.z + Math.cos(t.yaw) * 2;
      this._moveToward(awayX, awayZ, dt * 0.5);
    }

    // Fire weapon
    this._tryFireCombat(dt, dist);

    // Flee if low health
    if (this.player.health.hp < 25) {
      this.state = BotState.FLEE;
      this.rethinkTimer = 3;
    }
  }

  _updateFlee(dt, entityManager, boxes) {
    if (this.player.health.hp > 50) {
      this.state = BotState.PATROL;
      this.rethinkTimer = 2;
      return;
    }

    if (this.rethinkTimer <= 0) {
      this._pickPatrolTarget();
      this.rethinkTimer = 3;
    }

    this._moveToward(this.targetX, this.targetZ, dt, 1.3);
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  _pickPatrolTarget() {
    const spawn = this.world.getRandomSpawn();
    this.targetX = spawn.x;
    this.targetZ = spawn.z;
    this.rethinkTimer = 3 + Math.random() * 5;
  }

  _findNearestEnemy(entityManager, boxes, maxDist) {
    let closest = null;
    let closestDist = maxDist;
    const t = this.player.transform;

    for (const other of entityManager.players.values()) {
      if (other.id === this.player.id || !other.health.alive) continue;
      const d = dist2D(t.x, t.z, other.transform.x, other.transform.z);
      if (d > closestDist) continue;
      if (!hasLineOfSight(boxes, t.x, t.z, other.transform.x, other.transform.z)) continue;
      closestDist = d;
      closest = other;
    }
    return closest;
  }

  _moveToward(tx, tz, dt, speedMult = 1.0) {
    const t = this.player.transform;
    const dx = tx - t.x;
    const dz = tz - t.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 0.5) return;

    const speed = 4.0 * speedMult;
    const nx = t.x + (dx / dist) * speed * dt;
    const nz = t.z + (dz / dist) * speed * dt;
    t.x = nx;
    t.z = nz;
    t.moving = true;
    t.yaw = Math.atan2(-dx, -dz);
  }

  _tryFireCombat(dt, dist) {
    const now = Date.now();
    const inv = this.player.inventory;
    const item = inv.items[inv.selected];
    if (!item) return;

    const w = getWeapon(item.w);
    if (!w) return;

    // Rate limit with some human-like delay
    const fireDelay = w.fireRate + Math.random() * 80;
    if (now - this.lastFireTime < fireDelay) return;

    // Only fire if target is in front
    const t = this.player.transform;
    const target = this.combatTarget;
    if (!target) return;

    const dx = target.transform.x - t.x;
    const dz = target.transform.z - t.z;
    const dotProduct = (-Math.sin(t.yaw) * dx + -Math.cos(t.yaw) * dz) / Math.max(0.01, dist);

    if (dotProduct > 0.85) {
      this.lastFireTime = now;
      // Fire event is handled by the weapon system
      if (this.player._fireRequested) this.player._fireRequested = true;
    }
  }
}

// ── AI System for Engine ─────────────────────────────────────────────────────
export class AISystem {
  constructor() {
    this.engine = null;
    this.bots = new Map();  // playerId → BotController
  }

  init(engine) { this.engine = engine; }

  addBot(player) {
    const world = this.engine?.world;
    if (!world) return;
    this.bots.set(player.id, new BotController(player, world));
  }

  removeBot(playerId) {
    this.bots.delete(playerId);
  }

  update(dt, engine) {
    const em = engine.entityManager;
    const world = engine.world;
    if (!em || !world) return;

    const boxes = world.getCollisionBoxes(
      [...em.crates.values()],
      engine.doors ?? []
    );

    for (const [id, bot] of this.bots) {
      const player = em.players.get(id);
      if (!player || !player.health.alive) continue;
      bot.update(dt, em, boxes);
    }
  }
}
