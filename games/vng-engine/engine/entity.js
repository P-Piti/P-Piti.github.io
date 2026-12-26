/**
 * VNG v0.1 — Entity Management System
 * 
 * Lightweight ECS-lite approach: entities are plain objects with components
 * stored in typed maps. Inspired by Homicide's player/body/item entity model.
 */

// ── Entity ID Generator ──────────────────────────────────────────────────────
let _nextId = 1;
export function genId(prefix = 'e') {
  return `${prefix}-${(_nextId++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// ── Component Types ──────────────────────────────────────────────────────────
export const ComponentType = Object.freeze({
  TRANSFORM:    'transform',
  HEALTH:       'health',
  INVENTORY:    'inventory',
  IDENTITY:     'identity',
  NETWORK:      'network',
  PHYSICS:      'physics',
  AI:           'ai',
  RENDERABLE:   'renderable',
});

// ── Default Components ───────────────────────────────────────────────────────
export function createTransform(x = 0, y = 0, z = 0) {
  return {
    x, y, z,
    yaw: 0,          // horizontal rotation (radians)
    pitch: 0,        // vertical rotation (radians)
    crouch: false,
    moving: false,
  };
}

export function createHealth(maxHp = 100) {
  return {
    hp: maxHp,
    maxHp,
    armor: 0,
    maxArmor: 100,
    alive: true,
    down: false,           // knocked down (can be revived)
    fake: false,           // playing dead
    collapsed: false,
    stumbled: false,
    fainted: false,
    faintTotal: 0,
    blood: 100,            // blood level %
    pain: 0,               // pain level 0-100
    medkits: 0,
    supplies: { bandage: 0, painkillers: 0, medkit: 0 },
    downUntil: 0,
    stumbleUntil: 0,
    treatment: null,
  };
}

export function createInventory() {
  return {
    slots: 4,              // weapon slots
    items: new Array(4).fill(null),  // { w: weaponId, mag: currentMag, reserve: {...} }
    selected: 1,           // active slot index
    reloadUntil: 0,
    radarCharges: 0,
    radarUntil: 0,
  };
}

export function createIdentity(name = 'Player', color = '#ffffff', skin = 0) {
  return {
    name: name.slice(0, 40),
    alias: name.slice(0, 16),
    color,
    skin,
    role: 'none',          // none, traitor, detective, innocent, police
    revealed: false,
    kills: 0,
  };
}

export function createNetwork(key = '') {
  return {
    key,
    conn: null,            // connection reference
    disconnectedAt: 0,
    lastPing: 0,
  };
}

export function createPhysics() {
  return {
    vx: 0, vy: 0, vz: 0,  // velocity
    radius: 0.4,            // collision radius
    height: 1.7,            // standing height
    crouchHeight: 1.0,
    grounded: true,
    car: null,
    seat: null,
  };
}

export function createAI() {
  return {
    enabled: false,
    target: null,
    targetX: 0,
    targetZ: 0,
    rethink: 0,
    state: 'idle',         // idle, patrol, combat, flee
    lastSent: 0,
  };
}

export function createRenderable() {
  return {
    mesh: null,
    visible: true,
    castShadow: true,
  };
}

// ── Limb System (from Homicide) ──────────────────────────────────────────────
export const LIMB_NAMES = ['head', 'chest', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'];

export function createLimbs() {
  const limbs = {};
  for (const name of LIMB_NAMES) {
    limbs[name] = {
      hp: name === 'head' ? 50 : name === 'chest' ? 80 : 60,
      maxHp: name === 'head' ? 50 : name === 'chest' ? 80 : 60,
      missing: false,
      broken: false,
      bleeding: 0,         // bleed rate
    };
  }
  return limbs;
}

export function isCrawling(limbs) {
  return limbs.leftLeg.missing || limbs.rightLeg.missing ||
         (limbs.leftLeg.broken && limbs.rightLeg.broken);
}

export function isLimping(limbs) {
  return (limbs.leftLeg.broken && !limbs.rightLeg.broken) ||
         (!limbs.leftLeg.broken && limbs.rightLeg.broken) ||
         limbs.leftLeg.hp < limbs.leftLeg.maxHp * 0.3 ||
         limbs.rightLeg.hp < limbs.rightLeg.maxHp * 0.3;
}

export function getSpeedMultiplier(limbs, blood, pain) {
  let speed = 1.0;
  if (isCrawling(limbs)) return 0.25;
  if (isLimping(limbs)) speed *= 0.6;
  speed *= Math.max(0.4, blood / 100);
  speed *= Math.max(0.5, 1 - pain / 200);
  return Math.max(0.15, speed);
}

// ── Entity Factory ───────────────────────────────────────────────────────────
export function createPlayer(name, color, skin) {
  return {
    id: genId('p'),
    type: 'player',
    transform: createTransform(),
    health: createHealth(),
    inventory: createInventory(),
    identity: createIdentity(name, color, skin),
    network: createNetwork(),
    physics: createPhysics(),
    ai: createAI(),
    renderable: createRenderable(),
    limbs: createLimbs(),
    spawnSeq: 0,
    spectate: null,
  };
}

export function createItem(kind, weaponId = null) {
  return {
    id: genId('item'),
    type: 'item',
    kind,            // 'weapon', 'ammo', 'health', 'armor'
    transform: createTransform(),
    w: weaponId,     // weapon id if kind === 'weapon'
    mag: null,
    ammo: null,
    amount: 1,
  };
}

export function createBody(playerData) {
  return {
    id: genId('body'),
    type: 'body',
    transform: { ...playerData.transform },
    limbs: { ...playerData.limbs },
    identity: { ...playerData.identity },
    health: { ...playerData.health },
    searched: false,
    cause: 'unknown',
    diedAt: Date.now(),
    pid: playerData.id,
  };
}

export function createCrate(x, z, hp = 100) {
  return {
    id: genId('crate'),
    type: 'crate',
    transform: createTransform(x, 0, z),
    hp,
    maxHp: hp,
    alive: true,
    box: { minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5 },
  };
}

export function createGorePiece(kind, x, y, z) {
  return {
    id: genId('gore'),
    type: 'gore',
    kind,
    x, y, z,
    dx: (Math.random() - 0.5) * 3,
    dy: Math.random() * 2,
    dz: (Math.random() - 0.5) * 3,
    part: kind,
    f: 0,   // friction decay
  };
}

// ── Entity Manager ───────────────────────────────────────────────────────────
export class EntityManager {
  constructor() {
    this.entities = new Map();     // id → entity
    this.players = new Map();      // id → player entity
    this.bodies = new Map();       // id → body entity
    this.items = new Map();        // id → item entity
    this.crates = new Map();       // id → crate entity
    this.gore = [];                // gore pieces
    this.dummies = [];             // sandbox dummies
  }

  add(entity) {
    this.entities.set(entity.id, entity);
    if (entity.type === 'player') this.players.set(entity.id, entity);
    else if (entity.type === 'body') this.bodies.set(entity.id, entity);
    else if (entity.type === 'item') this.items.set(entity.id, entity);
    else if (entity.type === 'crate') this.crates.set(entity.id, entity);
    return entity;
  }

  remove(id) {
    const entity = this.entities.get(id);
    if (!entity) return;
    this.entities.delete(id);
    if (entity.type === 'player') this.players.delete(id);
    else if (entity.type === 'body') this.bodies.delete(id);
    else if (entity.type === 'item') this.items.delete(id);
    else if (entity.type === 'crate') this.crates.delete(id);
  }

  get(id) { return this.entities.get(id); }

  getAlivePlayers() {
    return [...this.players.values()].filter(p => p.health.alive);
  }

  getConnectedPlayers() {
    return [...this.players.values()].filter(p => p.network.conn);
  }

  /** Build a player snapshot for network sync. */
  playerSnapshot(player, viewer) {
    const inv = player.inventory.items[player.inventory.selected];
    return {
      id: player.id,
      name: player.identity.name,
      alias: player.identity.alias,
      color: player.identity.color,
      skin: player.identity.skin,
      x: Math.round(player.transform.x * 100) / 100,
      y: Math.round(player.transform.y * 100) / 100,
      z: Math.round(player.transform.z * 100) / 100,
      yaw: Math.round(player.transform.yaw * 1000) / 1000,
      pitch: Math.round(player.transform.pitch * 100) / 100,
      crouch: player.transform.crouch,
      moving: player.transform.moving,
      alive: player.health.alive,
      down: player.health.down,
      hp: Math.max(0, Math.round(player.health.hp)),
      wpn: inv ? inv.w : null,
      role: player.identity.role,
      kills: player.identity.kills,
      conn: !!player.network.conn,
    };
  }

  /** Build full self-view snapshot (private data included). */
  selfSnapshot(player, now) {
    const inv = player.inventory.items[player.inventory.selected];
    return {
      id: player.id,
      hp: Math.max(0, Math.round(player.health.hp)),
      armor: Math.round(player.health.armor),
      medkits: player.health.medkits,
      sel: player.inventory.selected,
      inv: player.inventory.items.map(item => item ? { w: item.w, mag: item.mag } : null),
      reserve: { ...player.inventory.reserve },
      reloadLeft: player.inventory.reloadUntil > 0 ? Math.max(0, player.inventory.reloadUntil - now) : 0,
      limbs: this._limbSnapshot(player.limbs),
      blood: Math.round(player.health.blood),
      pain: Math.round(player.health.pain),
      speed: getSpeedMultiplier(player.limbs, player.health.blood, player.health.pain),
      crawling: isCrawling(player.limbs),
      limping: isLimping(player.limbs),
      car: player.physics.car,
      seat: player.physics.seat,
    };
  }

  _limbSnapshot(limbs) {
    const result = {};
    for (const name of LIMB_NAMES) {
      result[name] = {
        hp: Math.round(limbs[name].hp),
        missing: limbs[name].missing,
        broken: limbs[name].broken,
        bleeding: limbs[name].bleeding,
      };
    }
    return result;
  }

  clear() {
    this.entities.clear();
    this.players.clear();
    this.bodies.clear();
    this.items.clear();
    this.crates.clear();
    this.gore.length = 0;
    this.dummies.length = 0;
  }
}
