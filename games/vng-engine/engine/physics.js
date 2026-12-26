/**
 * VNG v0.1 — Physics & Collision System
 * 
 * AABB collision detection, movement with wall sliding,
 * and line-of-sight raycasting. Modeled after Homicide's movement model.
 */

// ── AABB Collision ───────────────────────────────────────────────────────────

/** Check if a circle at (x, z) with radius overlaps an AABB box. */
function circleBox(x, z, radius, box) {
  const cx = Math.max(box.minX, Math.min(x, box.maxX));
  const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - cx;
  const dz = z - cz;
  return dx * dx + dz * dz < radius * radius;
}

/** Check if a circle- movement from (x,z) to (nx,nz) hits any box. Returns true if blocked. */
export function isBlocked(boxes, x, z, nx, nz, radius) {
  for (const box of boxes) {
    // Check target position
    if (circleBox(nx, nz, radius, box)) return true;
  }
  return false;
}

/** Move entity with wall sliding. Returns { x, z, movedX, movedZ }. */
export function moveWithSlide(boxes, x, z, nx, nz, radius) {
  let movedX = false, movedZ = false;
  let finalX = x, finalZ = z;

  // Try X movement
  if (nx !== x) {
    let blocked = false;
    for (const box of boxes) {
      if (circleBox(nx, z, radius, box)) { blocked = true; break; }
    }
    if (!blocked) { finalX = nx; movedX = true; }
  }

  // Try Z movement
  if (nz !== z) {
    let blocked = false;
    for (const box of boxes) {
      if (circleBox(finalX, nz, radius, box)) { blocked = true; break; }
    }
    if (!blocked) { finalZ = nz; movedZ = true; }
  }

  return { x: finalX, z: finalZ, movedX, movedZ };
}

// ── Raycasting ───────────────────────────────────────────────────────────────

/** 
 * Cast a ray from (ox, oz) in direction (dx, dz) normalized.
 * Returns { hit, t, box, point } where t is distance along the ray.
 */
export function raycastAABB(boxes, ox, oz, dx, dz, maxDist = 100) {
  let closest = { hit: false, t: maxDist };

  for (const box of boxes) {
    const t = rayBoxIntersect(ox, oz, dx, dz, box);
    if (t !== null && t < closest.t && t >= 0) {
      closest = {
        hit: true,
        t,
        box,
        point: { x: ox + dx * t, z: oz + dz * t },
      };
    }
  }
  return closest;
}

/** Ray-AABB intersection (2D). Returns distance or null. */
function rayBoxIntersect(ox, oz, dx, dz, box) {
  let tmin = -Infinity, tmax = Infinity;

  if (dx !== 0) {
    const t1 = (box.minX - ox) / dx;
    const t2 = (box.maxX - ox) / dx;
    tmin = Math.max(tmin, Math.min(t1, t2));
    tmax = Math.min(tmax, Math.max(t1, t2));
  } else {
    if (ox < box.minX || ox > box.maxX) return null;
  }

  if (dz !== 0) {
    const t1 = (box.minZ - oz) / dz;
    const t2 = (box.maxZ - oz) / dz;
    tmin = Math.max(tmin, Math.min(t1, t2));
    tmax = Math.min(tmax, Math.max(t1, t2));
  } else {
    if (oz < box.minZ || oz > box.maxZ) return null;
  }

  if (tmin > tmax || tmax < 0) return null;
  return tmin >= 0 ? tmin : tmax;
}

/** Check if there's a clear line of sight between two points. */
export function hasLineOfSight(boxes, x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const dist = Math.sqrt(dx * dx + dz * dz);
  if (dist < 0.01) return true;

  const nx = dx / dist;
  const nz = dz / dist;
  const result = raycastAABB(boxes, x1, z1, nx, nz, dist);
  return !result.hit || result.t >= dist - 0.1;
}

// ── Distance Helpers ─────────────────────────────────────────────────────────
export function dist2D(x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  return Math.sqrt(dx * dx + dz * dz);
}

export function dist2DSq(x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  return dx * dx + dz * dz;
}

/** Angle from (x1,z1) to (x2,z2) in the Homicide yaw convention. */
export function angleTo(x1, z1, x2, z2) {
  return Math.atan2(-(x2 - x1), -(z2 - z1));
}

// ── Physics System (for Engine integration) ──────────────────────────────────
export class PhysicsSystem {
  constructor() {
    this.engine = null;
    this.gravity = -9.81;
  }

  init(engine) {
    this.engine = engine;
  }

  update(dt, engine) {
    const em = engine.entityManager;
    if (!em) return;
    const world = engine.world;
    if (!world) return;

    const boxes = world.getCollisionBoxes(
      [...em.crates.values()],
      engine.doors ?? []
    );

    for (const player of em.players.values()) {
      if (!player.health.alive) continue;
      const t = player.transform;
      const p = player.physics;

      // Apply velocity with wall sliding
      const nx = t.x + p.vx * dt;
      const nz = t.z + p.vz * dt;
      const result = moveWithSlide(boxes, t.x, t.z, nx, nz, p.radius);
      t.x = result.x;
      t.z = result.z;
      t.moving = result.movedX || result.movedZ;

      // Clamp to world bounds
      t.x = Math.max(p.radius, Math.min(world.worldW - p.radius, t.x));
      t.z = Math.max(p.radius, Math.min(world.worldD - p.radius, t.z));

      // Vertical (simple ground clamp)
      if (t.y < 0) { t.y = 0; p.vy = 0; p.grounded = true; }
    }
  }
}
