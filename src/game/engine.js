/**
 * engine.js — core game simulation: entities, physics, slicing, combos,
 * wave spawner, timer/lives/score and the canvas render loop.
 * Pure simulation + canvas HUD; DOM screens live in ui/ui.js.
 */
import GAME_CONFIG from '../../config/game.config.js';
import LEVELS from '../../config/levels.js';
import Background from '../art/background.js';
import { FRUITS, BOMB, getFruit } from '../art/fruits.js';
import { JuiceSystem, ExplosionSystem, BladeTrail, PopupSystem, drawHeartShape } from '../art/effects.js';
import { drawWoodSign, drawIconWell, drawClockIcon, drawBasketIcon, drawPauseIcon, drawRoundButton, drawLogo, FONT } from '../art/ui-art.js';
import { Audio } from '../core/audio.js';
import { Save } from '../core/save.js';
import { t } from '../core/i18n.js';

const W = GAME_CONFIG.world.width;
const H = GAME_CONFIG.world.height;

let nextId = 1;

class Fruit {
  constructor(type, { x, y, vx, vy, isBomb = false }) {
    this.id = nextId++;
    this.type = type;
    this.isBomb = isBomb;
    const def = isBomb ? { radius: 1.0 } : getFruit(type);
    this.r = (isBomb ? GAME_CONFIG.fruits.bombRadius : GAME_CONFIG.fruits.radius)
      * def.radius * (0.92 + Math.random() * 0.16);
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.rot = Math.random() * Math.PI * 2;
    this.vr = GAME_CONFIG.physics.spinMin + Math.random() * (GAME_CONFIG.physics.spinMax - GAME_CONFIG.physics.spinMin);
    this.sliced = false;
    this.dead = false;
    this.spawnT = 0;
  }

  update(dt) {
    const P = GAME_CONFIG.physics;
    this.vy += P.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += this.vr * dt;
    this.spawnT += dt;
    // bounce off side/top walls (like the original's invisible walls)
    const ins = P.wallInset + this.r * 0.4;
    if (this.x < ins && this.vx < 0) { this.x = ins; this.vx = -this.vx * P.wallBounce; this.vr *= 0.9; }
    if (this.x > W - ins && this.vx > 0) { this.x = W - ins; this.vx = -this.vx * P.wallBounce; this.vr *= 0.9; }
    if (this.y < ins && this.vy < 0) { this.y = ins; this.vy = -this.vy * P.wallBounce; }
  }

  render(g, t) {
    g.save();
    g.translate(this.x, this.y);
    g.rotate(this.rot);
    if (this.isBomb) BOMB.drawWhole(g, this.r, t);
    else getFruit(this.type).drawWhole(g, this.r, t);
    g.restore();
  }
}

class Half {
  constructor(type, x, y, vx, vy, r, isBomb = false) {
    this.type = type; this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.r = r * 0.94;
    this.rot = Math.random() * Math.PI * 2;
    this.vr = (Math.random() - 0.5) * 9;
    this.life = 1.25; this.maxLife = 1.25;
    this.isBomb = isBomb;
    this.flip = Math.random() < 0.5; // which cut face shows
  }

  update(dt) {
    this.vy += GAME_CONFIG.physics.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += this.vr * dt;
    this.life -= dt;
  }

  render(g, t) {
    g.save();
    g.globalAlpha = Math.min(1, this.life / 0.4);
    g.translate(this.x, this.y);
    g.rotate(this.rot);
    const def = this.isBomb ? BOMB : getFruit(this.type);
    if (this.flip) { g.scale(1, -1); }
    def.drawHalf(g, this.r, t);
    g.restore();
    g.globalAlpha = 1;
  }
}

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.dpr = 1;              // set by main.js on resize
    this.bg = new Background();
    this.juice = new JuiceSystem();
    this.boom = new ExplosionSystem();
    this.trail = new BladeTrail(GAME_CONFIG.slicing.trailLife, GAME_CONFIG.slicing.trailWidth);
    this.popups = new PopupSystem();

    this.state = 'boot';   // boot | menu | tutorial | playing | paused | dying | gameover
    this.fruits = [];
    this.halves = [];

    this.score = 0;
    this.lives = GAME_CONFIG.lives.start;
    this.timeLeft = GAME_CONFIG.timer.startSeconds;
    this.elapsed = 0;            // round time (drives difficulty waves)
    this.comboChain = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.wave = null;

    this.spawnTimer = GAME_CONFIG.spawning.firstDelay;
    this.lastSwipeSfx = 0;
    this.warnPulse = 0;
    this.vignette = 0;
    this.dieTimer = 0;
    this.dieReason = '';
    this.timeScale = 1;

    this.pointer = { down: false, x: -100, y: -100, px: -100, py: -100 };
    this.onEvent = () => {};     // hooked by ui.js (state changes)
    this.bot = null;             // autodemo controller

    this._last = performance.now();
    this._running = false;
    this._t = 0;
  }

  /* ------------- lifecycle ------------- */

  start() {
    if (this._running) return;
    this._running = true;
    this._last = performance.now();
    requestAnimationFrame(this._frame);
  }

  _frame = (now) => {
    if (!this._running) return;
    let dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    this.update(dt);
    this.render();
    requestAnimationFrame(this._frame);
  };

  update(dt) {
    this._t += dt;
    this.bg.update(dt);

    // screen shake for explosion
    let sx = 0, sy = 0;
    if (this.boom.shake > 0) {
      sx = (Math.random() - 0.5) * this.boom.shake;
      sy = (Math.random() - 0.5) * this.boom.shake;
    }
    this.shakeOffset = [sx, sy];

    if (this.state === 'tutorial') {
      this.guide && this.guide.update(dt, this);
      this._simFruits(dt);
      this.boom.update(dt);
      this.juice.update(dt);
      this.popups.update(dt);
      this.trail.update(this._t);
      this._slicingPass();
      return;
    }

    if (this.state === 'playing') {
      this.elapsed += dt;
      this.wave = LEVELS.at(this.elapsed);

      // timer
      this.timeLeft -= dt;
      this.warnPulse += dt;
      const s = Math.ceil(this.timeLeft);
      if (s <= GAME_CONFIG.timer.warnAt && s > 0) {
        if (s !== this._lastTick) { this._lastTick = s; Audio.play('tick', { volume: 0.7 }); }
      }
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.gameOver('time');
      }

      // combo window expiry
      if (this.comboChain > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          if (this.comboChain >= GAME_CONFIG.combo.minCount) {
            const bonus = this.comboChain * GAME_CONFIG.combo.bonusPerFruit;
            this.score += bonus;
            this.bestCombo = Math.max(this.bestCombo, this.comboChain);
            Audio.play('combo', { rate: 1 + Math.min(0.5, this.comboChain * 0.04) });
            this.popups.combo(W / 2, H * 0.42, this.comboChain);
            this.onEvent({ type: 'combo', n: this.comboChain, bonus });
          }
          this.comboChain = 0;
        }
      }

      // spawner
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.fruits.length < GAME_CONFIG.fruits.maxOnScreen) {
        this._spawnWave();
        this.spawnTimer = this.wave.spawnInterval * (0.85 + Math.random() * 0.3);
      }
    }

    if (this.state === 'dying') {
      this.dieTimer -= dt;
      if (this.dieTimer <= 0) {
        this.state = 'gameover';
        this.onEvent({ type: 'gameover', reason: this.dieReason, score: this.score, bestCombo: this.bestCombo });
      }
    }

    if (this.state === 'playing' || this.state === 'dying' || this.state === 'menu') {
      if (this.state === 'menu') this._menuSpawner(dt);
      this._simFruits(dt);
      this.boom.update(dt);
      this.juice.update(dt);
      this.popups.update(dt);
      this.trail.update(this._t);
      this._slicingPass();
    }

    if (this.state === 'paused' || this.state === 'gameover') {
      this.boom.update(dt);
      this.juice.update(dt);
      this.popups.update(dt);
    }

    this.vignette = Math.max(0, this.vignette - dt * 1.8);
    if (this.bot) this.bot.update(dt, this);
  }

  _simFruits(dt) {
    for (const f of this.fruits) f.update(dt);
    for (const h of this.halves) h.update(dt);

    // missed fruits (fell past the bottom)
    const killY = GAME_CONFIG.physics.spawnY + 60;
    for (const f of this.fruits) {
      if (f.y - f.r > killY) {
        f.dead = true;
        if (!f.isBomb && (this.state === 'playing')) {
          Audio.play('fruitdown');
          this.lives -= 1;
          this.vignette = GAME_CONFIG.effects.hitVignette;
          this.popups.heartLost(W / 2, 150);
          this.onEvent({ type: 'lifeLost', lives: this.lives });
          if (this.lives <= 0) this.gameOver('dropped');
        }
      }
    }
    this.fruits = this.fruits.filter((f) => !f.dead);
    this.halves = this.halves.filter((h) => h.life > 0);
  }

  /* ------------- spawning ------------- */

  _tossOne(isBomb, spread = 1) {
    const P = GAME_CONFIG.physics;
    const x = P.marginX + Math.random() * (W - P.marginX * 2);
    const vx = (W / 2 - x) / (W / 2) * P.tossVx * (0.5 + Math.random() * 0.7) * spread
      + (Math.random() - 0.5) * 160;
    const f = new Fruit(isBomb ? 'bomb' : LEVELS.randomFruit(), {
      x, y: P.spawnY,
      vx: Math.max(-P.tossVx, Math.min(P.tossVx, vx)),
      vy: P.tossVyMin + Math.random() * 160,
      isBomb,
    });
    this.fruits.push(f);
    if (isBomb) Audio.play('bomb', { volume: 0.35, rate: 1.6 });
    else Audio.play('fruitup', { volume: 0.5, rate: 0.95 + Math.random() * 0.2 });
    return f;
  }

  _spawnWave() {
    const wv = this.wave;
    const roll = Math.random();
    const isBomb = roll < wv.bombChance;
    if (isBomb) { this._tossOne(true, wv.tossSpread); return; }
    // multi toss
    const r = Math.random();
    if (r < wv.tripleToss) {
      this._tossOne(false, wv.tossSpread);
      this._tossOne(false, wv.tossSpread);
      setTimeout(() => this._tossOne(false, wv.tossSpread), 130);
    } else if (r < wv.tripleToss + wv.multiToss) {
      this._tossOne(false, wv.tossSpread);
      setTimeout(() => this._tossOne(false, wv.tossSpread), 120);
    } else {
      this._tossOne(false, wv.tossSpread);
    }
  }

  // gentle fruit fountains for the menu backdrop
  _menuSpawner(dt) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 1.1;
      const f = this._tossOne(Math.random() < 0.0, 0.8);
      f.vy *= 0.86;
    }
  }

  /* ------------- slicing ------------- */

  /** world-space pointer feed from input layer. */
  pointerMove(x, y, down) {
    const p = this.pointer;
    p.px = p.x; p.py = p.y;
    p.x = x; p.y = y;
    if (down) {
      this.trail.move(x, y, this._t);
      const speed = Math.hypot(x - p.px, y - p.py) / Math.max(0.001, 1 / 120);
      const now = this._t;
      if (speed > GAME_CONFIG.slicing.swipeSoundSpeed && now - this.lastSwipeSfx > GAME_CONFIG.slicing.swipeSoundGap) {
        this.lastSwipeSfx = now;
        Audio.play('whoosh', { volume: 0.6, rate: 0.9 + Math.random() * 0.3 });
      }
    }
  }

  pointerDown(x, y) {
    this.pointer.down = true;
    this.pointer.x = x; this.pointer.y = y;
    this.pointer.px = x; this.pointer.py = y;
    this.trail.move(x, y, this._t);
  }

  pointerUp() { this.pointer.down = false; }

  _slicingPass() {
    const p = this.pointer;
    if (!p.down) return;
    const dx = p.x - p.px, dy = p.y - p.py;
    const len = Math.hypot(dx, dy);
    if (len < GAME_CONFIG.slicing.minSegment) { p.px = p.x; p.py = p.y; return; }
    // cut every fruit whose centre is near the swipe segment
    for (const f of this.fruits) {
      if (f.dead || f.sliced) continue;
      if (this._segHitsCircle(p.px, p.py, p.x, p.y, f.x, f.y, f.r * 0.92)) {
        f.sliced = true;
        f.dead = true;
        if (f.isBomb) this._sliceBomb(f);
        else this._sliceFruit(f, p.px, p.py, p.x, p.y);
      }
    }
    this.fruits = this.fruits.filter((f) => !f.dead);
    p.px = p.x; p.py = p.y;
  }

  _segHitsCircle(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    let tK = l2 ? ((cx - x1) * dx + (cy - y1) * dy) / l2 : 0;
    tK = Math.max(0, Math.min(1, tK));
    const px = x1 + dx * tK, py = y1 + dy * tK;
    return (cx - px) ** 2 + (cy - py) ** 2 <= r * r;
  }

  _sliceFruit(f, ax, ay, bx, by) {
    const def = getFruit(f.type);
    // two halves fly apart perpendicular to the swipe
    const ang = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
    const kick = 240 + Math.random() * 160;
    for (const s of [1, -1]) {
      this.halves.push(new Half(
        f.type, f.x, f.y,
        f.vx * 0.4 + Math.cos(ang) * kick * s,
        f.vy * 0.4 + Math.sin(ang) * kick * s - 120,
        f.r, false,
      ));
    }
    this.juice.burst(f.x, f.y, def.juice, def.juiceLight, Math.cos(ang), Math.sin(ang));
    Audio.play(def.sfx, { rate: 0.92 + Math.random() * 0.25 });

    if (this.state === 'playing' || this.state === 'tutorial') {
      this.score += 1;
      this.comboChain += 1;
      this.comboTimer = GAME_CONFIG.combo.window;
      this.popups.score(f.x, f.y - 20, '+1', '#ffffff');
      if (this.state === 'playing') {
        this.timeLeft = Math.min(GAME_CONFIG.timer.maxSeconds, this.timeLeft + GAME_CONFIG.timer.bonusPerFruit);
        this.onEvent({ type: 'sliced', total: this.score });
      }
      this.onEvent({ type: 'slicedAny', type: f.type });
    }
  }

  _sliceBomb(f) {
    this.boom.boom(f.x, f.y);
    Audio.play('explosion', { volume: 1 });
    this.onEvent({ type: 'bombSliced' });
    if (this.state === 'playing') {
      this.state = 'dying';
      this.dieReason = 'bomb';
      this.dieTimer = 1.35;
      this.lives = 0;
      this.onEvent({ type: 'lifeLost', lives: 0 });
    }
  }

  /* ------------- state transitions (called by ui) ------------- */

  toMenu() {
    this.state = 'menu';
    this.fruits = []; this.halves = [];
    this.juice.clear(); this.boom.clear(); this.popups.clear();
    this.comboChain = 0;
    this.spawnTimer = 0.5;
    this.onEvent({ type: 'state', state: 'menu' });
  }

  startRound() {
    this.state = 'playing';
    this.fruits = []; this.halves = [];
    this.juice.clear(); this.boom.clear(); this.popups.clear();
    this.score = 0;
    this.lives = GAME_CONFIG.lives.start;
    this.timeLeft = GAME_CONFIG.timer.startSeconds;
    this.elapsed = 0;
    this.comboChain = 0;
    this.bestCombo = 0;
    this.spawnTimer = GAME_CONFIG.spawning.firstDelay;
    this._lastTick = -1;
    this.onEvent({ type: 'state', state: 'playing' });
  }

  pause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.trail.reset();
      this.pointer.down = false;
      this.onEvent({ type: 'state', state: 'paused' });
    }
  }
  resume() { if (this.state === 'paused') { this.state = 'playing'; this.onEvent({ type: 'state', state: 'playing' }); } }

  gameOver(reason) {
    if (this.state === 'dying' || this.state === 'gameover') return;
    this.state = 'dying';
    this.dieReason = reason;
    this.dieTimer = reason === 'time' ? 1.15 : 1.35;
    if (reason === 'time') Audio.play('timeover');
    this.onEvent({ type: 'dying', reason });
  }

  /* ------------- tutorial helpers (used by guide.js) ------------- */

  clearFruits() { this.fruits = []; this.halves = []; }
  spawnTutorialFruit(type = 'apple', opts = {}) {
    const f = new Fruit(type, {
      x: opts.x ?? W / 2, y: opts.y ?? GAME_CONFIG.physics.spawnY,
      vx: opts.vx ?? 0, vy: opts.vy ?? -1500, isBomb: false,
    });
    f.vr = opts.vr ?? 1.2;
    this.fruits.push(f);
    Audio.play('fruitup', { volume: 0.5 });
    return f;
  }
  spawnTutorialBomb(opts = {}) {
    const f = new Fruit('bomb', {
      x: opts.x ?? W / 2, y: opts.y ?? GAME_CONFIG.physics.spawnY,
      vx: opts.vx ?? 0, vy: opts.vy ?? -1350, isBomb: true,
    });
    f.vr = 0.8;
    this.fruits.push(f);
    Audio.play('bomb', { volume: 0.35, rate: 1.6 });
    return f;
  }

  /* ------------- rendering ------------- */

  render() {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const [sx, sy] = this.shakeOffset || [0, 0];
    g.save();
    g.translate(sx, sy);

    this.bg.render(g);

    // splash under fruit layer
    this.juice.render(g);

    for (const h of this.halves) h.render(g, this._t);
    for (const f of this.fruits) f.render(g, this._t);

    this.boom.render(g);
    this.trail.render(g, this._t);
    this.popups.render(g);

    // white flash on explosion
    if (this.boom.flash > 0) {
      g.fillStyle = `rgba(255,255,240,${this.boom.flash})`;
      g.fillRect(-60, -60, W + 120, H + 120);
    }
    g.restore();

    // red vignette when a heart is lost
    if (this.vignette > 0) {
      const gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
      gr.addColorStop(0, 'rgba(255,0,40,0)');
      gr.addColorStop(1, `rgba(255,0,40,${this.vignette * 0.55})`);
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    }

    // HUD by state
    if (this.state === 'playing' || this.state === 'paused' || this.state === 'dying') this._renderHUD(g);
    if (this.state === 'tutorial') this._renderTutorialHUD(g);
    if (this.state === 'tutorial' && this.guide) this.guide.render(g);
    if (this.state === 'menu') this._renderMenuDecor(g);

    // time-over / bomb flash text handled by DOM overlays
  }

  _renderHUD(g) {
    // ---- score sign (top-left) ----
    drawWoodSign(g, 26, 24, 330, 104);
    drawIconWell(g, 78, 76, 40);
    drawBasketIcon(g, 78, 80, 62);
    g.font = `900 54px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.strokeStyle = '#1e5c12';
    g.lineWidth = 10;
    g.strokeText(String(this.score), 140, 92);
    g.fillStyle = '#fff';
    g.fillText(String(this.score), 140, 92);
    g.font = `700 24px ${FONT}`;
    g.fillStyle = '#d8f3c0';
    g.fillText(t('hud_score_label'), 142, 118);

    // ---- time sign (top-right) ----
    const tw = 330;
    drawWoodSign(g, W - tw - 26, 24, tw, 104);
    drawIconWell(g, W - tw + 18, 76, 40);
    drawClockIcon(g, W - tw + 18, 76, 34);
    const tt = Math.max(0, this.timeLeft);
    const mm = Math.floor(tt / 60);
    const ss = Math.floor(tt % 60);
    const timeStr = `${mm}:${String(ss).padStart(2, '0')}`;
    const warn = tt <= GAME_CONFIG.timer.warnAt;
    const pulse = warn ? 1 + Math.sin(this.warnPulse * 10) * 0.08 : 1;
    g.save();
    g.translate(W - tw + 84, 78);
    g.scale(pulse, pulse);
    g.font = `900 54px ${FONT}`;
    g.textAlign = 'left';
    g.strokeStyle = warn ? '#7a2c00' : '#1e5c12';
    g.lineWidth = 10;
    g.strokeText(timeStr, 0, 14);
    g.fillStyle = warn ? (Math.sin(this.warnPulse * 10) > 0 ? '#ffd23e' : '#ff8a8a') : '#fff';
    g.fillText(timeStr, 0, 14);
    g.restore();
    g.font = `700 24px ${FONT}`;
    g.fillStyle = '#d8f3c0';
    g.textAlign = 'left';
    g.fillText(t('hud_time_label'), W - tw + 86, 118);

    // ---- hearts (top-center) ----
    const hx = W / 2 - ((GAME_CONFIG.lives.max - 1) * 62) / 2;
    for (let i = 0; i < GAME_CONFIG.lives.max; i++) {
      const alive = i < this.lives;
      const beat = alive && this.lives === 1 ? 1 + Math.sin(this._t * 8) * 0.08 : 1;
      g.save();
      g.translate(hx + i * 62, 66);
      g.scale(beat, beat);
      if (alive) drawHeartShape(g, 0, 0, 38, '#ff5470', '#c22b4a');
      else {
        g.globalAlpha = 0.35;
        drawHeartShape(g, 0, 0, 38, '#8a8a8a', '#5a5a5a');
        g.globalAlpha = 1;
      }
      g.restore();
    }

    // ---- pause button (top-right corner under the sign) ----
    drawRoundButton(g, W - 86, 190, 52, null, 'idle', { color: ['#ffe98a', '#ffb400', '#c85f00', '#7a3a00'] });
    drawPauseIcon(g, W - 86, 190, 34, '#7a3a00');

    // ---- combo best display small ----
    if (this.comboChain >= 2) {
      g.font = `900 34px ${FONT}`;
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.strokeStyle = '#7a2c00';
      g.lineWidth = 8;
      const label = `x${this.comboChain}`;
      g.strokeText(label, W / 2, 130);
      g.fillStyle = '#ffd23e';
      g.fillText(label, W / 2, 130);
    }
  }

  _renderTutorialHUD(g) {
    // lightweight HUD during the tutorial
    drawWoodSign(g, W / 2 - 150, 24, 300, 92);
    g.font = `900 44px ${FONT}`;
    g.textAlign = 'center';
    g.strokeStyle = '#1e5c12';
    g.lineWidth = 9;
    const goal = this.guide ? this.guide.getGoalText() : '';
    g.strokeText(goal, W / 2, 88);
    g.fillStyle = '#fff';
    g.fillText(goal, W / 2, 88);
  }

  _renderMenuDecor(g) {
    // logo + best chip drawn behind the DOM buttons
    drawLogo(g, W / 2, 300, 1.02, this._t);
    const best = Save.load().best;
    if (best > 0) {
      g.save();
      g.translate(W / 2, 470);
      const bob = Math.sin(this._t * 2) * 4;
      g.translate(0, bob);
      g.font = `900 40px ${FONT}`;
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.strokeStyle = '#1e5c12';
      g.lineWidth = 9;
      const label = t('hud_best', { n: best });
      g.strokeText(label, 0, 0);
      g.fillStyle = '#ffe9b0';
      g.fillText(label, 0, 0);
      g.restore();
    }
  }

  /** Snapshot canvas for share cards. */
  snapshot() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.drawImage(this.canvas, 0, 0, this.canvas.width, this.canvas.height, 0, 0, W, H);
    return c;
  }
}

export default Engine;
