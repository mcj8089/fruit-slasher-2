/**
 * ui-art.js — canvas skin for all in-game UI: wooden HUD signs, juicy
 * buttons, the FRUIT SLASHER logo plate, alarm-clock & fruit-basket icons,
 * and the tutorial's cartoon pointer hand.
 */
import { roundRectPath, cartoonText, drawLeaf, polar, rng } from './helpers.js';

const FONT = '"Arial Rounded MT Bold", "Microsoft YaHei", "PingFang SC", sans-serif';

/* ---------- wooden HUD sign ---------- */
export function drawWoodSign(g, x, y, w, h, { plank = true } = {}) {
  g.save();
  g.translate(x, y);
  // drop shadow
  g.fillStyle = 'rgba(20,40,10,0.35)';
  roundRectPath(g, 4, 8, w, h, 26);
  g.fill();
  // board
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#59b42c');
  gr.addColorStop(0.5, '#3f9420');
  gr.addColorStop(1, '#2c7115');
  g.fillStyle = gr;
  roundRectPath(g, 0, 0, w, h, 26);
  g.fill();
  g.strokeStyle = '#1e5c12';
  g.lineWidth = 7;
  g.stroke();
  // inner highlight
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = 4;
  roundRectPath(g, 8, 8, w - 16, h - 16, 20);
  g.stroke();
  if (plank) {
    g.strokeStyle = 'rgba(20,60,8,0.35)';
    g.lineWidth = 3;
    for (const k of [0.33, 0.66]) {
      g.beginPath();
      g.moveTo(14, h * k);
      g.lineTo(w - 14, h * k);
      g.stroke();
    }
  }
  g.restore();
}

/** Icon well (round wooden circle) used inside signs & buttons. */
export function drawIconWell(g, x, y, r, bg = '#fdf3d7') {
  g.save();
  g.translate(x, y);
  const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(1, bg);
  g.fillStyle = gr;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#8a5a2b';
  g.lineWidth = 6;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, r - 5, Math.PI * 0.9, Math.PI * 1.6); g.stroke();
  g.restore();
}

/* ---------- alarm clock icon ---------- */
export function drawClockIcon(g, x, y, r) {
  g.save();
  g.translate(x, y);
  // bells
  g.fillStyle = '#d3222a';
  g.beginPath(); g.arc(-r * 0.55, -r * 0.75, r * 0.3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(r * 0.55, -r * 0.75, r * 0.3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#8f1410';
  g.lineWidth = r * 0.08;
  g.beginPath(); g.moveTo(-r * 0.5, -r * 1.05); g.lineTo(-r * 0.2, -r * 0.82); g.stroke();
  // legs
  g.strokeStyle = '#8f1410';
  g.lineWidth = r * 0.12;
  g.beginPath();
  g.moveTo(-r * 0.6, r * 0.75); g.lineTo(-r * 0.85, r * 1.05);
  g.moveTo(r * 0.6, r * 0.75); g.lineTo(r * 0.85, r * 1.05);
  g.stroke();
  // body
  const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.15, 0, 0, r * 1.05);
  gr.addColorStop(0, '#ff7d64');
  gr.addColorStop(0.5, '#e3352b');
  gr.addColorStop(1, '#a51d14');
  g.fillStyle = gr;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#8f1410';
  g.lineWidth = r * 0.1;
  g.stroke();
  // face
  g.fillStyle = '#fdf3d7';
  g.beginPath(); g.arc(0, 0, r * 0.72, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#5d3617';
  g.lineWidth = r * 0.06;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
    g.lineTo(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54);
    g.stroke();
  }
  // hands
  g.strokeStyle = '#333';
  g.lineCap = 'round';
  g.lineWidth = r * 0.09;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 0.42); g.stroke();
  g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 0.3, -r * 0.12); g.stroke();
  g.fillStyle = '#333';
  g.beginPath(); g.arc(0, 0, r * 0.07, 0, Math.PI * 2); g.fill();
  g.restore();
}

/* ---------- fruit basket icon ---------- */
export function drawBasketIcon(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  // fruits peeking out
  const fruit = (fx, fy, fr, c1, c2) => {
    const gr = g.createRadialGradient(fx - fr * 0.3, fy - fr * 0.3, fr * 0.15, fx, fy, fr);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr;
    g.beginPath(); g.arc(fx, fy, fr, 0, Math.PI * 2); g.fill();
  };
  fruit(-22, -34, 20, '#ff8d8d', '#d3222a');
  fruit(20, -36, 19, '#ffe680', '#f3a712');
  fruit(-1, -44, 18, '#d2ff9e', '#67c11e');
  // basket body
  const bg = g.createLinearGradient(0, -20, 0, 42);
  bg.addColorStop(0, '#c98a4b');
  bg.addColorStop(1, '#8a5a2b');
  g.fillStyle = bg;
  g.beginPath();
  g.moveTo(-46, -18);
  g.quadraticCurveTo(-40, 40, 0, 42);
  g.quadraticCurveTo(40, 40, 46, -18);
  g.closePath();
  g.fill();
  g.strokeStyle = '#5d3617';
  g.lineWidth = 6;
  g.stroke();
  // weave lines
  g.strokeStyle = 'rgba(93,54,23,0.55)';
  g.lineWidth = 4;
  for (const k of [-0.25, 0.15]) {
    g.beginPath();
    g.moveTo(-44 + Math.abs(k) * 8, -18 + 60 * (k + 0.4));
    g.quadraticCurveTo(0, -8 + 60 * (k + 0.4), 44 - Math.abs(k) * 8, -18 + 60 * (k + 0.4));
    g.stroke();
  }
  for (const vx of [-22, 0, 22]) {
    g.beginPath();
    g.moveTo(vx * 0.9, -16);
    g.quadraticCurveTo(vx, 16, vx * 0.8, 40);
    g.stroke();
  }
  // handle
  g.strokeStyle = '#8a5a2b';
  g.lineWidth = 9;
  g.beginPath();
  g.arc(0, -18, 34, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
  g.restore();
}

/* ---------- pause icon ---------- */
export function drawPauseIcon(g, x, y, s, color = '#fff') {
  g.save();
  g.translate(x, y);
  g.fillStyle = color;
  roundRectPath(g, -s * 0.32, -s * 0.5, s * 0.24, s, s * 0.1);
  g.fill();
  roundRectPath(g, s * 0.08, -s * 0.5, s * 0.24, s, s * 0.1);
  g.fill();
  g.restore();
}

/* ---------- round wooden button ---------- */
/**
 * state: 'idle' | 'hover' | 'down' | 'disabled'
 */
export function drawRoundButton(g, cx, cy, r, label, state = 'idle', opts = {}) {
  const palette = opts.color || ['#ffb400', '#ff8a00', '#c85f00', '#7a3a00'];
  const press = state === 'down' ? 6 : 0;
  g.save();
  g.translate(cx, cy + press);
  // base shadow
  g.fillStyle = 'rgba(20,40,10,0.4)';
  g.beginPath(); g.ellipse(0, r * 0.16 + 8 - press, r * 0.95, r * 0.5, 0, 0, Math.PI * 2); g.fill();
  // 3D side
  g.fillStyle = palette[3];
  g.beginPath(); g.arc(0, r * 0.12, r, 0, Math.PI * 2); g.fill();
  // top
  const gr = g.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  gr.addColorStop(0, palette[0]);
  gr.addColorStop(0.6, palette[1]);
  gr.addColorStop(1, palette[2]);
  g.fillStyle = gr;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  // rim
  g.strokeStyle = palette[3];
  g.lineWidth = Math.max(4, r * 0.09);
  g.stroke();
  // gloss
  g.save();
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.ellipse(0, -r * 0.55, r * 0.75, r * 0.38, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  if (label) {
    cartoonText(g, label, 0, r * 0.34, r * 0.62, {
      fill: '#fff', stroke: palette[3], shadow: null,
      grad: [[0, '#ffffff'], [0.5, palette[0]], [1, '#ffe9b0']],
    });
  }
  g.restore();
}

/* ---------- logo plate ---------- */
export function drawLogo(g, cx, cy, scale, t = 0) {
  g.save();
  g.translate(cx, cy);
  g.scale(scale, scale);
  const bob = Math.sin(t * 1.6) * 6;
  g.translate(0, bob);
  g.rotate(-0.03 + Math.sin(t * 1.1) * 0.012);

  // backing board: crossed wooden planks
  g.save();
  g.translate(0, 26);
  const plank = (rot) => {
    g.save();
    g.rotate(rot);
    g.fillStyle = 'rgba(20,40,10,0.35)';
    roundRectPath(g, -330, -46 + 6, 660, 92, 24);
    g.fill();
    const gr = g.createLinearGradient(0, -46, 0, 46);
    gr.addColorStop(0, '#d99a52');
    gr.addColorStop(0.5, '#b97a37');
    gr.addColorStop(1, '#8a5a2b');
    g.fillStyle = gr;
    roundRectPath(g, -330, -46, 660, 92, 24);
    g.fill();
    g.strokeStyle = '#5d3617';
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = 'rgba(93,54,23,0.4)';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(-310, 0); g.lineTo(310, 0); g.stroke();
    g.restore();
  };
  plank(0.05);
  plank(-0.04);
  g.restore();

  // title with leafy garnish
  cartoonText(g, 'FRUIT', 0, -18, 96, {
    grad: [[0, '#fff7ae'], [0.55, '#ffd23e'], [1, '#ff9d1b']],
    stroke: '#5c2486',
  });
  cartoonText(g, 'SLASHER', 0, 74, 96, {
    grad: [[0, '#ffffff'], [0.55, '#ffd23e'], [1, '#ff8a00']],
    stroke: '#a5122a',
  });
  // flying leaf accents
  drawLeaf(g, -318, -34, 46, -0.7 + Math.sin(t * 2) * 0.08, '#63b92e', '#3f8f1d');
  drawLeaf(g, 318, 44, 46, 2.4 + Math.sin(t * 2 + 1) * 0.08, '#63b92e', '#3f8f1d', true);
  g.restore();
}

/* ---------- tutorial hand ---------- */
/**
 * Cartoon pointer hand with a puffy glove + sleeve, optional press ring.
 * press: 0..1 (1 = fingertip pressed down)
 */
export function drawHand(g, x, y, press = 0, t = 0) {
  const s = 1 - press * 0.06;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  // press ripple
  if (press > 0.05) {
    const k = press;
    g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k) * k * 4})`;
    g.lineWidth = 8;
    g.beginPath(); g.arc(0, 0, 26 + k * 40, 0, Math.PI * 2); g.stroke();
  }
  // sleeve
  g.save();
  g.rotate(0.6);
  const gr = g.createLinearGradient(30, -30, 90, 40);
  gr.addColorStop(0, '#5da62c');
  gr.addColorStop(1, '#3f7d1d');
  g.fillStyle = gr;
  roundRectPath(g, 26, -34, 92, 68, 26);
  g.fill();
  g.strokeStyle = '#2c5c12';
  g.lineWidth = 6;
  g.stroke();
  g.restore();
  // glove: palm + pointing finger
  const glove = g.createRadialGradient(-8, -8, 4, 0, 0, 46);
  glove.addColorStop(0, '#ffffff');
  glove.addColorStop(1, '#dfe6ee');
  g.fillStyle = glove;
  g.strokeStyle = '#9aa7b5';
  g.lineWidth = 5;
  g.lineJoin = 'round';
  g.beginPath();
  // fingertip start
  g.moveTo(-30, -6);
  g.quadraticCurveTo(-34, -22, -18, -26);
  g.quadraticCurveTo(-6, -30, 2, -22);           // knuckle of index
  g.lineTo(16, -34);                              // index finger up
  g.quadraticCurveTo(24, -40, 30, -32);
  g.quadraticCurveTo(34, -26, 28, -18);
  g.lineTo(14, -4);
  g.quadraticCurveTo(30, 4, 26, 14);
  g.quadraticCurveTo(22, 26, 6, 26);
  g.quadraticCurveTo(-14, 28, -24, 16);
  g.closePath();
  g.fill();
  g.stroke();
  // finger pad line
  g.strokeStyle = 'rgba(150,165,180,0.6)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(4, -20);
  g.quadraticCurveTo(14, -30, 24, -30);
  g.stroke();
  // cuff
  g.fillStyle = '#3f7d1d';
  g.save();
  g.rotate(0.6);
  roundRectPath(g, 22, -36, 18, 72, 8);
  g.fill();
  g.restore();
  g.restore();
}

/* ---------- confetti burst (for new record) ---------- */
export function spawnConfetti(sys, x, y) {
  const colors = ['#ff5470', '#ffd23e', '#63b92e', '#4aa3ff', '#c96bff', '#ff8a00'];
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 300 + Math.random() * 700;
    sys.add({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 300,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
      w: 10 + Math.random() * 12, h: 6 + Math.random() * 8,
      color: colors[(Math.random() * colors.length) | 0],
      life: 1.6 + Math.random() * 0.8, maxLife: 2.4,
      update(dt) {
        this.vy += 900 * dt;
        this.vx *= 0.99;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.rot += this.vr * dt;
      },
      render(g) {
        const k = Math.min(1, this.life / 0.6);
        g.save();
        g.globalAlpha = k;
        g.translate(this.x, this.y);
        g.rotate(this.rot);
        g.fillStyle = this.color;
        // fluttering strip
        g.fillRect(-this.w / 2, -this.h / 2 * Math.abs(Math.sin(this.rot * 2)), this.w, this.h);
        g.restore();
      },
    });
  }
}

export { FONT };
