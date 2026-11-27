/**
 * background.js — dynamic orchard scene, painted in the style of the
 * original jungle stage: framing trees left/right, rolling green hills,
 * bright sky. Everything is layered and ALIVE: rotating sun rays, drifting
 * clouds, flying birds, swaying grass, butterflies and drifting leaves.
 * Static layers are pre-rendered to offscreen canvases for 60fps.
 */
import { rng, drawLeaf, polar } from './helpers.js';

const W = 1920, H = 1080;

export class Background {
  constructor() {
    this.t = 0;
    this.layers = null;
    this.clouds = [];
    this.birds = [];
    this.leaves = [];
    this.butterflies = [];
    this.grassTufts = [];
    this._buildDynamics();
  }

  _buildDynamics() {
    const rand = rng(20261023);
    // clouds
    for (let i = 0; i < 5; i++) {
      this.clouds.push({
        x: rand() * W, y: 90 + rand() * 200,
        s: 0.55 + rand() * 0.8, v: 8 + rand() * 14,
        puffs: Array.from({ length: 4 + ((rand() * 3) | 0) }, () => ({
          dx: (rand() - 0.5) * 190, dy: (rand() - 0.5) * 46, r: 44 + rand() * 52,
        })),
      });
    }
    // birds (small cartoon fliers crossing the sky)
    for (let i = 0; i < 3; i++) {
      this.birds.push({
        x: -100 - rand() * 900, y: 130 + rand() * 220,
        v: 55 + rand() * 45, s: 0.7 + rand() * 0.6, ph: rand() * 6,
      });
    }
    // drifting leaves
    for (let i = 0; i < 9; i++) {
      this.leaves.push({
        x: rand() * W, y: rand() * H * 0.7, rot: rand() * 6,
        vr: (rand() - 0.5) * 1.6, sway: rand() * 6.28,
        v: 26 + rand() * 30, s: 0.8 + rand() * 0.9,
        hue: rand() < 0.5 ? ['#7ecb3f', '#5da62c'] : ['#ffd23e', '#e0a021'],
      });
    }
    // butterflies
    for (let i = 0; i < 3; i++) {
      this.butterflies.push({
        cx: 300 + rand() * (W - 600), cy: 420 + rand() * 300,
        rx: 130 + rand() * 220, ry: 60 + rand() * 90,
        ph: rand() * 6.28, sp: 0.5 + rand() * 0.5, flap: rand() * 6.28,
        color: ['#ff8ac2', '#8ac6ff', '#ffd23e'][i % 3],
      });
    }
    // foreground grass tufts
    for (let i = 0; i < 26; i++) {
      this.grassTufts.push({
        x: rand() * W, y: H - 26 - rand() * 66,
        n: 3 + ((rand() * 3) | 0), s: 0.8 + rand() * 1.1, ph: rand() * 6.28,
        col: rand() < 0.5 ? '#49a01f' : '#63b92e',
      });
    }
  }

  /** Pre-render the static scenery into offscreen canvases. */
  _bake() {
    const mk = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      return [c, c.getContext('2d')];
    };

    // ---- sky + hills (static) ----
    const [sky, g] = mk(W, H);
    const grad = g.createLinearGradient(0, 0, 0, H * 0.8);
    grad.addColorStop(0, '#7fd4f5');
    grad.addColorStop(0.5, '#b8e9fb');
    grad.addColorStop(1, '#e8fbe8');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // distant mountain (like the original's peak)
    g.save();
    g.fillStyle = '#bfe3b4';
    g.beginPath();
    g.moveTo(W * 0.18, H * 0.62);
    g.quadraticCurveTo(W * 0.34, H * 0.2, W * 0.46, H * 0.62);
    g.closePath();
    g.fill();
    g.fillStyle = '#a9d69d';
    g.beginPath();
    g.moveTo(W * 0.40, H * 0.62);
    g.quadraticCurveTo(W * 0.56, H * 0.3, W * 0.70, H * 0.62);
    g.closePath();
    g.fill();
    // snow cap hint
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.beginPath();
    g.moveTo(W * 0.315, H * 0.315);
    g.quadraticCurveTo(W * 0.345, H * 0.24, W * 0.375, H * 0.318);
    g.quadraticCurveTo(W * 0.345, H * 0.30, W * 0.315, H * 0.315);
    g.fill();
    g.restore();

    // rolling hills
    const hill = (yBase, amp, w1, col1, col2, seed) => {
      const rand = rng(seed);
      g.beginPath();
      g.moveTo(0, H);
      g.lineTo(0, yBase);
      const seg = 6;
      for (let i = 1; i <= seg; i++) {
        const x = (i / seg) * W;
        const cx1 = ((i - 0.6) / seg) * W, cx2 = ((i - 0.25) / seg) * W;
        const y = yBase - amp * (0.5 + rand() * 0.7);
        g.bezierCurveTo(cx1, y, cx2, y, x, yBase - amp * 0.2 * rand());
      }
      g.lineTo(W, H);
      g.closePath();
      const gr = g.createLinearGradient(0, yBase - amp, 0, H);
      gr.addColorStop(0, col1);
      gr.addColorStop(1, col2);
      g.fillStyle = gr;
      g.fill();
    };
    hill(H * 0.62, 90, 0, '#9fd477', '#7cb955', 11);
    hill(H * 0.72, 80, 0, '#8ac760', '#63a83e', 22);
    hill(H * 0.84, 70, 0, '#79bd4b', '#4f9a30', 33);

    // meadow floor
    const meadow = g.createLinearGradient(0, H * 0.82, 0, H);
    meadow.addColorStop(0, '#67b639');
    meadow.addColorStop(1, '#3f8c22');
    g.fillStyle = meadow;
    g.fillRect(0, H * 0.86, W, H * 0.14);

    // scattered meadow spots (like original's light patches)
    const rand2 = rng(77);
    for (let i = 0; i < 26; i++) {
      const x = rand2() * W, y = H * 0.87 + rand2() * H * 0.12;
      const rx = 26 + rand2() * 70, ry = rx * 0.32;
      g.fillStyle = rand2() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(30,80,10,0.10)';
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
    }

    // ---- framing trees (left & right, like the original stage) ----
    const bakeTree = (side) => {
      const [tc, t] = mk(W, H);
      const dir = side === 'left' ? 1 : -1;
      const bx = side === 'left' ? 150 : W - 150;

      const drawTrunk = (x0, y0, w0, h0, lean) => {
        t.save();
        t.translate(x0, y0);
        // trunk body — thick at base, tapering, with bark grooves
        const grad = t.createLinearGradient(-w0, 0, w0, 0);
        grad.addColorStop(0, '#5a3a1a');
        grad.addColorStop(0.4, '#8a5a2b');
        grad.addColorStop(0.65, '#a86e38');
        grad.addColorStop(1, '#6b4520');
        t.fillStyle = grad;
        t.beginPath();
        t.moveTo(-w0, 0);
        t.bezierCurveTo(-w0 * 0.7 + lean * 0.3, -h0 * 0.4, -w0 * 0.45 + lean, -h0 * 0.75, -w0 * 0.35 + lean, -h0);
        t.lineTo(w0 * 0.35 + lean, -h0);
        t.bezierCurveTo(w0 * 0.45 + lean, -h0 * 0.75, w0 * 0.75 + lean * 0.4, -h0 * 0.4, w0, 0);
        t.closePath();
        t.fill();
        // bark grooves
        t.strokeStyle = 'rgba(60,36,14,0.5)';
        t.lineWidth = 6;
        for (const off of [-0.45, -0.1, 0.3]) {
          t.beginPath();
          t.moveTo(w0 * off, -h0 * 0.06);
          t.quadraticCurveTo(w0 * (off + lean * 0.001) + lean * 0.5, -h0 * 0.5, w0 * off * 0.55 + lean, -h0 * 0.94);
          t.stroke();
        }
        // moss patches
        t.fillStyle = 'rgba(110,170,60,0.35)';
        t.beginPath(); t.ellipse(-w0 * 0.5, -h0 * 0.3, w0 * 0.24, h0 * 0.05, -0.3, 0, Math.PI * 2); t.fill();
        t.beginPath(); t.ellipse(w0 * 0.4, -h0 * 0.55, w0 * 0.2, h0 * 0.04, 0.4, 0, Math.PI * 2); t.fill();
        t.restore();
      };

      // main trunks
      drawTrunk(bx, H * 1.02, 120, H * 0.86, dir * 60);
      drawTrunk(bx + dir * 165, H * 1.02, 78, H * 0.62, dir * 95);
      drawTrunk(bx - dir * 40, H * 1.02, 62, H * 0.5, dir * 130);

      // branches reaching inward
      t.strokeStyle = '#7a4e24';
      t.lineCap = 'round';
      const branch = (x, y, ang, len, wdt) => {
        const [ex, ey] = polar(x, y, len, ang);
        t.lineWidth = wdt;
        t.beginPath();
        t.moveTo(x, y);
        t.quadraticCurveTo((x + ex) / 2 + 20 * dir, (y + ey) / 2 - 40, ex, ey);
        t.stroke();
        return [ex, ey];
      };
      const tips = [];
      tips.push(branch(bx + dir * 40, H * 0.34, dir > 0 ? -0.5 : Math.PI + 0.5, 420, 34));
      tips.push(branch(bx + dir * 130, H * 0.52, dir > 0 ? -0.9 : Math.PI + 0.9, 380, 26));
      tips.push(branch(bx - dir * 20, H * 0.6, dir > 0 ? -1.3 : Math.PI + 1.3, 300, 22));

      // vine hanging from top
      t.strokeStyle = '#5d9c33';
      t.lineWidth = 9;
      for (const vx of [bx + dir * (250 + (side === 'left' ? 0 : 60)), bx - dir * 210]) {
        t.beginPath();
        t.moveTo(vx, 0);
        t.quadraticCurveTo(vx - 30, H * 0.2, vx + 15, H * 0.42);
        t.stroke();
        drawLeaf(t, vx + 15, H * 0.42, 46, Math.PI * 0.9, '#5da62c', '#437d1e');
        drawLeaf(t, vx - 10, H * 0.24, 40, Math.PI * 0.1, '#5da62c', '#437d1e', true, true);
      }

      // canopy — clustered foliage blobs across the top
      const canopy = (cx, cy, r, seed) => {
        const rand = rng(seed);
        for (let i = 0; i < 7; i++) {
          const a = rand() * Math.PI * 2;
          const rr = rand() * r * 0.6;
          const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.75;
          const pr = r * (0.5 + rand() * 0.5);
          const grad = t.createRadialGradient(px - pr * 0.3, py - pr * 0.4, pr * 0.15, px, py, pr);
          grad.addColorStop(0, '#79c545');
          grad.addColorStop(0.6, '#54a02c');
          grad.addColorStop(1, '#3c7d1e');
          t.fillStyle = grad;
          t.beginPath();
          // flower-like blob
          const N = 9;
          for (let k = 0; k <= N * 2; k++) {
            const ang = (k / (N * 2)) * Math.PI * 2;
            const rad = k % 2 === 0 ? pr : pr * 0.82;
            const fx = px + Math.cos(ang) * rad, fy = py + Math.sin(ang) * rad * 0.9;
            if (k === 0) t.moveTo(fx, fy);
            else t.quadraticCurveTo(
              px + Math.cos(ang - Math.PI / (N * 2)) * rad * 1.08,
              py + Math.sin(ang - Math.PI / (N * 2)) * rad * 0.95, fx, fy);
          }
          t.closePath();
          t.fill();
        }
      };
      if (side === 'left') {
        canopy(-60, 90, 330, 101);
        canopy(360, 40, 260, 102);
        canopy(150, 260, 210, 103);
      } else {
        canopy(W + 60, 90, 330, 201);
        canopy(W - 360, 40, 260, 202);
        canopy(W - 150, 260, 210, 203);
      }
      // leaf clusters near branch tips
      for (const [tx, ty] of tips) {
        for (let i = 0; i < 5; i++) {
          drawLeaf(t, tx + (rand2() - 0.5) * 90, ty + (rand2() - 0.5) * 60, 52 + rand2() * 30, rand2() * 6.28, '#63b92e', '#437d1e');
        }
      }
      return tc;
    };
    const treeL = bakeTree('left');
    const treeR = bakeTree('right');

    // ---- big foreground grass band (static base; blades sway at runtime) ----
    const [grass, gg] = mk(W, H);
    gg.fillStyle = '#4a9e27';
    gg.beginPath();
    gg.moveTo(0, H);
    gg.lineTo(0, H - 60);
    for (let x = 0; x <= W; x += 60) {
      gg.quadraticCurveTo(x + 30, H - 90 - ((x * 7) % 40), x + 60, H - 58 - ((x * 13) % 26));
    }
    gg.lineTo(W, H);
    gg.closePath();
    gg.fill();

    this.layers = { sky, treeL, treeR, grass };
  }

  update(dt) {
    this.t += dt;
    // move clouds / birds / leaves / butterflies
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > W + 260) c.x = -260;
    }
    for (const b of this.birds) {
      b.x += b.v * dt;
      b.ph += dt * 7;
      if (b.x > W + 120) { b.x = -140; b.y = 110 + Math.random() * 240; }
    }
    for (const l of this.leaves) {
      l.y += l.v * dt;
      l.x += Math.sin(this.t * 1.3 + l.sway) * 32 * dt;
      l.rot += l.vr * dt;
      if (l.y > H + 40) { l.y = -50; l.x = Math.random() * W; }
    }
    for (const b of this.butterflies) {
      b.ph += dt * b.sp;
      b.flap += dt * 9;
    }
  }

  render(g) {
    if (!this.layers) this._bake();
    const { sky, treeL, treeR, grass } = this.layers;

    // sun + rotating god rays
    g.save();
    const sunX = W * 0.5, sunY = 130;
    const glow = g.createRadialGradient(sunX, sunY, 30, sunX, sunY, 340);
    glow.addColorStop(0, 'rgba(255,246,190,0.95)');
    glow.addColorStop(0.4, 'rgba(255,240,170,0.35)');
    glow.addColorStop(1, 'rgba(255,240,170,0)');
    g.fillStyle = glow;
    g.fillRect(sunX - 360, sunY - 360, 720, 720);
    // rotating rays
    g.save();
    g.translate(sunX, sunY);
    g.rotate(this.t * 0.08);
    for (let i = 0; i < 12; i++) {
      g.rotate((Math.PI * 2) / 12);
      const len = 240 + 60 * Math.sin(this.t * 1.2 + i);
      const gr = g.createLinearGradient(0, 0, 0, -len);
      gr.addColorStop(0, 'rgba(255,248,200,0.5)');
      gr.addColorStop(1, 'rgba(255,248,200,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(-16, -34);
      g.lineTo(16, -34);
      g.lineTo(38, -len);
      g.lineTo(-38, -len);
      g.closePath();
      g.fill();
    }
    g.restore();
    // sun ball
    const sunGr = g.createRadialGradient(sunX - 12, sunY - 14, 8, sunX, sunY, 74);
    sunGr.addColorStop(0, '#fffbe0');
    sunGr.addColorStop(0.55, '#ffe66e');
    sunGr.addColorStop(1, '#ffc93c');
    g.fillStyle = sunGr;
    g.beginPath(); g.arc(sunX, sunY, 72, 0, Math.PI * 2); g.fill();
    g.restore();

    g.drawImage(sky, 0, 0);

    // clouds (behind framing trees)
    for (const c of this.clouds) this._cloud(g, c);

    // birds
    for (const b of this.birds) this._bird(g, b);

    g.drawImage(treeL, 0, 0);
    g.drawImage(treeR, 0, 0);

    // butterflies (in front of trees, behind grass)
    for (const b of this.butterflies) this._butterfly(g, b);

    // drifting leaves
    for (const l of this.leaves) {
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.rot);
      g.scale(l.s, l.s);
      drawLeaf(g, 0, 0, 34, 0, l.hue[0], l.hue[1]);
      g.restore();
    }

    g.drawImage(grass, 0, 0);

    // swaying grass tufts
    for (const tuft of this.grassTufts) this._tuft(g, tuft);
  }

  _cloud(g, c) {
    g.save();
    g.translate(c.x, c.y);
    g.scale(c.s, c.s);
    const puffs = c.puffs;
    g.fillStyle = 'rgba(255,255,255,0.92)';
    // shadow underside first
    g.fillStyle = 'rgba(180,215,235,0.65)';
    g.beginPath();
    for (const p of puffs) { g.moveTo(p.dx + p.r, p.dy + 12); g.arc(p.dx, p.dy + 12, p.r, 0, Math.PI * 2); }
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.beginPath();
    for (const p of puffs) { g.moveTo(p.dx + p.r, p.dy); g.arc(p.dx, p.dy, p.r, 0, Math.PI * 2); }
    g.fill();
    g.restore();
  }

  _bird(g, b) {
    g.save();
    g.translate(b.x, b.y);
    g.scale(b.s, b.s);
    const flap = Math.sin(b.ph) * 0.9;
    g.strokeStyle = '#3d3d3d';
    g.lineWidth = 7;
    g.lineCap = 'round';
    // two wings + body dot
    g.beginPath();
    g.moveTo(-2, 0);
    g.quadraticCurveTo(-20, -26 * flap - 6, -34, -30 * flap);
    g.moveTo(2, 0);
    g.quadraticCurveTo(20, -26 * flap - 6, 34, -30 * flap);
    g.stroke();
    g.fillStyle = '#3d3d3d';
    g.beginPath(); g.ellipse(0, 2, 7, 5, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  _butterfly(g, b) {
    const x = b.cx + Math.cos(b.ph) * b.rx;
    const y = b.cy + Math.sin(b.ph * 1.7) * b.ry;
    const flap = Math.abs(Math.sin(b.flap));
    g.save();
    g.translate(x, y);
    // face flight direction
    g.scale(Math.cos(b.ph) >= 0 ? 1 : -1, 1);
    const wing = (dirX) => {
      g.save();
      g.scale(dirX * (0.35 + 0.65 * flap), 1);
      g.fillStyle = b.color;
      g.beginPath();
      g.ellipse(12, -7, 13, 9, -0.4, 0, Math.PI * 2);
      g.ellipse(10, 6, 9, 6.5, 0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath();
      g.ellipse(13, -8, 4.5, 3, -0.4, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    wing(1); wing(-1);
    g.fillStyle = '#43302a';
    g.beginPath(); g.ellipse(0, 0, 3.4, 7, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#43302a';
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-1, -6); g.quadraticCurveTo(-4, -12, -7, -13); g.moveTo(1, -6); g.quadraticCurveTo(4, -12, 7, -13); g.stroke();
    g.restore();
  }

  _tuft(g, tuft) {
    g.save();
    g.translate(tuft.x, tuft.y);
    const s = tuft.s;
    for (let i = 0; i < tuft.n; i++) {
      const off = (i - (tuft.n - 1) / 2) * 16 * s;
      const sway = Math.sin(this.t * 1.8 + tuft.ph + i) * 0.16;
      g.save();
      g.translate(off, 0);
      g.rotate(sway + (i - (tuft.n - 1) / 2) * 0.12);
      g.scale(s, s);
      const h = 52 + ((i * 37) % 26);
      const grd = g.createLinearGradient(0, 0, 0, -h);
      grd.addColorStop(0, tuft.col);
      grd.addColorStop(1, '#7ecb3f');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(-7, 2);
      g.quadraticCurveTo(-9, -h * 0.55, 0, -h);
      g.quadraticCurveTo(9, -h * 0.5, 7, 2);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.restore();
  }
}

export default Background;
