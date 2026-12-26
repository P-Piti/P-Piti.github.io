/**
 * VNG v0.1 — Health & Damage System
 * 
 * Handles applying damage to limbs, bleeding, pain, death,
 * downed state, and healing/treatment. Inspired by Homicide's
 * detailed limb-based damage model.
 */

import { LIMB_NAMES, isCrawling, isLimping, createBody } from './entity.js';

// ── Damage Application ───────────────────────────────────────────────────────

/**
 * Apply damage to a player's specific limb.
 * Returns { killed, downed, limbDestroyed } flags.
 */
export function applyDamage(player, limbName, rawDamage) {
  const h = player.health;
  const limb = player.limbs[limbName];
  if (!limb || !h.alive) return { killed: false, downed: false, limbDestroyed: false };

  // Armor absorbs some chest/head damage
  let absorbed = 0;
  if ((limbName === 'chest' || limbName === 'head') && h.armor > 0) {
    absorbed = Math.min(h.armor, rawDamage * 0.4);
    h.armor -= absorbed;
    rawDamage -= absorbed;
  }

  // Apply to limb
  limb.hp -= rawDamage;
  const limbDestroyed = limb.hp <= 0;
  if (limbDestroyed) {
    limb.hp = 0;
    limb.broken = true;
    limb.bleeding = Math.min(5, limb.bleeding + 2);
  }

  // Scale damage to HP based on limb
  const limbFactor = limbName === 'head' ? 2.0 : limbName === 'chest' ? 1.5 : 0.8;
  const hpDamage = rawDamage * limbFactor * 0.5;
  h.hp -= hpDamage;

  // Pain increases
  h.pain = Math.min(100, h.pain + rawDamage * 0.3);

  // Blood loss
  h.blood = Math.max(0, h.blood - rawDamage * 0.2);
  if (limbDestroyed) {
    limb.missing = true;
    limb.bleeding = 5;
    h.blood = Math.max(0, h.blood - 15);
  }

  // Check death
  let killed = false;
  if (h.hp <= 0 || limbName === 'head' && limb.hp <= 0) {
    h.hp = 0;
    h.alive = false;
    killed = true;
  }

  // Check downed state (legs destroyed)
  let downed = false;
  if (!killed && (limbName === 'leftLeg' || limbName === 'rightLeg') && limbDestroyed) {
    if (isCrawling(player.limbs)) {
      h.down = true;
      h.downUntil = Date.now() + 30000; // 30s to be revived
      downed = true;
    }
  }

  return { killed, downed, limbDestroyed };
}

// ── Bleed Tick ───────────────────────────────────────────────────────────────

/** Apply ongoing bleed damage. Call each tick. */
export function tickBleeding(player, dt) {
  if (!player.health.alive) return;

  let totalBleed = 0;
  for (const name of LIMB_NAMES) {
    totalBleed += player.limbs[name].bleeding;
  }

  if (totalBleed > 0) {
    player.health.blood = Math.max(0, player.health.blood - totalBleed * dt * 0.5);
    player.health.hp -= totalBleed * dt * 0.3;

    if (player.health.blood <= 0 || player.health.hp <= 0) {
      player.health.hp = 0;
      player.health.alive = false;
    }
  }

  // Pain slowly decays
  if (player.health.pain > 0) {
    player.health.pain = Math.max(0, player.health.pain - dt * 2);
  }
}

// ── Healing ──────────────────────────────────────────────────────────────────

export function useBandage(player) {
  if (player.health.supplies.bandage <= 0) return false;
  player.health.supplies.bandage--;
  // Stop bleeding on one random bleeding limb
  for (const name of LIMB_NAMES) {
    if (player.limbs[name].bleeding > 0) {
      player.limbs[name].bleeding = Math.max(0, player.limbs[name].bleeding - 2);
      return true;
    }
  }
  return false;
}

export function usePainkillers(player) {
  if (player.health.supplies.painkillers <= 0) return false;
  player.health.supplies.painkillers--;
  player.health.pain = Math.max(0, player.health.pain - 40);
  return true;
}

export function useMedkit(player) {
  if (player.health.medkits <= 0) return false;
  player.health.medkits--;
  player.health.hp = Math.min(player.health.maxHp, player.health.hp + 60);
  player.health.blood = Math.min(100, player.health.blood + 40);
  // Reduce bleeding on all limbs
  for (const name of LIMB_NAMES) {
    player.limbs[name].bleeding = Math.max(0, player.limbs[name].bleeding - 1);
  }
  return true;
}

// ── Health System for Engine ─────────────────────────────────────────────────
export class HealthSystem {
  constructor() { this.engine = null; }
  init(engine) { this.engine = engine; }

  update(dt, engine) {
    for (const player of engine.entityManager.players.values()) {
      tickBleeding(player, dt);
    }
  }
}
