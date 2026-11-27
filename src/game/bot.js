/**
 * bot.js — an autopilot used for GIF capture & smoke QA (?autodemo=1).
 * It drags a pointer through fruit positions with lifelike arcs.
 */
import GAME_CONFIG from '../../config/game.config.js';

const W = GAME_CONFIG.world.width;

export class Bot {
  constructor() {
    this.tx = 960; this.ty = 540;
    this.cool = 0.4;
    this.slicing = false;
    this.path = [];
  }

  update(dt, engine) {
    if (engine.state !== 'playing') return;
    this.cool -= dt;
    const targets = engine.fruits.filter((f) => !f.isBomb && f.y > 80 && f.y < 900 && f.vy < 500);
    if (!targets.length) {
      if (this.slicing) { engine.pointerUp(); this.slicing = false; }
      return;
    }
    if (this.cool > 0) return;
    // pick juiciest target (lowest, center-most)
    targets.sort((a, b) => (b.y - a.y) || (Math.abs(a.x - W / 2) - Math.abs(b.x - W / 2)));
    const f = targets[0];
    if (!this.slicing) {
      this.slicing = true;
      engine.pointerDown(f.x - 220, f.y + 40);
      this.k = 0;
    }
    // swipe across the fruit in ~6 steps
    this.k += dt * 9;
    const k = Math.min(1, this.k);
    const x = f.x - 220 + 440 * k;
    const y = f.y + 40 - 70 * Math.sin(k * Math.PI);
    engine.pointerMove(x, y, true);
    if (k >= 1) {
      engine.pointerUp();
      this.slicing = false;
      this.cool = 0.25 + Math.random() * 0.2;
    }
  }
}

export default Bot;
