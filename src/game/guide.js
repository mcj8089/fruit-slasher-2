/**
 * guide.js — animated step-by-step tutorial.
 * A cartoon glove hand demonstrates every gesture (tap / swipe arcs),
 * a spotlight focuses the active fruit, and bubble panels explain each step.
 * The moment the player follows the guidance (slices the demonstrated
 * fruit), the tutorial auto-finishes and the real game starts.
 * Missing the fruit just re-demos.
 * Skippable at any time (SKIP button is rendered by ui.js); replayable
 * from the menu via "How to play".
 */
import GAME_CONFIG from '../../config/game.config.js';
import { drawHand } from '../art/ui-art.js';
import { polar } from '../art/helpers.js';
import { Audio } from '../core/audio.js';
import { t } from '../core/i18n.js';

const W = GAME_CONFIG.world.width;
const H = GAME_CONFIG.world.height;

export class Guide {
  constructor() {
    this.active = false;
    this.step = 0;          // 0..2
    this.progress = 0;      // slices in current step
    this.goal = 3;
    this.onComplete = null;
    this.onSkip = null;
    // hand animation state
    this.hand = { x: W / 2, y: H / 2, press: 0, visible: false };
    this.handAnim = null;   // {cx, cy, r, angle...}
    this.bubble = { title: '', body: '', goal: '' };
    this.slowT = 0;
    this.spawned = null;    // current demo target
    this.waitFor = null;    // 'slice' | 'avoid'
    this.stepDoneTimer = 0;
    this.doneShown = false;
    this.transitioning = false; // guards _stepComplete from re-triggering
    this._pointerWasDown = false;
  }

  /** Enter tutorial mode. ui.js wires onSkip to the SKIP button. */
  start(engine, { onComplete }) {
    this.active = true;
    this.engine = engine;
    this.onComplete = onComplete;
    this.step = 0;
    this.progress = 0;
    this.doneShown = false;
    this._enterStep(0);
  }

  stop() {
    this.active = false;
    this.engine = null;
    this.hand.visible = false;
  }

  skip() {
    if (!this.active) return;
    this.active = false;
    this.hand.visible = false;
    const cb = this.onSkip;
    this.onSkip = null;
    if (cb) cb();
  }

  getGoalText() {
    if (this.step === 0) return t('tut1_goal');
    if (this.step === 1) return t('tut2_goal');
    return t('tut3_goal', { n: this.goal - this.progress });
  }

  _enterStep(i) {
    this.step = i;
    this.progress = 0;
    this.transitioning = false;
    this.engine.clearFruits();
    this.spawned = null;
    this.stepDoneTimer = 0;
    this._setBubble(i);
    if (i === 0) this._spawnStepFruit();
    if (i === 1) this._spawnBombStep();
    if (i === 2) this._spawnStepFruit();
  }

  _setBubble(i) {
    if (i === 0) this.bubble = { title: t('tut1_title'), body: t('tut1_body') };
    if (i === 1) this.bubble = { title: t('tut2_title'), body: t('tut2_body') };
    if (i === 2) this.bubble = { title: t('tut3_title'), body: t('tut3_body') };
  }

  _spawnStepFruit() {
    // gentle solo fruit with a mild drift so the swipe stays easy
    const x = W * (0.3 + Math.random() * 0.4);
    this.spawned = this.engine.spawnTutorialFruit(
      ['apple', 'orange', 'strawberry'][(Math.random() * 3) | 0],
      { x, vx: (W / 2 - x) * 0.35, vy: -1420, vr: 1.1 },
    );
    this.waitFor = 'slice';
    this._armHandOn(this.spawned);
  }

  _spawnBombStep() {
    const bx = W * 0.68;
    this.spawned = this.engine.spawnTutorialFruit('apple', {
      x: W * 0.32, vx: (W / 2 - W * 0.32) * 0.3, vy: -1400, vr: 1.0,
    });
    this.bomb = this.engine.spawnTutorialBomb({ x: bx, vx: (W / 2 - bx) * 0.3, vy: -1320 });
    this.waitFor = 'slice';
    this._armHandOn(this.spawned);
  }

  /** Hand continuously demonstrates a swipe through the target fruit. */
  _armHandOn(fruit) {
    this.handAnim = {
      target: fruit,
      phase: 0,
      speed: 1.6,
      amp: 240,
    };
    this.hand.visible = true;
  }

  _updateHand(dt) {
    const h = this.handAnim;
    if (!h || !this.hand.visible) return;
    const f = h.target;
    if (!f || f.dead) {
      // target gone (sliced) — hover idle
      this.hand.press = Math.max(0, this.hand.press - dt * 5);
      return;
    }
    h.phase += dt * h.speed;
    const cyc = h.phase % (Math.PI * 2);
    // a full loop: approach -> press -> swipe through -> release -> pause
    const swipeK = Math.max(0, Math.min(1, Math.sin(cyc - Math.PI / 2) * 1.6 + 0.5));
    const pressK = Math.sin(cyc) > 0 ? 1 : 0;
    this.hand.press += ((pressK ? 1 : 0) - this.hand.press) * Math.min(1, dt * 12);
    const [hx, hy] = polar(f.x - h.amp, f.y + 30, h.amp * swipeK * 2, 0);
    this.hand.x += (hx - this.hand.x) * Math.min(1, dt * 10);
    this.hand.y += (hy - this.hand.y) * Math.min(1, dt * 10);
  }

  update(dt, engine) {
    if (!this.active) return;

    // keep tutorial fruits gentle
    for (const f of engine.fruits) {
      if (f.vy > 0 && f.y > H * 0.62) {
        // about to drop without being sliced — gently re-toss (no heart loss in tutorial)
        f.dead = true;
      }
    }
    engine.fruits = engine.fruits.filter((f) => !f.dead);
    const alive = engine.fruits.filter((f) => !f.isBomb);
    const bombs = engine.fruits.filter((f) => f.isBomb);

    // step completion
    if (this.step === 1) {
      // done when the fruit is sliced while bomb still alive; fail if bomb sliced
      if (bombs.length === 0) {
        // bomb sliced — restart the step with a soft bump
        engine.fruits = [];
        Audio.play('fruitdown', { volume: 0.5 });
        this._spawnBombStep();
        return;
      }
      if (alive.length === 0 && this.spawned && this.spawned.sliced) {
        this._stepComplete();
        return;
      }
      if (alive.length === 0 && this.spawned && !this.spawned.sliced) {
        // fruit dropped — respawn
        this._spawnBombStep();
        return;
      }
    } else {
      if (this.progress >= this.goal) { this._stepComplete(); return; }
      if (alive.length === 0 && this.waitFor === 'slice' && this.stepDoneTimer <= 0) {
        this.stepDoneTimer = 0.6; // small beat before next toss
      }
      if (this.stepDoneTimer > 0) {
        this.stepDoneTimer -= dt;
        if (this.stepDoneTimer <= 0) this._spawnStepFruit();
      }
    }

    this._updateHand(dt);
  }

  _stepComplete() {
    if (this.transitioning) return;
    this.transitioning = true;
    Audio.play('button', { rate: 1.3 });
    this.engine.popups.score(W / 2, H * 0.45, t('tut_done'), '#ffd23e');
    if (this.step < 2) {
      this.stepDoneTimer = 0;
      setTimeout(() => { if (this.active) this._enterStep(this.step + 1); }, 900);
      // suppress auto respawn during the beat
      this.waitFor = null;
      this.progress = this.goal;
    } else {
      this._finish();
    }
  }

  /** Guidance followed — close the tutorial and start the real game. */
  _finish() {
    if (this.transitioning) return;
    this.transitioning = true;
    Audio.play('button', { rate: 1.3 });
    this.engine.popups.score(W / 2, H * 0.45, t('tut_done'), '#ffd23e');
    this.active = false;
    this.hand.visible = false;
    this.waitFor = null;
    const cb = this.onComplete;
    this.onComplete = null;
    if (cb) setTimeout(cb, 700);
  }

  /** Called on every slicedAny event (wired by ui.js). */
  onSliced(type) {
    if (!this.active) return;
    if (this.step === 1) return; // bomb-step success is judged in update()
    // the player followed the guidance — auto-finish and start the real game
    this._finish();
  }

  /** Render overlay: spotlight + bubble + hand (called by engine render? no—here). */
  render(g) {
    if (!this.active) return;
    // spotlight on active fruit / bomb warning
    const target = this.engine.fruits.find((f) => !f.isBomb) || this.engine.fruits[0];
    g.save();
    g.fillStyle = 'rgba(10,20,5,0.45)';
    g.fillRect(0, 0, W, H);
    if (target) {
      const gr = g.createRadialGradient(target.x, target.y, 60, target.x, target.y, 260);
      gr.addColorStop(0, 'rgba(255,255,255,0.14)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.save();
      g.globalCompositeOperation = 'destination-out';
      const hole = g.createRadialGradient(target.x, target.y, 90, target.x, target.y, 210);
      hole.addColorStop(0, 'rgba(0,0,0,1)');
      hole.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = hole;
      g.beginPath();
      g.arc(target.x, target.y, 220, 0, Math.PI * 2);
      g.fill();
      g.restore();
      // breathing ring
      const rr = 130 + Math.sin(performance.now() / 300) * 12;
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 6;
      g.setLineDash([18, 14]);
      g.lineDashOffset = -performance.now() / 24;
      g.beginPath();
      g.arc(target.x, target.y, rr, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();

    // bubble panel (top center under HUD)
    this._renderBubble(g);

    // the cartoon hand
    if (this.hand.visible) {
      drawHand(g, this.hand.x, this.hand.y, this.hand.press, performance.now() / 1000);
    }
  }

  _renderBubble(g) {
    const bw = 760, bh = 132;
    const bx = W / 2 - bw / 2, by = 150;
    g.save();
    g.translate(0, 0);
    // panel
    g.fillStyle = 'rgba(20,40,10,0.4)';
    roundBubblePath(g, bx + 4, by + 8, bw, bh);
    g.fill();
    const gr = g.createLinearGradient(0, by, 0, by + bh);
    gr.addColorStop(0, 'rgba(255,248,220,0.97)');
    gr.addColorStop(1, 'rgba(250,235,190,0.97)');
    g.fillStyle = gr;
    roundBubblePath(g, bx, by, bw, bh);
    g.fill();
    g.strokeStyle = '#8a5a2b';
    g.lineWidth = 6;
    g.stroke();
    // title
    g.font = `900 40px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif`;
    g.textAlign = 'center';
    g.fillStyle = '#b3341f';
    g.fillText(this.bubble.title, W / 2, by + 46);
    // body
    g.font = `600 26px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif`;
    g.fillStyle = '#4a3319';
    g.fillText(this.bubble.body, W / 2, by + 92);
    g.restore();
  }
}

function roundBubblePath(g, x, y, w, h) {
  const r = 34;
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  // little tail pointing down
  g.moveTo(W_TAIL(g, x, w), y + h);
  g.lineTo(W_TAIL(g, x, w) - 22, y + h + 26);
  g.lineTo(W_TAIL(g, x, w) + 22, y + h);
  g.closePath();
}
function W_TAIL(g, x, w) { return x + w / 2; }

export default Guide;
