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

/**
 * Simulate a ballistic arc and return landing point, or null if off-map.
 */
function simulate(sx, sy, vx, vy, terrain, W, H) {
  let px = sx, py = sy, pvx = vx, pvy = vy;
  for (let i = 0; i < 2000; i++) {
    px += pvx; py += pvy; pvy += GRAVITY;
    if (py >= terrain.getY(px)) return { x: px, y: terrain.getY(px) };
    if (px < -20 || px > W + 20 || py > H + 20) return null;
  }
  return null;
}

/** Draw a dotted trajectory preview arc. */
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

    // Turn state
    this.turn    = 1;       // 1 = human, 2 = AI
    this.phase   = 'title'; // 'title' | 'player' | 'flight' | 'ai' | 'over'
    this.winner  = null;

    // Human input state
    this.selType = 'hub';
    this.angle   = 60;
    this.power   = 55;

    this.aiDelay  = 0;
    this.msgTimer = 0;
    this._animId  = null;
    this._uiBound = false;
  }

  // ─── PUBLIC API ───────────────────────────────────────────

  /**
   * Called once by main.js.
   * Sizes the canvas, draws the title starfield, then waits for START GAME.
   */
  start() {
    this._resize();

    // Draw the title-screen starfield behind the overlay
    this.ctx.fillStyle = '#04040e';
    this.ctx.fillRect(0, 0, this.W, this.H);
    this.particles.drawStars(this.ctx);

    // START GAME button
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

    this.p1          = new Player(1, false, '#00cfff');
    this.p2          = new Player(2, true,  '#ff3300');
    this.projectiles = [];
    this.terrain     = new Terrain(this.W, this.H);
    this.turn        = 1;
    this.phase       = 'player';
    this.winner      = null;
    this.selType     = 'hub';
    this.angle       = 60;
    this.power       = 55;
    this.aiDelay     = 0;
    this.msgTimer    = 0;

    this.particles.init(this.W, this.H);
    this._placeHubs();
    this._bindUI();
    this._updateUI();

    if (this._animId) cancelAnimationFrame(this._animId);
    this._loop();
  }

  _placeHubs() {
    const { W, H } = this;
    const x1 = Math.round(W * 0.16);
    const x2 = Math.round(W * 0.84);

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

  // ─── PRIVATE: UI ──────────────────────────────────────────

  /** Binds all DOM event listeners. Safe to call multiple times (idempotent). */
  _bindUI() {
    if (this._uiBound) return;
    this._uiBound = true;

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

    document.querySelectorAll('.mbtn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mbtn').forEach(b => b.classList.remove('sel'));
        btn.classList.add('sel');
        this.selType = btn.dataset.type;
      });
    });

    document.getElementById('launchBtn').addEventListener('click', () => this._playerLaunch());
    document.getElementById('fireBtn').addEventListener('click',   () => this._playerFire());
    document.getElementById('endBtn').addEventListener('click',    () => this._endPlayerTurn());
  }

  _updateUI() {
    const { p1, p2 } = this;

    document.getElementById('e1bar').style.width = (p1.energy / p1.maxEnergy * 100) + '%';
    document.getElementById('e2bar').style.width = (p2.energy / p2.maxEnergy * 100) + '%';
    document.getElementById('e1val').textContent = `${p1.energy}/${p1.maxEnergy}`;
    document.getElementById('e2val').textContent = `${p2.energy}/${p2.maxEnergy}`;
    document.getElementById('e1mods').textContent = `[${p1.living().length} mods]`;
    document.getElementById('e2mods').textContent = `[${p2.living().length} mods]`;

    const playerActive = this.phase === 'player' && this.turn === 1;
    ['launchBtn', 'fireBtn', 'endBtn'].forEach(id => {
      document.getElementById(id).disabled = !playerActive;
    });
  }

  _setStatus(text, frames = 200) {
    document.getElementById('statusMsg').textContent = text;
    this.msgTimer = frames;
  }

  // ─── PRIVATE: VELOCITY ────────────────────────────────────

  _vel() {
    const sp  = MIN_SPD + (this.power / 100) * (MAX_SPD - MIN_SPD);
    const rad = (this.angle / 180) * Math.PI;
    return { vx: Math.cos(rad) * sp, vy: -Math.sin(rad) * sp };
  }

  // ─── PRIVATE: LAUNCH / FIRE ───────────────────────────────

  /**
   * Attempt to land a module of `type` launched from (sx,sy) with velocity (vx,vy).
   * Returns true on success.
   */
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
    mod.bouncing  = true;
    mod.bounceVy  = -4;
    player.addModule(mod);
    parent.children.push(mod);

    const pool = this.terrain.onPool(land.x, land.y);
    if (pool) {
      mod.pool = pool;
      if (type === 'extractor') this._setStatus('+2 energy bonus from Resource Pool!', 240);
    }

    this.particles.emit(ParticleSystem.DUST, land.x, land.y, '#aabbcc', 14);
    return true;
  }

  _playerLaunch() {
    if (this.phase !== 'player' || this.turn !== 1) return;
    const cost = COST[this.selType];
    if (this.p1.energy < cost) {
      this._setStatus(`Need ${cost} energy! Only ${this.p1.energy} left.`);
      return;
    }
    const hub = this.p1.hub;
    if (!hub) return;

    const { vx, vy } = this._vel();
    if (this._doLaunch(this.p1, this.selType, hub.x, hub.y, vx, vy, hub)) {
      this.p1.energy -= cost;
      this._updateUI();
    }
  }

  _playerFire() {
    if (this.phase !== 'player' || this.turn !== 1) return;
    if (this.p1.energy < 2) { this._setStatus('Need 2 energy to fire!'); return; }
    const launchers = this.p1.missiles();
    if (!launchers.length) { this._setStatus('Build a Missile Launcher first!'); return; }

    const { vx, vy } = this._vel();
    const src = launchers[0];
    this.projectiles.push(new Projectile(src.x, src.y - 20, vx, vy, 1));
    this.p1.energy -= 2;
    this.phase = 'flight';
    this._updateUI();
  }

  _endPlayerTurn() {
    if (this.phase !== 'player' || this.turn !== 1) return;
    this.turn    = 2;
    this.phase   = 'ai';
    this.aiDelay = 80;

    // Replenish AI energy before its turn
    const bonus = this.p2.living()
      .filter(m => m.type === 'extractor' && m.pool).length * 2;
    this.p2.replenishEnergy(bonus);

    this._setStatus('AI is thinking…');
    this._updateUI();
  }

  // ─── PRIVATE: AI ──────────────────────────────────────────

  _doAI() {
    const ai = this.p2, hu = this.p1;
    const aiHub = ai.hub;
    if (!aiHub || !hu.living().length) { this._endAITurn(); return; }

    let acted = false;

    // 1. Fire missiles at the human hub (or any living module)
    const launchers = ai.missiles();
    if (!acted && launchers.length && ai.energy >= 2) {
      const target = hu.hub || hu.living()[0];
      const src    = launchers[rndI(0, launchers.length - 1)];
      const sol    = this._aimSolve(src.x, src.y, target.x, target.y);
      if (sol) {
        this.projectiles.push(new Projectile(src.x, src.y - 20, sol.vx, sol.vy, 2));
        ai.energy -= 2;
        this.phase = 'flight';
        acted = true;
      }
    }

    // 2. Build a missile launcher if none exist
    if (!acted && !launchers.length && ai.energy >= COST.missile) {
      this._aiBuild('missile');
      acted = true;
    }

    // 3. Grab a nearby resource pool with an extractor
    if (!acted && ai.energy >= COST.extractor) {
      const pool = this._nearestFreePool(aiHub);
      if (pool && dst(aiHub, pool) < 580) {
        const sol = this._aimSolve(aiHub.x, aiHub.y, pool.x, pool.y);
        if (sol) {
          ai.energy -= COST.extractor;
          this._doLaunch(ai, 'extractor', aiHub.x, aiHub.y, sol.vx, sol.vy, aiHub);
          acted = true;
        }
      }
    }

    // 4. Build a defense tower if the base is small
    if (!acted && ai.energy >= COST.defense && ai.living().length < 6) {
      this._aiBuild('defense');
      acted = true;
    }

    // 5. Extend hub network
    if (!acted && ai.energy >= COST.hub) {
      this._aiBuild('hub');
    }

    this._endAITurn();
  }

  _aiBuild(type) {
    const ai = this.p2;
    if (ai.energy < COST[type]) return;
    const hub = ai.hub;
    if (!hub) return;
    // Shoot towards the left (player's side)
    const angleDeg = rnd(105, 160);
    const power    = rnd(28, 72);
    const sp  = MIN_SPD + (power / 100) * (MAX_SPD - MIN_SPD);
    const rad = (angleDeg / 180) * Math.PI;
    ai.energy -= COST[type];
    this._doLaunch(ai, type, hub.x, hub.y, Math.cos(rad) * sp, -Math.sin(rad) * sp, hub);
  }

  /**
   * Brute-force ballistic solver: try many angle/power combos and return
   * the first (vx, vy) that lands near (tx, ty).
   */
  _aimSolve(sx, sy, tx, ty) {
    for (let power = 20; power <= 100; power += 8) {
      for (let deg = 5; deg <= 175; deg += 4) {
        const sp  = MIN_SPD + (power / 100) * (MAX_SPD - MIN_SPD);
        const rad = (deg / 180) * Math.PI;
        let vx = Math.cos(rad) * sp;
        let vy = -Math.sin(rad) * sp;
        // Ensure correct horizontal direction
        if (sx > tx && vx > 0) vx = -vx;
        else if (sx < tx && vx < 0) vx = -vx;

        let px = sx, py = sy, pvx = vx, pvy = vy;
        for (let s = 0; s < 400; s++) {
          px += pvx; py += pvy; pvy += GRAVITY;
          if (Math.abs(px - tx) < 30 && Math.abs(py - ty) < 30) return { vx, vy };
          if (py > this.terrain.getY(px)) break;
          if (px < -30 || px > this.W + 30) break;
        }
      }
    }
    // Fallback: rough lob
    const dx = tx - sx, dy = ty - sy, mag = Math.hypot(dx, dy);
    return { vx: (dx / mag) * 10, vy: -9 + (Math.random() - 0.5) * 3 };
  }

  _nearestFreePool(fromMod) {
    const allLiving = [...this.p1.living(), ...this.p2.living()];
    let best = null, bestDist = Infinity;
    for (const pool of this.terrain.pools) {
      const occupied = allLiving.some(
        m => m.type === 'extractor' && dst(m, pool) < pool.r + 8,
      );
      if (!occupied) {
        const d = dst(fromMod, pool);
        if (d < bestDist) { bestDist = d; best = pool; }
      }
    }
    return best;
  }

  _endAITurn() {
    this.turn    = 1;
    this.phase   = 'player';
    this.aiDelay = 0;
    // Replenish player energy before their turn
    const bonus = this.p1.living()
      .filter(m => m.type === 'extractor' && m.pool).length * 2;
    this.p1.replenishEnergy(bonus);
    this._setStatus('YOUR TURN');
    this._updateUI();
  }

  // ─── PRIVATE: COLLISION ───────────────────────────────────

  _checkCollisions() {
    for (const proj of this.projectiles) {
      if (!proj.alive) continue;

      const enemy    = proj.owner === 1 ? this.p2 : this.p1;
      const friendly = proj.owner === 1 ? this.p1 : this.p2;

      // Defense tower interception (per-frame stochastic check while in range)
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

      // Check hit on enemy modules via Projectile.checkCollision
      const hit = proj.checkCollision(enemy.living());
      if (hit) {
        proj.alive = false;
        this.particles.emit(ParticleSystem.EXPLOSION, proj.x, proj.y, '#ff8800', 32);
        this._hitModule(hit, PROJ_DMG);
      }
    }

    this.projectiles = this.projectiles.filter(p => p.alive);

    // When all projectiles land, resume the correct turn
    if (this.projectiles.length === 0 && this.phase === 'flight') {
      this.phase = this.turn === 1 ? 'player' : 'ai';
      if (this.phase === 'ai') this.aiDelay = 60;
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
    const col = mod.owner === 1 ? '#00aaff' : '#ff2200';
    this.particles.emit(ParticleSystem.EXPLOSION, mod.x, mod.y, col, 38);

    if (mod.type === 'hub') {
      const winner = mod.owner === 1 ? 2 : 1;
      this._gameOver(winner);
    }
  }

  _gameOver(winner) {
    this.phase  = 'over';
    this.winner = winner;

    setTimeout(() => {
      const ov = document.getElementById('overlay');
      ov.innerHTML = `
        <h1 style="color:${winner === 1 ? '#0ff' : '#f44'}">
          ${winner === 1 ? 'VICTORY!' : 'DEFEAT!'}
        </h1>
        <p style="font-size:20px;color:${winner === 1 ? '#0ff' : '#f44'}">
          ${winner === 1 ? 'Human Commander wins!' : 'AI wins! Better luck next time.'}
        </p>
        <button id="restartBtn">PLAY AGAIN</button>
      `;
      ov.style.display = 'flex';
      document.getElementById('restartBtn').addEventListener('click', () => {
        ov.style.display = 'none';
        this._uiBound = false; // allow rebind after innerHTML wipe
        this._newGame();
      });
    }, 1200);
  }

  // ─── PUBLIC: UPDATE / DRAW ────────────────────────────────

  update() {
    if (this.phase === 'over' || this.phase === 'title') return;

    this.particles.update();

    // Update all modules
    for (const m of [...this.p1.modules, ...this.p2.modules]) {
      if (m.alive) m.update(this.terrain);
    }

    // Update projectiles
    for (const p of this.projectiles) p.update(this.terrain, this.W, this.H);
    this._checkCollisions();

    // AI turn
    if (this.phase === 'ai') {
      this.aiDelay--;
      if (this.aiDelay <= 0) this._doAI();
    }

    // Status message countdown
    if (this.msgTimer > 0) {
      this.msgTimer--;
      if (this.msgTimer === 0) {
        document.getElementById('statusMsg').textContent =
          this.turn === 1 ? 'YOUR TURN' : "AI'S TURN";
      }
    }
  }

  draw() {
    const { ctx, W, H } = this;

    // Background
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

    // Projectiles
    for (const p of this.projectiles) p.draw(ctx);

    // Trajectory preview (human turn only)
    if (this.phase === 'player' && this.turn === 1) {
      const hub = this.p1.hub;
      if (hub) {
        const { vx, vy } = this._vel();
        drawTrajectory(ctx, hub.x, hub.y, vx, vy, this.terrain, W);
      }
    }
  }
}
