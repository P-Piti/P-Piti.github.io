/**
 * VNG v0.1 — World / Map System
 * 
 * Grid-based map with walls, spawns, crates, and doors.
 * Supports loading from string maps and coordinate conversion.
 */

// ── Map Cell Types ───────────────────────────────────────────────────────────
export const CELL = Object.freeze({
  FLOOR:  '.',
  WALL:   '#',
  TABLE:  'T',
  CRATE:  'C',
  SPAWN:  'S',
});

// ── Default Maps ─────────────────────────────────────────────────────────────
export const MAPS = {
  warehouse: {
    name: 'Warehouse',
    cell: 2,             // world units per cell
    rows: [
      '####################',
      '#S.....#....#......#',
      '#......#....#..S...#',
      '#..TT..#CC..#......#',
      '#......D....D......#',
      '#..CC..#....#..TT..#',
      '#......#....#......#',
      '#S.....D....D...S..#',
      '####################',
    ],
  },
  office: {
    name: 'Office Block',
    cell: 2,
    rows: [
      '######################',
      '#S...#....#....#....S#',
      '#....#CC..D..CC#.....#',
      '#....#....#....#.....#',
      '##D###....#....###D###',
      '#....#....#....#.....#',
      '#....#..TT#TT..#.....#',
      '#S...#....#....#...S.#',
      '#....D....D....D.....#',
      '#....#....#....#.....#',
      '######################',
    ],
  },
  depot: {
    name: 'Train Depot',
    cell: 2.5,
    rows: [
      '########################',
      '#S.........##........S.#',
      '#...CC.....##.....CC...#',
      '#..........##..........#',
      '#....TT..........TT....#',
      '#..........##..........#',
      '####D################D##',
      '#..........##..........#',
      '#....TT..........TT....#',
      '#..........##..........#',
      '#...CC.....##.....CC...#',
      '#S.........##........S.#',
      '########################',
    ],
  },
};

// ── World Class ──────────────────────────────────────────────────────────────
export class World {
  constructor(mapKey = 'warehouse') {
    const mapDef = MAPS[mapKey] ?? MAPS.warehouse;
    this.key = mapKey;
    this.name = mapDef.name;
    this.cell = mapDef.cell;
    this.rows = mapDef.rows.map(r => r.split(''));
    this.height = this.rows.length;
    this.width = this.rows[0]?.length ?? 0;
    this.worldW = this.width * this.cell;
    this.worldD = this.height * this.cell;

    // Parse map features
    this.spawns = [];
    this.staticBoxes = [];
    this.crateSlots = [];
    this.doors = [];
    this._parse();
  }

  _parse() {
    for (let r = 0; r < this.height; r++) {
      for (let c = 0; c < this.width; c++) {
        const ch = this.rows[r][c];
        const cx = (c + 0.5) * this.cell;
        const cz = (r + 0.5) * this.cell;

        switch (ch) {
          case CELL.SPAWN:
            this.spawns.push({ x: cx, z: cz, c, r });
            break;
          case CELL.WALL:
            this.staticBoxes.push({
              minX: c * this.cell, maxX: (c + 1) * this.cell,
              minZ: r * this.cell, maxZ: (r + 1) * this.cell,
            });
            break;
          case CELL.TABLE:
            this.staticBoxes.push({
              minX: c * this.cell + 0.3, maxX: (c + 1) * this.cell - 0.3,
              minZ: r * this.cell + 0.3, maxZ: (r + 1) * this.cell - 0.3,
            });
            break;
          case CELL.CRATE:
            this.crateSlots.push({ c, r, x: cx, z: cz });
            break;
          case 'D':
            this.doors.push({
              c, r, x: cx, z: cz,
              open: false,
              slab: {
                minX: c * this.cell, maxX: (c + 1) * this.cell,
                minZ: r * this.cell, maxZ: (r + 1) * this.cell,
              },
            });
            break;
        }
      }
    }
  }

  /** World → grid coordinates */
  worldToGrid(wx, wz) {
    return {
      c: Math.floor(wx / this.cell),
      r: Math.floor(wz / this.cell),
    };
  }

  /** Grid → world center */
  gridToWorld(c, r) {
    return {
      x: (c + 0.5) * this.cell,
      z: (r + 0.5) * this.cell,
    };
  }

  /** Check if a grid cell is walkable */
  isWalkable(c, r) {
    if (c < 0 || r < 0 || c >= this.width || r >= this.height) return false;
    const ch = this.rows[r][c];
    return ch !== CELL.WALL && ch !== CELL.TABLE;
  }

  /** Get a random walkable spawn point */
  getRandomSpawn() {
    if (this.spawns.length > 0) {
      return this.spawns[Math.floor(Math.random() * this.spawns.length)];
    }
    // Fallback: find random walkable cell
    for (let i = 0; i < 40; i++) {
      const c = Math.floor(Math.random() * this.width);
      const r = Math.floor(Math.random() * this.height);
      if (this.isWalkable(c, r)) return { c, r, ...this.gridToWorld(c, r) };
    }
    return { c: 1, r: 1, ...this.gridToWorld(1, 1) };
  }

  /** Collect all collision boxes (walls + closed doors + alive crates) */
  getCollisionBoxes(dynamicCrates = [], dynamicDoors = []) {
    const boxes = [...this.staticBoxes];
    for (const door of dynamicDoors) {
      if (!door.open) boxes.push(door.slab);
    }
    for (const crate of dynamicCrates) {
      if (crate.alive) boxes.push(crate.box);
    }
    return boxes;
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
      doors: doors.map(d => d.open),
      gore: [...gore].map(g => ({
        id: g.id, kind: g.kind,
        x: g.x, y: g.y, z: g.z,
        dx: g.dx, dy: g.dy, dz: g.dz,
      })),
    };
  }
}
