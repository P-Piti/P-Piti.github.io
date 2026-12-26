/**
 * VNG v0.1 — Network / Room System
 * 
 * Room management with snapshot-based networking, SSE-style streaming,
 * and player connection lifecycle. Modeled directly on Homicide's
 * room/broadcast/stream architecture.
 */

// ── Room Class ───────────────────────────────────────────────────────────────
export class Room {
  constructor(id, name, config = {}) {
    this.id = id;
    this.name = name.slice(0, 32);
    this.lan = config.lan ?? false;
    this.playerList = config.playerList ?? true;
    this.realism = config.realism ?? false;
    this.nameTags = config.nameTags ?? true;
    this.capacity = config.capacity ?? 16;
    this.mapKey = config.map ?? 'warehouse';

    // Players: key → player data
    this.players = new Map();
    this.lastActivity = Date.now();

    // Engine references
    this.engine = null;
    this.onRoundEnd = null;
  }

  /** Can this room accept a new player with the given key? */
  canAccept(key) {
    if (key.length < 8) return false;
    if (this.players.has(key)) return false;
    const connected = this.connectedCount();
    return connected < this.capacity;
  }

  /** Attach a player connection. */
  attach(key, name, conn) {
    if (!this.canAccept(key)) return false;

    const player = {
      id: `p-${key.slice(0, 8)}`,
      key,
      name: name.slice(0, 40),
      conn,
      x: 0, y: 0, z: 0,
      yaw: 0, pitch: 0,
      crouch: false, moving: false,
      alive: true, down: false, fake: false,
      collapsed: false, stumbled: false, fainted: false,
      hp: 100, armor: 0,
      role: 'none',
      kills: 0,
      inv: [{ w: 'fists', mag: 0 }, { w: 'glock', mag: 17 }, null, null],
      sel: 1,
      reserve: { glock: 51 },
      reloadUntil: 0,
      inRound: false,
      team: null,
      color: this._randomColor(),
      skin: Math.floor(Math.random() * 4),
      alias: name.slice(0, 16),
      medkits: 1,
      radarCharges: 0,
      radarUntil: 0,
      bleedLevel: 0,
      hand: 'right',
      canSprint: true,
      speed: 5,
      limbs: {},
      blood: 100,
      pain: 0,
      supplies: { bandage: 2, painkillers: 1, medkit: 1 },
      car: null,
      seat: null,
      driving: false,
      treatment: null,
      spectate: null,
      spawn: { x: 0, y: 0, z: 0, yaw: 0, seq: 0 },
      stumbleLeft: 0,
      faintTotal: 0,
      missing: [],
      broken: [],
      bleeding: [],
      downLeft: 0,
    };

    this.players.set(key, player);
    this.lastActivity = Date.now();
    return true;
  }

  /** Detach a player. */
  detach(key, conn) {
    const player = this.players.get(key);
    if (player) {
      player.conn = null;
      player.disconnectedAt = Date.now();
    }
    this.lastActivity = Date.now();
  }

  /** Handle an incoming message from a player. */
  handle(key, msg) {
    const player = this.players.get(key);
    if (!player) return false;
    this.lastActivity = Date.now();

    switch (msg.type) {
      case 'pos':
        player.x = msg.x ?? player.x;
        player.y = msg.y ?? player.y;
        player.z = msg.z ?? player.z;
        player.yaw = msg.yaw ?? player.yaw;
        player.pitch = msg.pitch ?? player.pitch;
        player.crouch = msg.crouch ?? false;
        player.moving = msg.moving ?? false;
        return true;

      case 'fire':
        // Handled by game tick
        return true;

      case 'melee':
        return true;

      case 'reload':
        return true;

      case 'switch':
        if (typeof msg.slot === 'number' && msg.slot >= 0 && msg.slot < 4) {
          player.sel = msg.slot;
        }
        return true;

      default:
        return false;
    }
  }

  connectedCount() {
    let count = 0;
    for (const p of this.players.values()) {
      if (p.conn) count++;
    }
    return count;
  }

  summary() {
    return {
      id: this.id,
      name: this.name,
      lan: this.lan,
      playerList: this.playerList,
      realism: this.realism,
      nameTags: this.nameTags,
      phase: this.engine?.phases?.phase ?? 'waiting',
      submode: null,
      players: this.connectedCount(),
      capacity: this.capacity,
      mode: 'free',
      map: this.mapKey,
    };
  }

  _randomColor() {
    const colors = ['#ff4444', '#44ff44', '#4444ff', '#ffff44', '#ff44ff', '#44ffff', '#ff8844', '#88ff44'];
    return colors[Math.floor(Math.random() * colors.length)];
  }
}

// ── Room Registry ────────────────────────────────────────────────────────────
const roomRegistry = new Map();

export function createRoom(name, config) {
  if (roomRegistry.size >= 64) return null;
  let id;
  do {
    id = Math.random().toString(36).slice(2, 8);
  } while (roomRegistry.has(id) || id.length < 4);

  const room = new Room(id, name, config);
  roomRegistry.set(id, room);
  return room;
}

export function getRoom(id) {
  return roomRegistry.get(id) ?? roomRegistry.get(id?.toLowerCase()) ?? null;
}

export function listRooms() {
  return [...roomRegistry.values()].map(r => r.summary());
}

export function deleteRoom(id) {
  roomRegistry.delete(id);
}

// ── Snapshot Builder ─────────────────────────────────────────────────────────
export function buildRoomSnapshot(room, viewerKey, now) {
  const players = [];
  for (const p of room.players.values()) {
    if (!p.conn && !p.inRound) continue;
    players.push({
      id: p.id,
      name: p.name,
      alias: p.alias,
      color: p.color,
      skin: p.skin,
      x: Math.round(p.x * 100) / 100,
      y: Math.round(p.y * 100) / 100,
      z: Math.round(p.z * 100) / 100,
      yaw: Math.round(p.yaw * 1000) / 1000,
      pitch: Math.round(p.pitch * 100) / 100,
      alive: p.alive,
      down: p.down,
      hp: Math.max(0, Math.round(p.hp)),
      wpn: p.inv[p.sel]?.w ?? null,
      role: p.role,
      kills: p.kills,
      conn: !!p.conn,
    });
  }

  const viewer = room.players.get(viewerKey);
  return {
    type: 'snap',
    t: now,
    phase: room.engine?.phases?.phase ?? 'waiting',
    players,
    you: viewer ? {
      id: viewer.id,
      hp: Math.round(viewer.hp),
      armor: Math.round(viewer.armor),
      sel: viewer.sel,
      inv: viewer.inv.map(i => i ? { w: i.w, mag: i.mag } : null),
      role: viewer.role,
      alive: viewer.alive,
    } : null,
  };
}

// ── Network System for Engine ────────────────────────────────────────────────
export class NetworkSystem {
  constructor() { this.engine = null; }
  init(engine) { this.engine = engine; }

  update(dt, engine) {
    // Broadcast snapshots to all connected rooms
    for (const room of roomRegistry.values()) {
      for (const [key, player] of room.players) {
        if (!player.conn) continue;
        const snap = buildRoomSnapshot(room, key, engine.clock.now);
        try {
          if (player.conn.send) {
            player.conn.send(JSON.stringify(snap));
          }
        } catch (e) {
          player.conn = null;
        }
      }
    }
  }
}
