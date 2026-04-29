import { rnd, rndI } from '../game/constants.js';

// ─── INTERNAL CLASSES ─────────────────────────────────────────

class Particle {
  constructor(x, y, vx, vy, colour, life, size) {
    this.x = x;      this.y = y;
    this.vx = vx;    this.vy = vy;
    this.colour = colour;
    this.life = this.maxLife = life;
    this.size = size;
  }

  update() {
    this.x  += this.vx;
    this.y  += this.vy;
    this.vy += 0.06;   // micro gravity
    this.life--;
  }

  draw(ctx) {
    const alpha = this.life / this.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.colour;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

class Flash {
  constructor(x, y, colour) {
    this.x = x; this.y = y;
    this.colour = colour;
    this.r = 0; this.maxR = 55;
    this.life = this.maxLife = 14;
  }

  update() {
    this.life--;
    this.r = this.maxR * (1 - this.life / this.maxLife);
  }

  draw(ctx) {
    ctx.globalAlpha = (this.life / this.maxLife) * 0.45;
    ctx.fillStyle = this.colour;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

class Star {
  constructor(w, h) {
    this.x  = rnd(0, w);
    this.y  = rnd(0, h * 0.7);
    this.r  = rnd(0.4, 2.0);
    this.tw = rnd(0, Math.PI * 2);
  }
}

// ─── PUBLIC CLASS ─────────────────────────────────────────────

export class ParticleSystem {
  static EXPLOSION = 'EXPLOSION';
  static DUST      = 'DUST';

  constructor() {
    this._particles = [];
    this._flashes   = [];
    this._stars     = [];
  }

  /** Call once canvas dimensions are known. */
  init(w, h) {
    this._stars = Array.from({ length: 200 }, () => new Star(w, h));
  }

  /**
   * Emit particles.
   * @param {string} type  ParticleSystem.EXPLOSION | ParticleSystem.DUST
   * @param {number} x
   * @param {number} y
   * @param {string} [colour='#ff8800']  Used for EXPLOSION; DUST ignores it.
   * @param {number} [count=20]
   */
  emit(type, x, y, colour = '#ff8800', count = 20) {
    if (type === ParticleSystem.EXPLOSION) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = rnd(1, 6);
        this._particles.push(new Particle(
          x, y,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed - 1,
          colour,
          rndI(20, 50),
          rnd(2, 5),
        ));
      }
      this._flashes.push(new Flash(x, y, colour));

    } else if (type === ParticleSystem.DUST) {
      for (let i = 0; i < count; i++) {
        const angle = rnd(-Math.PI, 0);
        const speed = rnd(0.5, 3);
        this._particles.push(new Particle(
          x, y,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          '#aabbcc',
          rndI(12, 30),
          rnd(1, 3),
        ));
      }
    }
  }

  update() {
    this._particles = this._particles.filter(p => { p.update(); return p.life > 0; });
    this._flashes   = this._flashes.filter(f   => { f.update(); return f.life > 0; });
  }

  /** Draw twinkling stars — call before terrain and modules. */
  drawStars(ctx) {
    const t = Date.now() * 0.001;
    for (const s of this._stars) {
      const alpha = 0.4 + 0.6 * Math.sin(s.tw + t * 0.7);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.fill();
    }
  }

  /** Draw particles and flash effects — call after terrain, before UI. */
  draw(ctx) {
    for (const f of this._flashes)   f.draw(ctx);
    for (const p of this._particles) p.draw(ctx);
  }
}
