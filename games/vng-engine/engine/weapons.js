/**
 * VNG v0.1 — Weapon System
 * 
 * Weapon definitions, inventory management, firing logic, reloads,
 * and damage calculation with limb targeting.
 * Modeled after Homicide's arsenal: fists, knife, baton, pistols, rifles, shotguns, grenades.
 */

// ── Weapon Definitions ───────────────────────────────────────────────────────
export const WEAPONS = {
  fists: {
    id: 'fists',
    name: 'Fists',
    type: 'melee',
    damage: 8,
    range: 1.5,
    fireRate: 400,        // ms between shots
    magSize: 0,
    reloadMs: 0,
    spread: 0,
    moveSpeed: 1.0,
    headshotMult: 1.5,
    limbMult: { head: 1.5, chest: 1.0, leftArm: 0.8, rightArm: 0.8, leftLeg: 0.7, rightLeg: 0.7 },
  },
  knife: {
    id: 'knife',
    name: 'Knife',
    type: 'melee',
    damage: 35,
    range: 1.8,
    fireRate: 500,
    magSize: 0,
    reloadMs: 0,
    spread: 0,
    moveSpeed: 1.0,
    headshotMult: 2.0,
    limbMult: { head: 2.0, chest: 1.5, leftArm: 1.0, rightArm: 1.0, leftLeg: 0.9, rightLeg: 0.9 },
  },
  baton: {
    id: 'baton',
    name: 'Baton',
    type: 'melee',
    damage: 20,
    range: 2.0,
    fireRate: 600,
    magSize: 0,
    reloadMs: 0,
    spread: 0,
    moveSpeed: 1.0,
    headshotMult: 1.8,
    limbMult: { head: 1.8, chest: 1.2, leftArm: 1.0, rightArm: 1.0, leftLeg: 0.8, rightLeg: 0.8 },
  },
  glock: {
    id: 'glock',
    name: 'Glock 17',
    type: 'pistol',
    damage: 22,
    range: 50,
    fireRate: 120,
    magSize: 17,
    reloadMs: 1500,
    spread: 0.03,
    moveSpeed: 0.95,
    headshotMult: 3.0,
    limbMult: { head: 3.0, chest: 1.5, leftArm: 0.8, rightArm: 0.8, leftLeg: 0.6, rightLeg: 0.6 },
  },
  deagle: {
    id: 'deagle',
    name: 'Desert Eagle',
    type: 'pistol',
    damage: 45,
    range: 55,
    fireRate: 250,
    magSize: 7,
    reloadMs: 2000,
    spread: 0.04,
    moveSpeed: 0.9,
    headshotMult: 3.5,
    limbMult: { head: 3.5, chest: 2.0, leftArm: 1.0, rightArm: 1.0, leftLeg: 0.8, rightLeg: 0.8 },
  },
  mp5: {
    id: 'mp5',
    name: 'MP5',
    type: 'smg',
    damage: 18,
    range: 40,
    fireRate: 80,
    magSize: 30,
    reloadMs: 2200,
    spread: 0.05,
    moveSpeed: 0.92,
    headshotMult: 2.5,
    limbMult: { head: 2.5, chest: 1.3, leftArm: 0.8, rightArm: 0.8, leftLeg: 0.6, rightLeg: 0.6 },
  },
  ak47: {
    id: 'ak47',
    name: 'AK-47',
    type: 'rifle',
    damage: 32,
    range: 80,
    fireRate: 100,
    magSize: 30,
    reloadMs: 2500,
    spread: 0.04,
    moveSpeed: 0.85,
    headshotMult: 3.0,
    limbMult: { head: 3.0, chest: 1.8, leftArm: 0.9, rightArm: 0.9, leftLeg: 0.7, rightLeg: 0.7 },
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun',
    type: 'shotgun',
    damage: 15,            // per pellet
    pellets: 8,
    range: 20,
    fireRate: 800,
    magSize: 6,
    reloadMs: 3500,
    spread: 0.12,
    moveSpeed: 0.8,
    headshotMult: 2.0,
    limbMult: { head: 2.0, chest: 1.5, leftArm: 1.0, rightArm: 1.0, leftLeg: 0.8, rightLeg: 0.8 },
  },
  grenade: {
    id: 'grenade',
    name: 'Frag Grenade',
    type: 'thrown',
    damage: 80,
    range: 30,
    fireRate: 1000,
    magSize: 1,
    reloadMs: 0,
    spread: 0,
    moveSpeed: 0.9,
    blastRadius: 6,
    fuseTime: 2500,
  },
};

// ── Weapon Utilities ─────────────────────────────────────────────────────────
export function getWeapon(id) {
  return WEAPONS[id] ?? null;
}

export function isMelee(id) {
  const w = WEAPONS[id];
  return w && w.type === 'melee';
}

export function isFirearm(id) {
  const w = WEAPONS[id];
  return w && (w.type === 'pistol' || w.type === 'smg' || w.type === 'rifle' || w.type === 'shotgun');
}

export function isThrown(id) {
  const w = WEAPONS[id];
  return w && w.type === 'thrown';
}

// ── Inventory Helpers ────────────────────────────────────────────────────────

/** Add a weapon to the player's inventory. Returns true if added. */
export function addWeapon(player, weaponId) {
  const inv = player.inventory;
  // Find empty slot
  for (let i = 0; i < inv.slots; i++) {
    if (inv.items[i] === null) {
      const w = WEAPONS[weaponId];
      inv.items[i] = { w: weaponId, mag: w?.magSize ?? 0 };
      // Set up reserve ammo
      if (!inv.reserve) inv.reserve = {};
      inv.reserve[weaponId] = (inv.reserve[weaponId] ?? 0) + w?.magSize * 3;
      return true;
    }
  }
  // Replace current slot
  const w = WEAPONS[weaponId];
  inv.items[inv.selected] = { w: weaponId, mag: w?.magSize ?? 0 };
  return true;
}

/** Switch to a weapon slot. */
export function selectSlot(player, slot) {
  if (slot < 0 || slot >= player.inventory.slots) return;
  if (player.inventory.items[slot] === null) return;
  player.inventory.selected = slot;
}

/** Start reloading. Returns false if can't reload. */
export function startReload(player, now) {
  const inv = player.inventory;
  const item = inv.items[inv.selected];
  if (!item) return false;
  const w = WEAPONS[item.w];
  if (!w || w.magSize === 0) return false;
  if (item.mag >= w.magSize) return false;
  if (!inv.reserve || !inv.reserve[item.w] || inv.reserve[item.w] <= 0) return false;
  inv.reloadUntil = now + w.reloadMs;
  return true;
}

/** Finish reload if timer expired. */
export function finishReload(player, now) {
  const inv = player.inventory;
  if (inv.reloadUntil <= 0 || now < inv.reloadUntil) return;
  const item = inv.items[inv.selected];
  if (!item) { inv.reloadUntil = 0; return; }
  const w = WEAPONS[item.w];
  if (!w) { inv.reloadUntil = 0; return; }
  const needed = w.magSize - item.mag;
  const available = inv.reserve[item.w] ?? 0;
  const loaded = Math.min(needed, available);
  item.mag += loaded;
  inv.reserve[item.w] -= loaded;
  inv.reloadUntil = 0;
}

// ── Firing ───────────────────────────────────────────────────────────────────

/** 
 * Attempt to fire the current weapon. Returns a fire result object or null.
 * { hit, target, limb, damage, kind }
 */
export function tryFire(player, now, entityManager, world) {
  const inv = player.inventory;
  const item = inv.items[inv.selected];
  if (!item) return null;
  if (inv.reloadUntil > 0 && now < inv.reloadUntil) return null;

  const w = WEAPONS[item.w];
  if (!w) return null;

  // Rate limit
  if (!player._lastFire) player._lastFire = 0;
  if (now - player._lastFire < w.fireRate) return null;
  player._lastFire = now;

  if (w.type === 'melee') {
    return fireMelee(player, w, entityManager, world);
  }
  if (isFirearm(item.w)) {
    if (item.mag <= 0) return null;
    item.mag--;
    return fireGun(player, w, entityManager, world);
  }
  if (w.type === 'thrown') {
    if (item.mag <= 0) return null;
    item.mag--;
    return { kind: 'thrown', weapon: w.id };
  }
  return null;
}

function fireMelee(player, w, entityManager, world) {
  const t = player.transform;
  const dx = -Math.sin(t.yaw);
  const dz = -Math.cos(t.yaw);

  let closest = null, closestDist = w.range;
  for (const other of entityManager.players.values()) {
    if (other.id === player.id || !other.health.alive) continue;
    const ox = other.transform.x - t.x;
    const oz = other.transform.z - t.z;
    const dist = Math.sqrt(ox * ox + oz * oz);
    if (dist > w.range) continue;
    // Check angle
    const dot = (ox * dx + oz * dz) / dist;
    if (dot < 0.5) continue; // within ~60° cone
    if (dist < closestDist) { closestDist = dist; closest = other; }
  }

  if (closest) {
    const limb = randomLimb();
    const mult = w.limbMult[limb] ?? 1;
    const damage = w.damage * mult;
    return { kind: 'melee', target: closest, limb, damage, weapon: w.id };
  }
  return { kind: 'melee', target: null, limb: null, damage: 0, weapon: w.id };
}

function fireGun(player, w, entityManager, world) {
  const t = player.transform;
  const pellets = w.pellets ?? 1;
  const results = [];

  for (let p = 0; p < pellets; p++) {
    const spread = (Math.random() - 0.5) * w.spread * 2;
    const dx = -Math.sin(t.yaw + spread);
    const dz = -Math.cos(t.yaw + spread);

    // Raycast against players
    let closest = null, closestDist = w.range;
    for (const other of entityManager.players.values()) {
      if (other.id === player.id || !other.health.alive) continue;
      // Simple distance + direction check
      const ox = other.transform.x - t.x;
      const oz = other.transform.z - t.z;
      const dist = Math.sqrt(ox * ox + oz * oz);
      if (dist > w.range) continue;
      const dot = (ox * dx + oz * dz) / Math.max(0.01, dist);
      if (dot < 0.9) continue; // narrow cone for guns
      if (dist < closestDist) { closestDist = dist; closest = other; }
    }

    if (closest) {
      const limb = randomLimb();
      const mult = w.limbMult[limb] ?? 1;
      results.push({ target: closest, limb, damage: w.damage * mult, dist: closestDist });
    }
  }

  return { kind: 'gun', results, weapon: w.id };
}

function randomLimb() {
  const limbs = ['head', 'chest', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'];
  const weights = [0.1, 0.3, 0.15, 0.15, 0.15, 0.15];
  let r = Math.random();
  for (let i = 0; i < limbs.length; i++) {
    r -= weights[i];
    if (r <= 0) return limbs[i];
  }
  return 'chest';
}

// ── Weapon System for Engine ─────────────────────────────────────────────────
export class WeaponSystem {
  constructor() { this.engine = null; }
  init(engine) { this.engine = engine; }

  update(dt, engine) {
    const now = engine.clock.now;
    for (const player of engine.entityManager.players.values()) {
      finishReload(player, now);
    }
  }
}
