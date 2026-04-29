import { HP, RAD, COL1, COL2, CORD1, CORD2, DEF_RANGE } from './constants.js';

let _nextId = 0;

export class Module {
  /**
   * @param {'hub'|'extractor'|'defense'|'missile'} type
   * @param {number} x
   * @param {number} y
   * @param {1|2} owner  Player index
   * @param {Module|null} parent
   */
  constructor(type, x, y, owner, parent = null) {
    this.id       = _nextId++;
    this.type     = type;
    this.x        = x;
    this.y        = y;
    this.owner    = owner;
    this.parent   = parent;
    this.children = [];

    this.hp    = HP[type];
    this.maxHp = HP[type];
    this.radius = RAD[type];
    this.alive  = true;

    // Bounce-on-landing state
    this.bounceVy    = -3;
    this.bouncing    = true;
    this.bounceCount = 0;

    // Set to the resource pool object if landed on one
    this.pool = null;

    this.tick = 0;
    // Deterministic cord curve offset so cords don't flicker
    this._cordOff = ((this.id * 17 + 3) % 21) - 10;
  }

  static resetIdCounter() { _nextId = 0; }

  get colour()     { return this.owner === 1 ? COL1[this.type] : COL2[this.type]; }
  get cordColour() { return this.owner === 1 ? CORD1 : CORD2; }

  // ─── UPDATE ───────────────────────────────────────────────

  /** @param {import('./Game.js').Terrain} terrain */
  update(terrain) {
    this.tick++;
    if (!this.bouncing) return;

    this.y       += this.bounceVy;
    this.bounceVy += 0.45;
    const floor = terrain.getY(this.x) - this.radius;

    if (this.y >= floor) {
      this.y        = floor;
      this.bounceVy *= -0.38;
      this.bounceCount++;
      if (Math.abs(this.bounceVy) < 0.6 || this.bounceCount > 5) {
        this.bouncing  = false;
        this.bounceVy  = 0;
      }
    }
  }

  // ─── DAMAGE / DESTROY ─────────────────────────────────────

  /** @param {number} amount */
  takeDamage(amount) {
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp    = 0;
      this.alive = false;
    }
  }

  destroy() {
    this.alive = false;
  }

  /**
   * Recursively destroy this module and all its children.
   * Children are destroyed first (depth-first), then this node.
   * @param {(mod: Module) => void} onDestroy  Called for every destroyed module.
   */
  cascadeDestroy(onDestroy) {
    if (!this.alive) return;
    this.alive = false;

    for (const child of this.children) {
      if (child.alive) child.cascadeDestroy(onDestroy);
    }

    if (onDestroy) onDestroy(this);
  }

  // ─── DRAW ─────────────────────────────────────────────────

  /** Draw the animated energy cord from this module to its parent. */
  drawCord(ctx) {
    if (!this.parent || !this.parent.alive) return;

    const px = this.parent.x, py = this.parent.y;
    const mx = (px + this.x) / 2 + this._cordOff;
    const my = (py + this.y) / 2 - 20;

    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(mx, my, this.x, this.y);
    ctx.strokeStyle = this.cordColour;
    ctx.lineWidth   = 2.2;
    ctx.shadowColor = this.cordColour;
    ctx.shadowBlur  = 7;
    ctx.setLineDash([8, 7]);
    ctx.lineDashOffset = -(Date.now() * 0.04 % 30);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
  }

  /** Draw the module icon and HP bar. */
  draw(ctx) {
    if (!this.alive) return;

    const { x, y, radius: r, colour: col, tick } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = col;
    ctx.shadowBlur  = 14;

    switch (this.type) {
      case 'hub':       this._drawHub(ctx, r, col, tick);       break;
      case 'extractor': this._drawExtractor(ctx, r, col, tick); break;
      case 'defense':   this._drawDefense(ctx, r, col);         break;
      case 'missile':   this._drawMissile(ctx, r, col, tick);   break;
    }

    // HP bar
    const bw = r * 1.9, bh = 4;
    ctx.shadowBlur = 0;
    ctx.fillStyle  = '#111';
    ctx.fillRect(-bw / 2, r + 5, bw, bh);

    const ratio = this.hp / this.maxHp;
    ctx.fillStyle = ratio > 0.5 ? '#0f0' : ratio > 0.25 ? '#ff0' : '#f00';
    ctx.fillRect(-bw / 2, r + 5, bw * ratio, bh);

    ctx.restore();
  }

  // ─── PRIVATE SHAPE DRAWERS ────────────────────────────────

  _drawHub(ctx, r, col, tick) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + tick * 0.008;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else         ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle   = col;
    ctx.globalAlpha = 0.22;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = col;
    ctx.lineWidth   = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle   = col;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  _drawExtractor(ctx, r, col, tick) {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.68, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.68, 0);
    ctx.closePath();
    ctx.fillStyle   = col;
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = col;
    ctx.lineWidth   = 2;
    ctx.stroke();

    // Pulse ring
    const pr = r + 8 + Math.sin(tick * 0.08) * 5;
    ctx.beginPath();
    ctx.arc(0, 0, pr, 0, Math.PI * 2);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth   = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Antenna
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, -r - 12);
    ctx.strokeStyle = col;
    ctx.lineWidth   = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -r - 15, 3, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  }

  _drawDefense(ctx, r, col) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle   = col;
    ctx.globalAlpha = 0.18;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = col;
    ctx.lineWidth   = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-r * 0.55, 0); ctx.lineTo(r * 0.55, 0);
    ctx.moveTo(0, -r * 0.55); ctx.lineTo(0, r * 0.55);
    ctx.strokeStyle = col;
    ctx.lineWidth   = 1.8;
    ctx.stroke();

    // Faint range ring
    ctx.beginPath();
    ctx.arc(0, 0, DEF_RANGE, 0, Math.PI * 2);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.07;
    ctx.lineWidth   = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  _drawMissile(ctx, r, col, tick) {
    const rot = tick * 0.015;
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.62, r * 0.35);
    ctx.lineTo(0, r * 0.65);
    ctx.lineTo(-r * 0.62, r * 0.35);
    ctx.closePath();
    ctx.fillStyle   = col;
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = col;
    ctx.lineWidth   = 2;
    ctx.stroke();
    ctx.rotate(-rot);

    // Barrel
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, -r - 10);
    ctx.strokeStyle = col;
    ctx.lineWidth   = 3;
    ctx.stroke();
  }
}
