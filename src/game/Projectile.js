import { GRAVITY } from './constants.js';

export class Projectile {
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} vx
   * @param {number} vy
   * @param {1|2} owner  Player index
   */
  constructor(x, y, vx, vy, owner) {
    this.x    = x;   this.y  = y;
    this.vx   = vx;  this.vy = vy;
    this.owner = owner;
    this.alive = true;
    this.intercepted = false;
    this._trail = [];
  }

  /**
   * Advance physics one frame.
   * @param {object} terrain  Terrain instance with getY(x).
   * @param {number} W        Canvas width (for out-of-bounds check).
   * @param {number} H        Canvas height.
   */
  update(terrain, W, H) {
    this._trail.push({ x: this.x, y: this.y });
    if (this._trail.length > 22) this._trail.shift();

    this.x  += this.vx;
    this.y  += this.vy;
    this.vy += GRAVITY;

    if (this.y >= terrain.getY(this.x))       this.alive = false;
    if (this.x < -20 || this.x > W + 20)      this.alive = false;
    if (this.y > H + 20)                       this.alive = false;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const col = this.owner === 1 ? '#00ffff' : '#ff5500';

    for (let i = 0; i < this._trail.length; i++) {
      const alpha = (i / this._trail.length) * 0.55;
      ctx.beginPath();
      ctx.arc(this._trail[i].x, this._trail[i].y, 2, 0, Math.PI * 2);
      ctx.fillStyle = this.owner === 1
        ? `rgba(0,220,255,${alpha})`
        : `rgba(255,80,0,${alpha})`;
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(this.x, this.y, 5, 0, Math.PI * 2);
    ctx.fillStyle   = col;
    ctx.shadowColor = col;
    ctx.shadowBlur  = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  /**
   * Check whether this projectile has hit any module in the list.
   * Returns the first hit Module, or null.
   * @param {import('./Module.js').Module[]} modules
   * @returns {import('./Module.js').Module|null}
   */
  checkCollision(modules) {
    for (const mod of modules) {
      if (!mod.alive) continue;
      if (Math.hypot(this.x - mod.x, this.y - mod.y) < mod.radius + 5) {
        return mod;
      }
    }
    return null;
  }
}
