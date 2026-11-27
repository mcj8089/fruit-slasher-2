/**
 * effects.js — particle systems & transient effects.
 * Juice splashes, droplets, bomb explosion (flash / shockwave / fireballs /
 * smoke / sparks), blade trail ribbon, score popups, combo banner,
 * heart-break burst and floating leaves of confetti.
 */
import { rng } from './helpers.js';

const GRAV = 1500;

class Pool {
  constructor() { this.items = []; }
  add(o) { this.items.push(o); }
  update(dt) {
    this.items = this.items.filter((o) => {
      o.life -= dt;
      if (o.life <= 0) return false;
      if (o.update) o.update(dt);
      return true;
    });
  }
  render(g) { for (const o of this.items) if (o.render) o.render(g); }
  clear() { this.items = []; }
}

/* ---------------- juice splash ---------------- */

/** Irregular juice-splat contour (deterministic per seed). */
function splatPath(g, r, seed) {
  const rand = rng(seed);
  const n = 9;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.6 + rand() * 0.52);
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (!i) g.moveTo(px, py);
    else g.quadraticCurveTo(
      Math.cos(a - Math.PI / n) * rr * 1.14, Math.sin(a - Math.PI / n) * rr * 1.14,
      px, py,
    );
  }
  g.closePath();
}

export class JuiceSystem {
  constructor() {
    this.decals = new Pool();   // splats stuck behind everything
    this.splashes = new Pool(); // crown bursts at the cut point
    this.mist = new Pool();     // fine aerosol
    this.drops = new Pool();    // chunky gravity droplets
    this.jets = new Pool();     // fast thin streaks along the slash line
  }

  burst(x, y, color, light, dirX = 0, dirY = -1) {
    const rand = Math.random;
    const baseA = Math.atan2(dirY, dirX);   // half-separation direction
    const slashA = baseA + Math.PI / 2;     // along the blade line

    /* 1) chunky droplets with gravity + velocity-stretched teardrops */
    for (let i = 0; i < 20; i++) {
      const a = baseA + (rand() - 0.5) * 2.6;
      const sp = 160 + rand() * 620;
      this.drops.add({
        x: x + (rand() - 0.5) * 14, y: y + (rand() - 0.5) * 14,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140,
        r: 3.5 + rand() * 8.5,
        life: 0.45 + rand() * 0.55, maxLife: 1,
        color: rand() < 0.45 ? light : color,
        update(dt) {
          this.vy += GRAV * 0.9 * dt;
          this.x += this.vx * dt;
          this.y += this.vy * dt;
        },
        render(g) {
          const k = Math.max(0, Math.min(1, this.life / 0.5));
          const sp = Math.hypot(this.vx, this.vy);
          const stretch = 1 + Math.min(1.1, sp / 850);
          g.globalAlpha = k;
          g.save();
          g.translate(this.x, this.y);
          g.rotate(Math.atan2(this.vy, this.vx));
          g.fillStyle = this.color;
          g.beginPath();
          g.moveTo(this.r * stretch * 1.4, 0);
          g.quadraticCurveTo(this.r * 0.2, this.r * 0.95, -this.r * stretch * 1.6, 0);
          g.quadraticCurveTo(this.r * 0.2, -this.r * 0.95, this.r * stretch * 1.4, 0);
          g.closePath();
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.5)';
          g.beginPath();
          g.arc(this.r * 0.18, -this.r * 0.32, this.r * 0.26, 0, Math.PI * 2);
          g.fill();
          g.restore();
          g.globalAlpha = 1;
        },
      });
    }

    /* 2) thin fast jets sprayed along the slash line */
    for (let i = 0; i < 4; i++) {
      const a = slashA + (i < 2 ? 0 : Math.PI) + (rand() - 0.5) * 0.55;
      const sp = 640 + rand() * 520;
      this.jets.add({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        len: 56 + rand() * 90,
        r: 3 + rand() * 4,
        life: 0.2 + rand() * 0.16, maxLife: 0.36,
        color: rand() < 0.5 ? light : color,
        update(dt) {
          this.vy += GRAV * 0.5 * dt;
          this.x += this.vx * dt;
          this.y += this.vy * dt;
          this.len *= 0.955;
        },
        render(g) {
          const k = this.life / this.maxLife;
          g.globalAlpha = Math.min(1, k * 1.4);
          g.strokeStyle = this.color;
          g.lineCap = 'round';
          g.lineWidth = this.r * (0.5 + k);
          const vl = Math.hypot(this.vx, this.vy) || 1;
          g.beginPath();
          g.moveTo(this.x, this.y);
          g.lineTo(this.x - (this.vx / vl) * this.len, this.y - (this.vy / vl) * this.len);
          g.stroke();
          g.globalAlpha = 1;
        },
      });
    }

    /* 3) fine aerosol mist */
    for (let i = 0; i < 16; i++) {
      const a = baseA + (rand() - 0.5) * 3.4;
      const sp = 70 + rand() * 300;
      this.mist.add({
        x: x + (rand() - 0.5) * 18, y: y + (rand() - 0.5) * 18,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        r: 1.4 + rand() * 2.6,
        life: 0.3 + rand() * 0.35, maxLife: 0.65,
        color,
        update(dt) {
          this.vy += GRAV * 0.55 * dt;
          this.vx *= 0.97;
          this.x += this.vx * dt;
          this.y += this.vy * dt;
        },
        render(g) {
          const k = this.life / this.maxLife;
          g.globalAlpha = k * 0.7;
          g.fillStyle = this.color;
          g.beginPath(); g.arc(this.x, this.y, this.r, 0, Math.PI * 2); g.fill();
          g.globalAlpha = 1;
        },
      });
    }

    /* 4) crown splash blob at the cut point */
    this.splashes.add({
      x, y, color, life: 0.5, maxLife: 0.5,
      rot: rand() * Math.PI * 2,
      seed: (rand() * 1e9) | 0,
      render(g) {
        const k = this.life / this.maxLife;
        const s = 1.35 - k * 0.55;      // expands then fades
        g.save();
        g.translate(this.x, this.y);
        g.rotate(this.rot);
        g.globalAlpha = Math.min(1, k * 1.6);
        g.fillStyle = this.color;
        g.beginPath();
        const R = 78 * s;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const spike = i % 2 ? 1.24 : 0.66;
          const rr = R * spike * (0.8 + 0.2 * Math.sin(this.seed % 89 + i * 2.1));
          const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.84;
          if (i === 0) g.moveTo(px, py);
          else g.quadraticCurveTo(Math.cos(a - 0.22) * rr * 1.22, Math.sin(a - 0.22) * rr * 1.04, px, py);
        }
        g.closePath();
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.42)';
        g.beginPath(); g.arc(0, 0, R * 0.32, 0, Math.PI * 2); g.fill();
        g.restore();
        g.globalAlpha = 1;
      },
    });

    /* 5) splat decals that stick, slide a little, then dry away */
    const nDecals = 3 + ((rand() * 2) | 0);
    for (let i = 0; i < nDecals; i++) {
      const a = rand() * Math.PI * 2;
      const d = 26 + rand() * 78;
      this.decals.add({
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d * 0.7,
        r: 9 + rand() * 19,
        squash: 0.55 + rand() * 0.35,
        rot: slashA + (rand() - 0.5) * 0.9,
        seed: (rand() * 1e9) | 0,
        slide: 14 + rand() * 26,
        life: 1.1 + rand() * 0.7, maxLife: 1.8,
        color,
        update(dt) {
          this.y += this.slide * dt;
          this.slide *= 0.985;
        },
        render(g) {
          const k = this.life / this.maxLife;
          const fade = Math.min(1, k * 2.4);   // fade only near the end
          g.save();
          g.translate(this.x, this.y);
          g.rotate(this.rot);
          g.scale(1, this.squash);
          g.globalAlpha = 0.82 * fade;
          g.fillStyle = this.color;
          splatPath(g, this.r, this.seed);
          g.fill();
          // satellite droplets around the splat
          const r2 = rng(this.seed ^ 0x9e37);
          for (let s = 0; s < 4; s++) {
            const sa = r2() * Math.PI * 2;
            const sd = this.r * (1.12 + r2() * 0.9);
            g.beginPath();
            g.arc(Math.cos(sa) * sd, Math.sin(sa) * sd, this.r * (0.1 + r2() * 0.16), 0, Math.PI * 2);
            g.fill();
          }
          g.restore();
          g.globalAlpha = 1;
        },
      });
    }
  }

  update(dt) {
    this.decals.update(dt);
    this.splashes.update(dt);
    this.mist.update(dt);
    this.drops.update(dt);
    this.jets.update(dt);
  }
  render(g) {
    this.decals.render(g);
    this.splashes.render(g);
    this.mist.render(g);
    this.drops.render(g);
    this.jets.render(g);
  }
  clear() {
    this.decals.clear();
    this.splashes.clear();
    this.mist.clear();
    this.drops.clear();
    this.jets.clear();
  }
}

/* ---------------- explosion ---------------- */

export class ExplosionSystem {
  constructor() { this.parts = new Pool(); this.flash = 0; this.shake = 0; }
  boom(x, y) {
    const rand = Math.random;
    this.flash = 0.85;
    this.shake = 26;
    for (let i = 0; i < 26; i++) {
      const a = rand() * Math.PI * 2;
      const sp = 240 + rand() * 880;
      this.parts.add({
        kind: 'fire', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
        r: 20 + rand() * 42,
        life: 0.45 + rand() * 0.5, maxLife: 0.9,
        update(dt) { this.x += this.vx * dt; this.y += this.vy * dt; this.vy -= 60 * dt; },
        render(g) {
          const k = this.life / this.maxLife;
          const gr = g.createRadialGradient(this.x, this.y, 1, this.x, this.y, this.r * (1.6 - k * 0.6));
          gr.addColorStop(0, `rgba(255,255,220,${0.95 * k})`);
          gr.addColorStop(0.4, `rgba(255,170,40,${0.85 * k})`);
          gr.addColorStop(1, 'rgba(200,40,10,0)');
          g.fillStyle = gr;
          g.beginPath(); g.arc(this.x, this.y, this.r * (1.6 - k * 0.6), 0, Math.PI * 2); g.fill();
        },
      });
    }
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2;
      const sp = 120 + rand() * 320;
      this.parts.add({
        kind: 'smoke', x: x + (rand() - 0.5) * 40, y: y + (rand() - 0.5) * 40,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        r: 26 + rand() * 40,
        life: 0.9 + rand() * 0.7, maxLife: 1.6,
        update(dt) { this.x += this.vx * dt; this.y += this.vy * dt; this.vx *= 0.98; this.vy = this.vy * 0.98 - 30 * dt; },
        render(g) {
          const k = this.life / this.maxLife;
          g.globalAlpha = 0.35 * k;
          g.fillStyle = '#3a3a3a';
          g.beginPath(); g.arc(this.x, this.y, this.r * (1.7 - k), 0, Math.PI * 2); g.fill();
          g.globalAlpha = 1;
        },
      });
    }
    for (let i = 0; i < 22; i++) {
      const a = rand() * Math.PI * 2;
      const sp = 500 + rand() * 900;
      this.parts.add({
        kind: 'spark', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        r: 3 + rand() * 5,
        life: 0.35 + rand() * 0.4, maxLife: 0.75,
        update(dt) { this.vy += GRAV * dt; this.x += this.vx * dt; this.y += this.vy * dt; },
        render(g) {
          const k = this.life / this.maxLife;
          g.strokeStyle = `rgba(255,${180 + 60 * k | 0},60,${k})`;
          g.lineWidth = this.r;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(this.x, this.y);
          g.lineTo(this.x - this.vx * 0.03, this.y - this.vy * 0.03);
          g.stroke();
        },
      });
    }
    // shockwave ring
    this.parts.add({
      kind: 'ring', x, y, r: 30, life: 0.5, maxLife: 0.5,
      render(g) {
        const k = 1 - this.life / this.maxLife;
        g.strokeStyle = `rgba(255,255,255,${(1 - k) * 0.9})`;
        g.lineWidth = 26 * (1 - k) + 4;
        g.beginPath(); g.arc(this.x, this.y, this.r + k * 420, 0, Math.PI * 2); g.stroke();
      },
    });
  }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.shake = Math.max(0, this.shake - dt * 60);
    this.parts.update(dt);
  }
  render(g) { this.parts.render(g); }
  clear() { this.parts.clear(); this.flash = 0; this.shake = 0; }
}

/* ---------------- blade trail ---------------- */

export class BladeTrail {
  constructor(life = 0.14, width = 30) {
    this.life = life;
    this.width = width;
    this.points = []; // {x, y, t}
  }

  move(x, y, now) {
    this.points.push({ x, y, t: now, w: this.width });
    while (this.points.length > 26) this.points.shift();
  }

  update(now) {
    this.points = this.points.filter((p) => now - p.t < this.life);
  }

  render(g, now = 0) {
    const pts = this.points;
    if (pts.length < 2) return;
    // build tapered ribbon: width shrinks toward the tail
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[Math.min(i + 1, pts.length - 1)];
      const o = pts[Math.max(i - 1, 0)];
      let dx = q.x - o.x, dy = q.y - o.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const age = (now - p.t) / this.life;         // 0 fresh .. 1 old
      const w = p.w * (1 - age * 0.9) * (0.25 + 0.75 * (i / pts.length));
      left.push([p.x - dy * w, p.y + dx * w]);
      right.push([p.x + dy * w, p.y - dx * w]);
    }
    g.save();
    // soft glow pass
    g.globalCompositeOperation = 'lighter';
    for (const [color, wmul, blur] of [
      ['rgba(180,230,255,0.35)', 1.7, 18],
      ['rgba(255,255,255,0.95)', 1.0, 0],
    ]) {
      g.beginPath();
      g.moveTo(left[0][0], left[0][1]);
      for (let i = 1; i < left.length; i++) g.lineTo(left[i][0], left[i][1]);
      for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
      g.closePath();
      g.fillStyle = color;
      if (blur) { g.shadowColor = 'rgba(200,240,255,0.9)'; g.shadowBlur = blur; }
      g.fill();
      g.shadowBlur = 0;
    }
    g.restore();
  }

  reset() { this.points = []; }
}

/* ---------------- popups / banners ---------------- */

export class PopupSystem {
  constructor() { this.items = new Pool(); }

  score(x, y, text, color = '#ffffff') {
    this.items.add({
      x, y, vy: -220, life: 0.8, maxLife: 0.8, text, color, size: 52,
      update(dt) { this.y += this.vy * dt; this.vy *= 0.94; },
      render(g) {
        const k = this.life / this.maxLife;
        g.save();
        g.globalAlpha = Math.min(1, k * 2);
        g.font = `900 ${this.size}px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif`;
        g.textAlign = 'center';
        g.lineJoin = 'round';
        g.strokeStyle = 'rgba(40,20,0,0.85)';
        g.lineWidth = 10;
        g.strokeText(this.text, this.x, this.y);
        g.fillStyle = this.color;
        g.fillText(this.text, this.x, this.y);
        g.restore();
      },
    });
  }

  combo(x, y, n) {
    this.items.add({
      x, y, life: 1.15, maxLife: 1.15, n,
      born: performance.now() / 1000,
      render(g) {
        const age = (performance.now() / 1000) - this.born;
        const pop = Math.min(1, age * 5);
        const k = this.life / this.maxLife;
        const s = 0.5 + pop * 0.6 * (1 + Math.sin(age * 9) * 0.04 * (1 - age));
        g.save();
        g.translate(this.x, this.y - age * 60);
        g.scale(s, s);
        g.globalAlpha = Math.min(1, k * 1.8);
        g.rotate(Math.sin(age * 4) * 0.03);
        g.font = `900 88px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif`;
        g.textAlign = 'center';
        g.lineJoin = 'round';
        g.strokeStyle = '#7a2c00';
        g.lineWidth = 16;
        g.strokeText(`COMBO x${this.n}`, 0, 0);
        const gr = g.createLinearGradient(0, -70, 0, 20);
        gr.addColorStop(0, '#fff7ae');
        gr.addColorStop(1, '#ffb400');
        g.fillStyle = gr;
        g.fillText(`COMBO x${this.n}`, 0, 0);
        g.restore();
      },
    });
  }

  heartLost(x, y) {
    const color = '#ff4d6b';
    this.items.add({
      x, y, life: 1.0, maxLife: 1.0,
      render(g) {
        const k = this.life / this.maxLife;
        g.save();
        g.translate(this.x, this.y - (1 - k) * 90);
        g.scale(1 + (1 - k) * 0.5, 1 + (1 - k) * 0.5);
        g.globalAlpha = k;
        drawHeartShape(g, 0, 0, 34, color, '#b3123a');
        // crack
        g.strokeStyle = 'rgba(255,255,255,0.9)';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(0, -22);
        g.lineTo(-7, -6);
        g.lineTo(6, 2);
        g.lineTo(-3, 18);
        g.stroke();
        g.restore();
      },
    });
    // shards
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 160 + Math.random() * 300;
      this.items.add({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
        r: 4 + Math.random() * 7, life: 0.7, maxLife: 0.7, color,
        update(dt) { this.vy += GRAV * 0.7 * dt; this.x += this.vx * dt; this.y += this.vy * dt; },
        render(g) {
          const k = this.life / this.maxLife;
          g.globalAlpha = k;
          g.fillStyle = this.color;
          g.beginPath(); g.arc(this.x, this.y, this.r, 0, Math.PI * 2); g.fill();
          g.globalAlpha = 1;
        },
      });
    }
  }

  update(dt) { this.items.update(dt); }
  render(g) { this.items.render(g); }
  clear() { this.items.clear(); }
}

/** Heart glyph used by HUD & popups. */
export function drawHeartShape(g, x, y, s, main = '#ff5470', dark = '#c22b4a') {
  g.save();
  g.translate(x, y);
  g.scale(s / 34, s / 34);
  g.beginPath();
  g.moveTo(0, 22);
  g.bezierCurveTo(-34, 2, -26, -24, -2, -12);
  g.bezierCurveTo(0, -13, 1, -14, 2, -12);
  g.bezierCurveTo(26, -24, 34, 2, 0, 22);
  g.closePath();
  const gr = g.createRadialGradient(-6, -8, 2, 0, 0, 34);
  gr.addColorStop(0, '#ffb1c1');
  gr.addColorStop(0.45, main);
  gr.addColorStop(1, dark);
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = dark;
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.ellipse(-10, -7, 6, 4, -0.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
