import { Player }         from './Player.js';
import { Module }         from './Module.js';
import { Projectile }     from './Projectile.js';
import { ParticleSystem } from '../systems/ParticleSystem.js';
import {
  GRAVITY, MIN_SPD, MAX_SPD, MAX_RANGE, DEF_RANGE, PROJ_DMG,
  COST, RAD,
  rnd, rndI, dst, clp, lrp,
} from './constants.js';

// ─────────────────────────────────────────────────────────────
// TERRAIN  (private to this module)
// ─────────────────────────────────────────────────────────────

class Terrain {
  /** @param {number} W @param {number} H */
  constructor(W, H) {
    this.W = W; this.H = H;
    this.pts     = [];
    this.craters = [];
    this.pools   = [];
    this._generate();
  }

  _generate() {
    const { W, H } = this;
    const N = 320, dx = W / N;
    const baseY = H * 0.70;

    for (let i = 0; i <= N; i++) {
      const x = i * dx;
      const y = baseY
        + Math.sin(i * 0.038) * 45
        + Math.sin(i * 0.085 + 1.2) * 28
        + Math.sin(i * 0.018 + 0.5) * 65
        + Math.sin(i * 0.21  + 2.0) * 9;
      this.pts.push({ x, y: clp(y, H * 0.44, H * 0.87) });
    }

    // Craters
    const nc = rndI(4, 7);
    for (let c = 0; c < nc; c++) {
      const cx = rnd(W * 0.12, W * 0.88);
      const cr = rnd(32, 68);
      this.craters.push({ x: cx, y: this.getY(cx), r: cr });
      for (let i = 0; i <= N; i++) {
        const d = Math.abs(this.pts[i].x - cx);
        if (d < cr) {
          const dip = (1 - d / cr) * cr * 0.45;
          this.pts[i].y = Math.min(H * 0.91, this.pts[i].y + dip);
        }
      }
    }

    // Resource pools
    const usedX = [];
    for (let p = 0; p < rndI(4, 7); p++) {
      let px, tries = 0;
      do { px = rnd(W * 0.08, W * 0.92); tries++; }
      while (usedX.some(u => Math.abs(u - px) < 110) && tries < 60);
      usedX.push(px);
      this.pools.push({ x: px, y: this.getY(px), r: rnd(20, 34) });
    }
  }

  /** @param {number} x @returns {number} Surface Y at x. */
  getY(x) {
    const dx = this.W / (this.pts.length - 1);
    const i  = clp(Math.floor(x / dx), 0, this.pts.length - 2);
    const t  = (x - i * dx) / dx;
    return lrp(this.pts[i].y, this.pts[i + 1].y, t);
  }

  inCrater(x, y) {
    return this.craters.some(c => dst({ x, y }, c) < c.r * 0.78);
  }

  onPool(x, y) {
    return this.pools.find(p => dst({ x, y }, p) < p.r * 0.88) || null;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const { W, H, pts } = this;

    // Rock fill
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(W, H);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, H * 0.5, 0, H);
    g.addColorStop(0,   '#252535');
    g.addColorStop(0.4, '#141425');
    g.addColorStop(1,   '#07070f');
    ctx.fillStyle = g;
    ctx.fill();

    // Surface line
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = '#9999bb';
    ctx.lineWidth   = 2;
    ctx.stroke();

    // Craters
    for (const c of this.craters) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + c.r * 0.28, c.r, c.r * 0.38, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(70,70,110,0.7)';
      ctx.lineWidth   = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,8,0.5)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,60,0,0.18)';
      ctx.lineWidth   = 1;
      ctx.setLineDash([4, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Resource pools
    for (const p of this.pools) {
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      gr.addColorStop(0,    'rgba(255,220,0,0.85)');
      gr.addColorStop(0.55, 'rgba(200,145,0,0.45)');
      gr.addColorStop(1,    'rgba(140,80,0,0)');
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = gr;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,200,0,0.7)';
      ctx.fill();
    }
  }
}

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

/** Simulate a ballistic arc; returns landing point or null if off-map. */
function simulate(sx, sy, vx, vy, terrain, W, H) {
  let px = sx, py = sy, pvx = vx, pvy = vy;
  for (let i = 0; i < 2000; i++) {
    px += pvx; py += pvy; pvy += GRAVITY;
    if (py >= terrain.getY(px)) return { x: px, y: terrain.getY(px) };
    if (px < -20 || px > W + 20 || py > H + 20) return null;
  }
  return null;
}

/** Draw dotted trajectory preview arc. */
function drawTrajectory(ctx, sx, sy, vx, vy, terrain, W) {
  ctx.save();
  ctx.setLineDash([4, 7]);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth   = 1;
  ctx.beginPath();
  let px = sx, py = sy, pvx = vx, pvy = vy;
  ctx.moveTo(px, py);
  for (let i = 0; i < 150; i++) {
    px += pvx; py += pvy; pvy += GRAVITY;
    if (py >= terrain.getY(px) || px < 0 || px > W) break;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// ─────────────────────────────────────────────────────────────
// GAME
// ─────────────────────────────────────────────────────────────

export class Game {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');

    this.W = 0;
    this.H = 0;

    this.particles   = new ParticleSystem();
    this.p1          = null;
    this.p2          = null;
    this.terrain     = null;
    this.projectiles = [];

    // Turn state — 'title' | 'player' | 'flight' | 'over'
    this.turn   = 1;
    this.phase  = 'title';
    this.winner = null;

    // Input state
    this.selType        = 'extractor'; // default to extractor (most common first build)
    this.angle          = 60;
    this.power          = 55;
    this.selectedModule = null;  // the module the current player has clicked to select

    this.msgTimer = 0;
    this._animId  = null;
    this._uiBound = false;
  }

  // ─── PUBLIC API ───────────────────────────────────────────

  start() {
    this._resize();
    this.ctx.fillStyle = '#04040e';
    this.ctx.fillRect(0, 0, this.W, this.H);
    this.particles.drawStars(this.ctx);

    document.getElementById('startBtn').addEventListener('click', () => {
      document.getElementById('overlay').style.display = 'none';
      this._newGame();
    });
  }

  // ─── PRIVATE: SETUP ───────────────────────────────────────

  _resize() {
    this.W = this.canvas.clientWidth  || window.innerWidth;
    this.H = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width  = this.W;
    this.canvas.height = this.H;
  }

  _newGame() {
    this._resize();
    Module.resetIdCounter();

    this.p1             = new Player(1, '#00cfff');
    this.p2             = new Player(2, '#ff3300');
    this.projectiles    = [];
    this.terrain        = new Terrain(this.W, this.H);
    this.turn           = 1;
    this.phase          = 'player';
    this.winner         = null;
    this.selType        = 'extractor';
    this.angle          = 60;
    this.power          = 55;
    this.selectedModule = null;
    this.msgTimer       = 0;

    this.particles.init(this.W, this.H);
    this._placeHubs();
    this._bindUI();
    this._syncSliders();
    this._showTurnStatus();
    this._updateUI();

    if (this._animId) cancelAnimationFrame(this._animId);
    this._loop();
  }

  _placeHubs() {
    const x1 = Math.round(this.W * 0.16);
    const x2 = Math.round(this.W * 0.84);

    const h1 = new Module('hub', x1, this.terrain.getY(x1) - RAD.hub, 1, null);
    h1.bouncing = false;
    const h2 = new Module('hub', x2, this.terrain.getY(x2) - RAD.hub, 2, null);
    h2.bouncing = false;

    this.p1.addModule(h1);
    this.p2.addModule(h2);
  }

  _loop() {
    const tick = () => {
      this.update();
      this.draw();
      this._animId = requestAnimationFrame(tick);
    };
    this._animId = requestAnimationFrame(tick);
  }

  // ─── PRIVATE: HELPERS ─────────────────────────────────────

  get _currentPlayer() { return this.turn === 1 ? this.p1 : this.p2; }

  // ─── PRIVATE: UI BINDING ──────────────────────────────────

  /** Binds all DOM + keyboard event listeners exactly once. */
  _bindUI() {
    if (this._uiBound) return;
    this._uiBound = true;

    // Sliders
    const angSlider = document.getElementById('angSlider');
    const powSlider = document.getElementById('powSlider');

    angSlider.addEventListener('input', () => {
      this.angle = +angSlider.value;
      document.getElementById('angVal').textContent = this.angle + '°';
    });

    powSlider.addEventListener('input', () => {
      this.power = +powSlider.value;
      document.getElementById('powVal').textContent = this.power + '%';
    });

    // Module type buttons
    document.querySelectorAll('.mbtn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._selectType(btn.dataset.type);
      });
    });

    // Action buttons
    document.getElementById('launchBtn').addEventListener('click', () => this._playerLaunch());
    document.getElementById('fireBtn').addEventListener('click',   () => this._playerFire());
    document.getElementById('endBtn').addEventListener('click',    () => this._endPlayerTurn());

    // Canvas click — select a module belonging to the current player
    this.canvas.addEventListener('click', e => this._onCanvasClick(e));

    // Keyboard shortcuts
    window.addEventListener('keydown', e => this._onKeyDown(e));
  }

  // ─── PRIVATE: INPUT HANDLERS ──────────────────────────────

  _onCanvasClick(e) {
    if (this.phase !== 'player') return;

    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.W / rect.width;
    const scaleY = this.H / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top)  * scaleY;

    const cp = this._currentPlayer;
    let closest = null, closestDist = Infinity;

    for (const m of cp.living()) {
      const d = Math.hypot(cx - m.x, cy - m.y);
      if (d < m.radius + 18 && d < closestDist) {
        closest = m;
        closestDist = d;
      }
    }

    this.selectedModule = closest;
    this._updateUI();
  }

  _onKeyDown(e) {
    if (this.phase !== 'player') return;

    switch (e.code) {
      case 'Space':
        e.preventDefault();
        this._endPlayerTurn();
        break;

      case 'ArrowLeft':
        e.preventDefault();
        this.angle = Math.max(5, this.angle - 5);
        this._syncSliders();
        break;

      case 'ArrowRight':
        e.preventDefault();
        this.angle = Math.min(175, this.angle + 5);
        this._syncSliders();
        break;

      case 'ArrowUp':
        e.preventDefault();
        this.power = Math.min(100, this.power + 5);
        this._syncSliders();
        break;

      case 'ArrowDown':
        e.preventDefault();
        this.power = Math.max(10, this.power - 5);
        this._syncSliders();
        break;

      case 'Digit1': this._selectType('extractor'); break;
      case 'Digit2': this._selectType('defense');   break;
      case 'Digit3': this._selectType('missile');   break;
      // Digit4 (Hub) intentionally omitted — hub is only built via button click
    }
  }

  // ─── PRIVATE: UI STATE ────────────────────────────────────

  /** Set a temporary status message, returning to turn status when it expires. */
  _setStatus(text, frames = 200) {
    const el = document.getElementById('statusMsg');
    el.textContent = text;
    el.style.color = '#ff0';
    this.msgTimer = frames;
  }

  /** Show whose turn it is in their player colour. */
  _showTurnStatus() {
    const el = document.getElementById('statusMsg');
    if (this.turn === 1) {
      el.textContent = "PLAYER 1'S TURN";
      el.style.color = '#00cfff';
    } else {
      el.textContent = "PLAYER 2'S TURN";
      el.style.color = '#ff3300';
    }
  }

  /** Sync slider DOM elements to current this.angle / this.power. */
  _syncSliders() {
    document.getElementById('angSlider').value = this.angle;
    document.getElementById('powSlider').value = this.power;
    document.getElementById('angVal').textContent = this.angle + '°';
    document.getElementById('powVal').textContent = this.power + '%';
  }

  /** Switch the module-type selector button and internal state. */
  _selectType(type) {
    this.selType = type;
    document.querySelectorAll('.mbtn').forEach(b => {
      b.classList.toggle('sel', b.dataset.type === type);
    });
  }

  _updateUI() {
    const { p1, p2 } = this;

    // Energy bars
    document.getElementById('e1bar').style.width = (p1.energy / p1.maxEnergy * 100) + '%';
    document.getElementById('e2bar').style.width = (p2.energy / p2.maxEnergy * 100) + '%';
    document.getElementById('e1val').textContent  = `${p1.energy}/${p1.maxEnergy}`;
    document.getElementById('e2val').textContent  = `${p2.energy}/${p2.maxEnergy}`;
    document.getElementById('e1mods').textContent = `[${p1.living().length} mods]`;
    document.getElementById('e2mods').textContent = `[${p2.living().length} mods]`;

    // Active-turn highlighting on topbar player labels
    document.getElementById('p1label').classList.toggle('active-turn', this.turn === 1);
    document.getElementById('p2label').classList.toggle('active-turn', this.turn === 2);

    // Button enable/disable
    const canAct      = this.phase === 'player';
    const hasSelected = this.selectedModule !== null && this.selectedModule.alive;

    document.getElementById('launchBtn').disabled = !canAct || !hasSelected;
    document.getElementById('fireBtn').disabled   = !canAct;
    document.getElementById('endBtn').disabled    = !canAct;
  }

  // ─── PRIVATE: VELOCITY ────────────────────────────────────

  _vel() {
    const sp  = MIN_SPD + (this.power / 100) * (MAX_SPD - MIN_SPD);
    const rad = (this.angle / 180) * Math.PI;
    return { vx: Math.cos(rad) * sp, vy: -Math.sin(rad) * sp };
  }

  // ─── PRIVATE: LAUNCH / FIRE ───────────────────────────────

  _doLaunch(player, type, sx, sy, vx, vy, parent) {
    const land = simulate(sx, sy, vx, vy, this.terrain, this.W, this.H);
    if (!land) { this._setStatus('Out of range or off-map!'); return false; }

    if (dst({ x: sx, y: sy }, land) > MAX_RANGE) {
      this._setStatus('Too far! Reduce power.');
      return false;
    }

    if (this.terrain.inCrater(land.x, land.y)) {
      this.particles.emit(ParticleSystem.EXPLOSION, land.x, land.y, '#ff6600', 18);
      this._setStatus('Crater! Module destroyed on impact.');
      return false;
    }

    const all = [...this.p1.living(), ...this.p2.living()];
    for (const m of all) {
      if (dst(land, m) < RAD[type] + m.radius + 6) {
        this.particles.emit(ParticleSystem.EXPLOSION, land.x, land.y, '#ff8800', 15);
        this._setStatus('Blocked!');
        return false;
      }
    }

    const mod = new Module(type, land.x, land.y - RAD[type], player.index, parent);
    mod.bouncing = true;
    mod.bounceVy = -4;
    player.addModule(mod);
    parent.children.push(mod);

    const pool = this.terrain.onPool(land.x, land.y);
    if (pool) {
      mod.pool = pool;
      if (type === 'extractor') this._setStatus('+2 energy/turn from Resource Pool!', 240);
    }

    this.particles.emit(ParticleSystem.DUST, land.x, land.y, '#aabbcc', 14);
    return true;
  }

  _playerLaunch() {
    if (this.phase !== 'player') return;
    if (!this.selectedModule || !this.selectedModule.alive) {
      this._setStatus('Click a module to select a launch point!');
      return;
    }

    const cp   = this._currentPlayer;
    const cost = COST[this.selType];

    if (cp.energy < cost) {
      this._setStatus(`Need ${cost} energy! Only ${cp.energy} left.`);
      return;
    }

    const src      = this.selectedModule;
    const { vx, vy } = this._vel();

    if (this._doLaunch(cp, this.selType, src.x, src.y, vx, vy, src)) {
      cp.energy -= cost;
      this._updateUI();
    }
  }

  _playerFire() {
    if (this.phase !== 'player') return;

    const cp       = this._currentPlayer;
    const launchers = cp.missiles();

    if (cp.energy < 2)     { this._setStatus('Need 2 energy to fire!');          return; }
    if (!launchers.length)  { this._setStatus('Build a Missile Launcher first!'); return; }

    const { vx, vy } = this._vel();
    const src = launchers[0];
    this.projectiles.push(new Projectile(src.x, src.y - 20, vx, vy, this.turn));
    cp.energy -= 2;
    this.phase = 'flight';
    this._updateUI();
  }

  _endPlayerTurn() {
    if (this.phase !== 'player') return;

    const nextTurn   = this.turn === 1 ? 2 : 1;
    const nextPlayer = nextTurn === 1 ? this.p1 : this.p2;

    // Replenish the next player's energy (their turn is starting)
    const bonus = nextPlayer.living()
      .filter(m => m.type === 'extractor' && m.pool).length * 2;
    nextPlayer.replenishEnergy(bonus);

    this.turn           = nextTurn;
    this.selectedModule = null;  // clear selection on turn change

    this._showTurnStatus();
    this._updateUI();
  }

  // ─── PRIVATE: COLLISION ───────────────────────────────────

  _checkCollisions() {
    for (const proj of this.projectiles) {
      if (!proj.alive) continue;

      const enemy    = proj.owner === 1 ? this.p2 : this.p1;
      const friendly = proj.owner === 1 ? this.p1 : this.p2;

      // Defense tower interception
      if (!proj.intercepted) {
        for (const def of friendly.living().filter(m => m.type === 'defense')) {
          if (dst(proj, def) < DEF_RANGE && Math.random() < 0.012) {
            proj.alive       = false;
            proj.intercepted = true;
            this.particles.emit(ParticleSystem.EXPLOSION, proj.x, proj.y, def.cordColour, 14);
            break;
          }
        }
      }
      if (!proj.alive) continue;

      // Hit enemy module
      const hit = proj.checkCollision(enemy.living());
      if (hit) {
        proj.alive = false;
        this.particles.emit(ParticleSystem.EXPLOSION, proj.x, proj.y, '#ff8800', 32);
        this._hitModule(hit, PROJ_DMG);
      }
    }

    this.projectiles = this.projectiles.filter(p => p.alive);

    // Resume the current player's turn once all projectiles have landed
    if (this.projectiles.length === 0 && this.phase === 'flight') {
      this.phase = 'player';
      this._showTurnStatus();
      this._updateUI();
    }
  }

  _hitModule(mod, dmg) {
    mod.takeDamage(dmg);
    if (!mod.alive) {
      mod.cascadeDestroy(destroyed => this._onModuleDestroyed(destroyed));
    }
  }

  _onModuleDestroyed(mod) {
    // Clear selection if the selected module was destroyed
    if (this.selectedModule === mod) this.selectedModule = null;

    const col = mod.owner === 1 ? '#00aaff' : '#ff2200';
    this.particles.emit(ParticleSystem.EXPLOSION, mod.x, mod.y, col, 38);

    if (mod.type === 'hub') {
      this._gameOver(mod.owner === 1 ? 2 : 1);
    }
  }

  _gameOver(winner) {
    this.phase  = 'over';
    this.winner = winner;

    setTimeout(() => {
      const ov  = document.getElementById('overlay');
      const col = winner === 1 ? '#00cfff' : '#ff3300';
      ov.innerHTML = `
        <h1 style="color:${col}">PLAYER ${winner} WINS!</h1>
        <p style="font-size:20px;color:${col}">The enemy Hub has been destroyed.</p>
        <button id="restartBtn">PLAY AGAIN</button>
      `;
      ov.style.display = 'flex';
      document.getElementById('restartBtn').addEventListener('click', () => {
        ov.style.display = 'none';
        this._newGame();
      });
    }, 1200);
  }

  // ─── PUBLIC: UPDATE / DRAW ────────────────────────────────

  update() {
    if (this.phase === 'over' || this.phase === 'title') return;

    // Clear dead selection
    if (this.selectedModule && !this.selectedModule.alive) {
      this.selectedModule = null;
    }

    this.particles.update();

    for (const m of [...this.p1.modules, ...this.p2.modules]) {
      if (m.alive) m.update(this.terrain);
    }

    for (const p of this.projectiles) p.update(this.terrain, this.W, this.H);
    this._checkCollisions();

    // Status message countdown
    if (this.msgTimer > 0) {
      this.msgTimer--;
      if (this.msgTimer === 0) this._showTurnStatus();
    }
  }

  draw() {
    const { ctx, W, H } = this;

    ctx.fillStyle = '#04040e';
    ctx.fillRect(0, 0, W, H);

    this.particles.drawStars(ctx);
    this.terrain.draw(ctx);
    this.particles.draw(ctx);

    // Energy cords (behind modules)
    for (const m of [...this.p1.modules, ...this.p2.modules]) {
      if (m.alive && m.parent) m.drawCord(ctx);
    }

    // Modules
    for (const m of [...this.p1.modules, ...this.p2.modules]) {
      m.draw(ctx);
    }

    // Selection highlight + aim indicator
    if (this.phase === 'player' && this.selectedModule && this.selectedModule.alive) {
      this._drawSelection(ctx, this.selectedModule);
      this._drawAimIndicator(ctx, this.selectedModule);
      const { vx, vy } = this._vel();
      drawTrajectory(ctx, this.selectedModule.x, this.selectedModule.y, vx, vy, this.terrain, W);
    }

    // Projectiles
    for (const p of this.projectiles) p.draw(ctx);
  }

  // ─── PRIVATE: CANVAS DRAWING ──────────────────────────────

  /** Pulsing glow ring around the selected module. */
  _drawSelection(ctx, mod) {
    ctx.save();
    ctx.translate(mod.x, mod.y);
    const pulse = mod.radius + 9 + Math.sin(Date.now() * 0.005) * 3;
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.strokeStyle = mod.colour;
    ctx.lineWidth   = 2.5;
    ctx.shadowColor = mod.colour;
    ctx.shadowBlur  = 22;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  /**
   * Arrow from the selected module showing launch direction and power.
   * Arrow length scales with power.
   */
  _drawAimIndicator(ctx, mod) {
    const { vx, vy } = this._vel();
    const mag = Math.hypot(vx, vy);
    const nx = vx / mag, ny = vy / mag;
    const arrowLen = 35 + (this.power / 100) * 35;
    const headLen  = 10;

    ctx.save();
    ctx.translate(mod.x, mod.y);
    ctx.strokeStyle = mod.colour;
    ctx.lineWidth   = 2;
    ctx.shadowColor = mod.colour;
    ctx.shadowBlur  = 10;

    // Shaft
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(nx * arrowLen, ny * arrowLen);
    ctx.stroke();

    // Arrowhead
    const headAngle = Math.atan2(ny, nx);
    ctx.beginPath();
    ctx.moveTo(nx * arrowLen, ny * arrowLen);
    ctx.lineTo(
      nx * arrowLen - headLen * Math.cos(headAngle - 0.42),
      ny * arrowLen - headLen * Math.sin(headAngle - 0.42),
    );
    ctx.moveTo(nx * arrowLen, ny * arrowLen);
    ctx.lineTo(
      nx * arrowLen - headLen * Math.cos(headAngle + 0.42),
      ny * arrowLen - headLen * Math.sin(headAngle + 0.42),
    );
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.restore();
  }
}
