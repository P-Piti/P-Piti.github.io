/**
 * VNG v0.1 — UI System (React HUD Overlay)
 * 
 * Heads-up display rendered with React: health bars, weapon info,
 * minimap, kill feed, phase timer, player list.
 * Uses the same Tailwind v4 dark aesthetic as Homicide.
 */

// ── UI State ─────────────────────────────────────────────────────────────────
export class UIState {
  constructor() {
    this.phase = 'waiting';
    this.phaseLeft = 0;
    this.roundLeft = 0;
    this.hp = 100;
    this.armor = 0;
    this.blood = 100;
    this.pain = 0;
    this.weapon = null;
    this.mag = 0;
    this.reserve = 0;
    this.selected = 0;
    this.inventory = [];
    this.alive = true;
    this.players = [];
    this.kills = [];
    this.showPlayerList = false;
  }

  update(snapshot) {
    if (!snapshot) return;
    this.phase = snapshot.phase ?? this.phase;
    this.phaseLeft = snapshot.phaseLeft ?? 0;
    this.roundLeft = snapshot.roundLeft ?? 0;

    if (snapshot.you) {
      this.hp = snapshot.you.hp ?? this.hp;
      this.armor = snapshot.you.armor ?? this.armor;
      this.blood = snapshot.you.blood ?? this.blood;
      this.pain = snapshot.you.pain ?? this.pain;
      this.alive = snapshot.you.alive ?? this.alive;
      this.selected = snapshot.you.sel ?? this.selected;
      const item = snapshot.you.inv?.[this.selected];
      this.weapon = item?.w ?? null;
      this.mag = item?.mag ?? 0;
    }

    if (snapshot.players) {
      this.players = snapshot.players;
    }
  }
}

// ── HUD Renderer (Canvas-based fallback, no React dependency) ────────────────
export class HUDRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = new UIState();
    this.visible = true;
  }

  resize() {
    this.canvas.width = this.canvas.clientWidth;
    this.canvas.height = this.canvas.clientHeight;
  }

  render() {
    if (!this.visible) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    this._drawTopBar(ctx, w);
    this._drawBottomHUD(ctx, w, h);
    this._drawPlayerList(ctx, w, h);
    this._drawCrosshair(ctx, w, h);
  }

  _drawTopBar(ctx, w) {
    const s = this.state;
    // Phase indicator
    const phaseColors = {
      waiting: '#666',
      prep: '#f59e0b',
      active: '#ef4444',
      ended: '#22c55e',
    };
    const color = phaseColors[s.phase] ?? '#666';

    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(w / 2 - 120, 8, 240, 36);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(w / 2 - 120, 8, 240, 36);

    ctx.fillStyle = color;
    ctx.font = 'bold 14px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.phase.toUpperCase(), w / 2, 30);

    // Timer
    if (s.roundLeft > 0) {
      const mins = Math.floor(s.roundLeft / 60000);
      const secs = Math.floor((s.roundLeft % 60000) / 1000);
      ctx.fillStyle = '#fff';
      ctx.font = '12px ui-monospace, monospace';
      ctx.fillText(`${mins}:${secs.toString().padStart(2, '0')}`, w / 2, 52);
    }
  }

  _drawBottomHUD(ctx, w, h) {
    const s = this.state;
    if (!s.alive) {
      ctx.fillStyle = 'rgba(100,0,0,0.6)';
      ctx.fillRect(0, h - 80, w, 80);
      ctx.fillStyle = '#ff4444';
      ctx.font = 'bold 24px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU DIED', w / 2, h - 45);
      return;
    }

    // Health bar
    const barW = 200, barH = 12;
    const barX = 20, barY = h - 50;

    // HP
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(barX, barY, barW, barH);
    const hpPct = Math.max(0, s.hp) / 100;
    const hpColor = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillStyle = hpColor;
    ctx.fillRect(barX, barY, barW * hpPct, barH);
    ctx.strokeStyle = '#ffffff30';
    ctx.strokeRect(barX, barY, barW, barH);
    ctx.fillStyle = '#fff';
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`HP ${Math.round(s.hp)}`, barX + 4, barY + 10);

    // Blood
    const bloodY = barY - 18;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(barX, bloodY, barW, 8);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(barX, bloodY, barW * (s.blood / 100), 8);
    ctx.fillStyle = '#ffaaaa';
    ctx.font = '8px ui-monospace, monospace';
    ctx.fillText(`BLD ${Math.round(s.blood)}%`, barX + 4, bloodY + 7);

    // Weapon info (right side)
    const weapX = w - 220, weapY = h - 50;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(weapX, weapY, 200, 36);
    ctx.strokeStyle = '#ffffff20';
    ctx.strokeRect(weapX, weapY, 200, 36);

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 13px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(s.weapon?.toUpperCase() ?? 'FISTS', weapX + 8, weapY + 15);

    ctx.fillStyle = '#fff';
    ctx.font = '12px ui-monospace, monospace';
    ctx.fillText(`${s.mag} / ${s.reserve}`, weapX + 8, weapY + 30);
  }

  _drawPlayerList(ctx, w, h) {
    if (!this.state.showPlayerList) return;
    const players = this.state.players;
    if (!players || players.length === 0) return;

    const listX = w - 250, listY = 60;
    const rowH = 20;
    const listH = Math.min(players.length * rowH + 16, 300);

    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(listX, listY, 230, listH);
    ctx.strokeStyle = '#ffffff15';
    ctx.strokeRect(listX, listY, 230, listH);

    ctx.fillStyle = '#aaa';
    ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PLAYERS', listX + 8, listY + 14);

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      const y = listY + 24 + i * rowH;
      if (y > listY + listH - 8) break;

      ctx.fillStyle = p.color ?? '#fff';
      ctx.fillRect(listX + 8, y - 4, 8, 8);
      ctx.fillStyle = p.alive ? '#ccc' : '#666';
      ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(p.name ?? 'Unknown', listX + 22, y + 3);

      if (p.hp !== undefined) {
        ctx.fillStyle = p.alive ? '#888' : '#444';
        ctx.font = '10px ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${Math.round(p.hp)}hp`, listX + 220, y + 3);
        ctx.textAlign = 'left';
      }
    }
  }

  _drawCrosshair(ctx, w, h) {
    const cx = w / 2, cy = h / 2;
    ctx.strokeStyle = '#ffffff80';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy); ctx.lineTo(cx - 3, cy);
    ctx.moveTo(cx + 3, cy); ctx.lineTo(cx + 8, cy);
    ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy - 3);
    ctx.moveTo(cx, cy + 3); ctx.lineTo(cx, cy + 8);
    ctx.stroke();
  }
}
