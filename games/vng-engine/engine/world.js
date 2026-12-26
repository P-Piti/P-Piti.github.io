/**
 * VNG v0.1 — World / Map System
 * 
 * Open-air shooting range — no walls, just boundaries and targets.
 * Simple sandbox environment for testing weapons and mechanics.
 */

// ── Shooting Range Layout ────────────────────────────────────────────────────
export const RANGE_CONFIG = {
  width: 100,        // world units
  depth: 60,         // world units
  spawnX: 5,         // player spawn position
  spawnZ: 30,
  targets: [
    // Static targets at various distances
    { x: 20, z: 30, type: 'static' },
    { x: 35, z: 30, type: 'static' },
    { x: 50, z: 30, type: 'static' },
    { x: 65, z: 30, type: 'static' },
    { x: 80, z: 30, type: 'static' },
    // Moving target lane
    { x: 50, z: 15, type: 'moving', speed: 2, range: 15 },
    { x: 50, z: 45, type: 'moving', speed: 3, range: 15 },
  ],
  coverBoxes: [
    // Some cover objects for testing
    { x: 15, z: 25, w: 2, d: 2 },
    { x: 15, z: 35, w: 2, d: 2 },
  ],
};

// ── World Class ──────────────────────────────────────────────────────────────
export class World {
  constructor() {
    this.key = 'shooting_range';
    this.name = 'Open-Air Shooting Range';
    this.worldW = RANGE_CONFIG.width;
    this.worldD = RANGE_CONFIG.depth;
    
    // No grid cells — open space
    this.cell = 1;
    this.width = this.worldW;
    this.height = this.worldD;
    this.rows = [];
    this.spawns = [{ x: RANGE_CONFIG.spawnX, z: RANGE_CONFIG.spawnZ }];
    this.staticBoxes = [];
    this.crateSlots = [];
    this.doors = [];
    
    this._build();
  }

  _build() {
    // Add cover boxes as collision
    for (const cover of RANGE_CONFIG.coverBoxes) {
      this.staticBoxes.push({
        minX: cover.x - cover.w / 2,
        maxX: cover.x + cover.w / 2,
        minZ: cover.z - cover.d / 2,
        maxZ: cover.z + cover.d / 2,
      });
    }
  }

  /** World → grid coordinates (not used in range, but kept for compatibility) */
  worldToGrid(wx, wz) {
    return { c: Math.floor(wx), r: Math.floor(wz) };
  }

  /** Grid → world center */
  gridToWorld(c, r) {
    return { x: c + 0.5, z: r + 0.5 };
  }

  /** Check if a position is walkable (always true in range, except outside bounds) */
  isWalkable(c, r) {
    return c >= 0 && r >= 0 && c < this.worldW && r < this.worldD;
  }

  /** Get spawn point */
  getRandomSpawn() {
    return { ...this.spawns[0] };
  }

  /** Collect collision boxes (only cover objects) */
  getCollisionBoxes(dynamicCrates = [], dynamicDoors = []) {
    return [...this.staticBoxes];
  }

  /** Build a view of the world for network snapshot */
  snapshot(doors, crates, items, bodies, gore) {
    return {
      bodies: [...bodies].map(b => ({
        id: b.id,
        x: Math.round(b.transform.x * 100) / 100,
        z: Math.round(b.transform.z * 100) / 100,
        yaw: Math.round(b.transform.yaw * 1000) / 1000,
        name: b.identity.name,
        searched: b.searched,
        role: b.searched ? b.identity.role : null,
        cause: b.cause,
        age: Date.now() - b.diedAt,
      })),
      items: [...items].map(item => ({
        id: item.id,
        kind: item.kind,
        x: Math.round(item.transform.x * 100) / 100,
        z: Math.round(item.transform.z * 100) / 100,
        w: item.w,
      })),
      crates: [...crates].filter(c => c.alive).map(c => ({
        id: c.id,
        x: c.transform.x,
        z: c.transform.z,
        hp: Math.round(c.hp),
      })),
      doors: [],
      gore: [...gore].map(g => ({
        id: g.id, kind: g.kind,
        x: g.x, y: g.y, z: g.z,
        dx: g.dx, dy: g.dy, dz: g.dz,
      })),
    };
  }
}

// ── Target System ────────────────────────────────────────────────────────────
export class Target {
  constructor(config) {
    this.x = config.x;
    this.z = config.z;
    this.type = config.type;
    this.speed = config.speed || 0;
    this.range = config.range || 0;
    this.startX = config.x;
    this.direction = 1;
    this.hp = 100;
    this.alive = true;
    this.id = `target-${Math.random().toString(36).slice(2, 8)}`;
  }

  update(dt) {
    if (this.type === 'moving' && this.alive) {
      this.x += this.speed * this.direction * dt;
      if (this.x > this.startX + this.range) {
        this.direction = -1;
      } else if (this.x < this.startX - this.range) {
        this.direction = 1;
      }
    }
  }

  hit(damage) {
    if (!this.alive) return false;
    this.hp -= damage;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      return true;
    }
    return false;
  }

  reset() {
    this.hp = 100;
    this.alive = true;
    this.x = this.startX;
  }
}

export class TargetManager {
  constructor() {
    this.targets = [];
    this._buildTargets();
  }

  _buildTargets() {
    for (const config of RANGE_CONFIG.targets) {
      this.targets.push(new Target(config));
    }
  }

  update(dt) {
    for (const target of this.targets) {
      target.update(dt);
    }
  }

  checkHit(x, z, radius = 0.5) {
    for (const target of this.targets) {
      if (!target.alive) continue;
      const dx = target.x - x;
      const dz = target.z - z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < radius) {
        return target;
      }
    }
    return null;
  }

  resetAll() {
    for (const target of this.targets) {
      target.reset();
    }
  }

  getSnapshot() {
    return this.targets.map(t => ({
      id: t.id,
      x: Math.round(t.x * 100) / 100,
      z: Math.round(t.z * 100) / 100,
      type: t.type,
      hp: t.hp,
      alive: t.alive,
    }));
  }
}
