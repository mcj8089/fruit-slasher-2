/**
 * fruits.js — premium semi-realistic procedural fruit art.
 * Nine fruits (matching the original set: red/green apple, orange, lemon,
 * pear, plum, cherry pair, strawberry, banana) plus the cartoon bomb.
 * Each fruit provides:
 *   drawWhole(g, r, t)  — full body: layered sphere shading, ambient occlusion,
 *                         rim light, skin texture (lenticels / pores / bloom /
 *                         achenes / freckles), natural blemishes, stems & leaves
 *   drawHalf(g, r, t)   — cut face with wet sheen, flesh gradients, seeds, pit
 *   juice               — splash + droplet colour
 * No plain-primitive拼凑 anywhere: bodies are bezier-drawn with layered
 * gradients, deterministic texture fields and per-fruit detail work.
 */
import { sphereGradient, glossHighlight, specularStreak, drawStem, drawLeaf, rimLight, bottomAO, speckleField, wetSheen, blobPath, rng } from './helpers.js';

/* ---------- shared path builders ---------- */

function applePath(g, r) {
  g.beginPath();
  g.moveTo(0, -r * 0.72);
  g.bezierCurveTo(-r * 0.28, -r * 1.06, -r * 1.06, -r * 0.86, -r * 1.0, -r * 0.1);
  g.bezierCurveTo(-r * 0.96, r * 0.52, -r * 0.56, r * 1.0, 0, r * 0.98);
  g.bezierCurveTo(r * 0.56, r * 1.0, r * 0.96, r * 0.52, r * 1.0, -r * 0.1);
  g.bezierCurveTo(r * 1.06, -r * 0.86, r * 0.28, -r * 1.06, 0, -r * 0.72);
  g.closePath();
}

function strawberryPath(g, r) {
  g.beginPath();
  g.moveTo(-r * 0.92, -r * 0.4);
  g.bezierCurveTo(-r * 0.98, -r * 0.86, r * 0.98, -r * 0.86, r * 0.92, -r * 0.4);
  g.bezierCurveTo(r * 0.86, r * 0.18, r * 0.34, r * 0.86, 0, r * 0.98);
  g.bezierCurveTo(-r * 0.34, r * 0.86, -r * 0.86, r * 0.18, -r * 0.92, -r * 0.4);
  g.closePath();
}

function pearPath(g, r) {
  g.beginPath();
  g.moveTo(0, -r * 0.98);
  g.bezierCurveTo(-r * 0.3, -r * 0.98, -r * 0.34, -r * 0.6, -r * 0.4, -r * 0.34);
  g.bezierCurveTo(-r * 0.5, r * 0.1, -r * 0.95, r * 0.2, -r * 0.88, r * 0.52);
  g.bezierCurveTo(-r * 0.78, r * 0.96, r * 0.78, r * 0.96, r * 0.88, r * 0.52);
  g.bezierCurveTo(r * 0.95, r * 0.2, r * 0.5, r * 0.1, r * 0.4, -r * 0.34);
  g.bezierCurveTo(r * 0.34, -r * 0.6, r * 0.3, -r * 0.98, 0, -r * 0.98);
  g.closePath();
}

function bananaPath(g, r) {
  // crescent: outer belly arc + inner arc (same centre), blunt cut tips
  g.beginPath();
  g.arc(0, -r * 0.62, r * 1.06, 0.42, Math.PI - 0.42);
  g.arc(0, -r * 0.62, r * 0.66, Math.PI - 0.42, 0.42, true);
  g.closePath();
}

/* ---------- per-fruit texture helpers ---------- */

function appleDimple(g, r) {
  g.save();
  const gr = g.createRadialGradient(0, -r * 0.72, 2, 0, -r * 0.6, r * 0.42);
  gr.addColorStop(0, 'rgba(70,16,8,0.42)');
  gr.addColorStop(1, 'rgba(70,16,8,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(0, -r * 0.68, r * 0.42, r * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function appleStripes(g, r, color, xs, widthMul = 1) {
  g.strokeStyle = color;
  g.lineWidth = r * 0.15 * widthMul;
  g.lineCap = 'round';
  for (const x of xs) {
    g.beginPath();
    g.moveTo(x * r, -r * 0.48);
    g.quadraticCurveTo(x * r * 1.32, 0, x * r * 0.72, r * 0.7);
    g.stroke();
  }
}

function appleSeeds(g, r) {
  for (const sx of [-1, 1]) {
    g.save();
    g.translate(sx * r * 0.17, 0);
    g.rotate(sx * 0.4);
    const sg = g.createLinearGradient(0, -r * 0.14, 0, r * 0.14);
    sg.addColorStop(0, '#7c4b1e');
    sg.addColorStop(1, '#45260c');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(0, -r * 0.14);
    g.quadraticCurveTo(r * 0.075, -r * 0.02, 0, r * 0.14);
    g.quadraticCurveTo(-r * 0.075, -r * 0.02, 0, -r * 0.14);
    g.fill();
    g.fillStyle = 'rgba(255,242,205,0.55)';
    g.beginPath();
    g.ellipse(-r * 0.022, -r * 0.035, r * 0.018, r * 0.05, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

/* ---------- fruit definitions ---------- */

export const FRUITS = {
  apple: {
    radius: 1.0,
    juice: '#e03a2f',
    juiceLight: '#ff8a75',
    sfx: 'fruit_apple',
    drawWhole(g, r, t) {
      applePath(g, r);
      g.fillStyle = sphereGradient(g, 0, 0, r, '#ff8a68', '#e3352b', '#7d130d');
      g.fill();
      g.save();
      applePath(g, r); g.clip();
      // diffuse vertical striping under the skin
      appleStripes(g, r, 'rgba(255,132,70,0.16)', [-0.55, -0.25, 0.1, 0.45, 0.72]);
      appleStripes(g, r, 'rgba(120,18,10,0.10)', [-0.42, -0.05, 0.3, 0.62], 0.8);
      // lenticel dots
      speckleField(g, r, 11, 30, { color: 'rgba(255,216,170,0.28)', size: [0.01, 0.022] });
      speckleField(g, r, 71, 16, { color: 'rgba(122,20,10,0.16)', size: [0.014, 0.03] });
      bottomAO(g, r, { alpha: 0.4 });
      rimLight(g, r, { alpha: 0.3 });
      appleDimple(g, r);
      // russet ring in the stem cavity
      g.fillStyle = 'rgba(148,106,58,0.3)';
      g.beginPath(); g.ellipse(0, -r * 0.76, r * 0.2, r * 0.09, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      glossHighlight(g, -r * 0.34, -r * 0.38, r * 0.34, r * 0.2, -0.6, 0.85);
      glossHighlight(g, r * 0.3, r * 0.35, r * 0.2, r * 0.1, -0.3, 0.28);
      drawStem(g, 0, -r * 0.82, r * 0.5, -0.15, r * 0.14);
      drawLeaf(g, r * 0.1, -r * 1.14, r * 0.62, -0.9, '#63b92e', '#3f8f1d');
    },
    drawHalf(g, r, t) {
      applePath(g, r);
      const skin = g.createLinearGradient(-r, 0, r, 0);
      skin.addColorStop(0, '#e3352b'); skin.addColorStop(1, '#9c1a11');
      g.fillStyle = skin; g.fill();
      g.save(); applePath(g, r); g.clip();
      // inner skin line + flesh
      const fleshGr = g.createRadialGradient(-r * 0.1, -r * 0.12, r * 0.15, 0, 0, r * 0.95);
      fleshGr.addColorStop(0, '#fffcee');
      fleshGr.addColorStop(0.7, '#fdf3d5');
      fleshGr.addColorStop(1, '#f3e3b2');
      g.fillStyle = fleshGr;
      g.beginPath(); g.arc(0, 0, r * 0.9, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,244,210,0.9)';
      g.lineWidth = r * 0.045;
      g.beginPath(); g.arc(0, 0, r * 0.895, 0, Math.PI * 2); g.stroke();
      // core pocket + vascular lines
      g.fillStyle = 'rgba(228,206,152,0.9)';
      g.beginPath(); g.ellipse(0, 0, r * 0.3, r * 0.44, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(210,185,125,0.6)';
      g.lineWidth = r * 0.02;
      for (const sy of [-r * 0.34, r * 0.34]) {
        g.beginPath();
        g.moveTo(-r * 0.2, sy * 0.5);
        g.quadraticCurveTo(0, sy, r * 0.2, sy * 0.5);
        g.stroke();
      }
      appleSeeds(g, r);
      // calyx tunnel + stem cavity
      g.fillStyle = 'rgba(122,74,33,0.5)';
      g.beginPath(); g.ellipse(0, -r * 0.68, r * 0.1, r * 0.08, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(150,110,60,0.35)';
      g.beginPath(); g.ellipse(0, -r * 0.72, r * 0.26, r * 0.09, 0, 0, Math.PI * 2); g.fill();
      wetSheen(g, r, { alpha: 0.4 });
      g.restore();
    },
  },

  greenapple: {
    radius: 1.0,
    juice: '#8fce3a',
    juiceLight: '#d6f59a',
    sfx: 'fruit_greenapple',
    drawWhole(g, r, t) {
      applePath(g, r);
      g.fillStyle = sphereGradient(g, 0, 0, r, '#dcf7a0', '#8fce3a', '#42700f');
      g.fill();
      g.save();
      applePath(g, r); g.clip();
      appleStripes(g, r, 'rgba(215,245,140,0.2)', [-0.5, -0.15, 0.25, 0.6]);
      appleStripes(g, r, 'rgba(72,120,22,0.14)', [-0.32, 0.05, 0.45], 0.8);
      speckleField(g, r, 23, 26, { color: 'rgba(250,255,220,0.32)', size: [0.009, 0.02] });
      speckleField(g, r, 87, 14, { color: 'rgba(78,125,22,0.2)', size: [0.012, 0.026] });
      bottomAO(g, r, { alpha: 0.36, color: '30,44,6' });
      rimLight(g, r, { alpha: 0.3 });
      appleDimple(g, r);
      g.fillStyle = 'rgba(140,150,80,0.3)';
      g.beginPath(); g.ellipse(0, -r * 0.76, r * 0.2, r * 0.09, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      glossHighlight(g, -r * 0.34, -r * 0.38, r * 0.34, r * 0.2, -0.6, 0.85);
      glossHighlight(g, r * 0.3, r * 0.35, r * 0.18, r * 0.09, -0.3, 0.26);
      drawStem(g, 0, -r * 0.82, r * 0.5, -0.15, r * 0.14);
      drawLeaf(g, r * 0.1, -r * 1.14, r * 0.6, -0.9, '#7ecb3f', '#4e8f22');
    },
    drawHalf(g, r, t) {
      applePath(g, r);
      const skin = g.createLinearGradient(-r, 0, r, 0);
      skin.addColorStop(0, '#8fce3a'); skin.addColorStop(1, '#5d9420');
      g.fillStyle = skin; g.fill();
      g.save(); applePath(g, r); g.clip();
      const fleshGr = g.createRadialGradient(-r * 0.1, -r * 0.12, r * 0.15, 0, 0, r * 0.95);
      fleshGr.addColorStop(0, '#fdfff0');
      fleshGr.addColorStop(0.7, '#f6fadd');
      fleshGr.addColorStop(1, '#e9efc4');
      g.fillStyle = fleshGr;
      g.beginPath(); g.arc(0, 0, r * 0.9, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(238,246,200,0.9)';
      g.lineWidth = r * 0.045;
      g.beginPath(); g.arc(0, 0, r * 0.895, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(214,222,166,0.9)';
      g.beginPath(); g.ellipse(0, 0, r * 0.3, r * 0.44, 0, 0, Math.PI * 2); g.fill();
      appleSeeds(g, r);
      g.fillStyle = 'rgba(122,74,33,0.45)';
      g.beginPath(); g.ellipse(0, -r * 0.68, r * 0.1, r * 0.08, 0, 0, Math.PI * 2); g.fill();
      wetSheen(g, r, { alpha: 0.38 });
      g.restore();
    },
  },

  orange: {
    radius: 1.0,
    juice: '#ff9d1b',
    juiceLight: '#ffd98a',
    sfx: 'fruit_orange',
    drawWhole(g, r, t) {
      // slightly irregular sphere
      blobPath(g, 0, 0, r, 16, 0.05, 5);
      g.fillStyle = sphereGradient(g, 0, 0, r, '#ffd47a', '#ff9d1b', '#c85e04');
      g.fill();
      g.save();
      blobPath(g, 0, 0, r, 16, 0.05, 5); g.clip();
      // embossed oil glands: dark pore + lit dot below
      const rand = rng(7);
      for (let i = 0; i < 46; i++) {
        const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * r * 0.96;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        g.fillStyle = 'rgba(196,94,6,0.4)';
        g.beginPath(); g.arc(px, py, r * 0.026, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,226,160,0.3)';
        g.beginPath(); g.arc(px + r * 0.014, py + r * 0.02, r * 0.017, 0, Math.PI * 2); g.fill();
      }
      bottomAO(g, r, { alpha: 0.42 });
      rimLight(g, r, { alpha: 0.26 });
      // soft bounce light on the lower left
      const bounce = g.createRadialGradient(-r * 0.45, r * 0.45, r * 0.02, -r * 0.45, r * 0.45, r * 0.55);
      bounce.addColorStop(0, 'rgba(255,236,190,0.22)');
      bounce.addColorStop(1, 'rgba(255,236,190,0)');
      g.fillStyle = bounce;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
      glossHighlight(g, -r * 0.32, -r * 0.36, r * 0.32, r * 0.2, -0.6, 0.8);
      // star calyx with shadow
      g.save();
      g.translate(0, -r * 0.94);
      g.fillStyle = 'rgba(90,40,4,0.28)';
      g.beginPath(); g.ellipse(0, r * 0.1, r * 0.34, r * 0.1, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 5; i++) {
        g.save();
        g.rotate((i / 5) * Math.PI * 2);
        g.fillStyle = i % 2 ? '#4e8f22' : '#5da62c';
        g.beginPath();
        g.ellipse(r * 0.15, 0, r * 0.17, r * 0.062, 0.15, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(46,84,14,0.55)';
        g.beginPath();
        g.ellipse(r * 0.15, r * 0.03, r * 0.16, r * 0.028, 0.15, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      const cap = g.createRadialGradient(-r * 0.02, -r * 0.02, r * 0.01, 0, 0, r * 0.09);
      cap.addColorStop(0, '#9a6432');
      cap.addColorStop(1, '#6d3f16');
      g.fillStyle = cap;
      g.beginPath(); g.arc(0, 0, r * 0.075, 0, Math.PI * 2); g.fill();
      g.restore();
    },
    drawHalf(g, r, t) {
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.closePath();
      g.fillStyle = '#f08a0a'; g.fill();
      g.save(); g.clip();
      // peel band + pith ring
      g.fillStyle = '#ffe9c2';
      g.beginPath(); g.arc(0, 0, r * 0.92, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff3d9';
      g.beginPath(); g.arc(0, 0, r * 0.84, 0, Math.PI * 2); g.fill();
      const segs = 9;
      const rand = rng(15);
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2 + 0.05;
        const a1 = ((i + 1) / segs) * Math.PI * 2 - 0.05;
        const am = (a0 + a1) / 2;
        g.beginPath();
        g.moveTo(Math.cos(am) * r * 0.09, Math.sin(am) * r * 0.09);
        g.arc(0, 0, r * 0.8, a0, a1);
        g.closePath();
        const gr = g.createRadialGradient(0, 0, r * 0.1, Math.cos(am) * r * 0.5, Math.sin(am) * r * 0.5, r * 0.75);
        gr.addColorStop(0, '#ffc35e');
        gr.addColorStop(1, '#ef8206');
        g.fillStyle = gr;
        g.fill();
        // juice vesicles
        g.strokeStyle = 'rgba(255,235,180,0.55)';
        g.lineWidth = r * 0.018;
        g.lineCap = 'round';
        for (let k = 0; k < 4; k++) {
          const ra = am + (k - 1.5) * 0.075;
          const r0 = r * (0.2 + rand() * 0.08);
          const r1 = r * (0.62 + rand() * 0.16);
          g.beginPath();
          g.moveTo(Math.cos(ra) * r0, Math.sin(ra) * r0);
          g.lineTo(Math.cos(ra) * r1, Math.sin(ra) * r1);
          g.stroke();
        }
      }
      g.fillStyle = '#fff3d9';
      g.beginPath(); g.arc(0, 0, r * 0.09, 0, Math.PI * 2); g.fill();
      wetSheen(g, r, { alpha: 0.34 });
      g.restore();
    },
  },

  lemon: {
    radius: 0.92,
    juice: '#ffe23e',
    juiceLight: '#fff7b0',
    sfx: 'fruit_lemon',
    drawWhole(g, r, t) {
      // elongated body with two nipples
      g.beginPath();
      g.moveTo(-r * 1.12, 0);
      g.bezierCurveTo(-r * 1.16, -r * 0.62, -r * 0.5, -r * 0.82, 0, -r * 0.8);
      g.bezierCurveTo(r * 0.5, -r * 0.82, r * 1.16, -r * 0.62, r * 1.12, 0);
      g.bezierCurveTo(r * 1.16, r * 0.62, r * 0.5, r * 0.82, 0, r * 0.8);
      g.bezierCurveTo(-r * 0.5, r * 0.82, -r * 1.16, r * 0.62, -r * 1.12, 0);
      g.closePath();
      g.fillStyle = sphereGradient(g, 0, 0, r * 1.1, '#fff6ae', '#ffd91f', '#c79508');
      g.fill();
      g.save(); g.clip();
      // dimpled peel
      const rand = rng(21);
      for (let i = 0; i < 40; i++) {
        const x = (rand() * 2 - 1) * r * 1.05, y = (rand() * 2 - 1) * r * 0.72;
        g.fillStyle = 'rgba(196,146,14,0.3)';
        g.beginPath(); g.arc(x, y, r * 0.022, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,248,190,0.3)';
        g.beginPath(); g.arc(x + r * 0.012, y + r * 0.016, r * 0.013, 0, Math.PI * 2); g.fill();
      }
      // greenish blush toward the stem tip
      const tip = g.createRadialGradient(r * 0.95, -r * 0.1, r * 0.02, r * 0.95, -r * 0.1, r * 0.55);
      tip.addColorStop(0, 'rgba(170,200,60,0.35)');
      tip.addColorStop(1, 'rgba(170,200,60,0)');
      g.fillStyle = tip;
      g.fillRect(-r * 1.2, -r, r * 2.4, r * 2);
      bottomAO(g, r, { alpha: 0.34, color: '80,58,4' });
      rimLight(g, r, { alpha: 0.3, reach: 1.4 });
      g.restore();
      specularStreak(g, [[-r * 0.5, -r * 0.34], [0, -r * 0.46], [r * 0.42, -r * 0.3]], r * 0.12, 0.65);
      glossHighlight(g, -r * 0.3, -r * 0.3, r * 0.26, r * 0.14, -0.2, 0.6);
      drawStem(g, r * 1.02, -r * 0.06, r * 0.34, -1.25, r * 0.11);
      drawLeaf(g, r * 1.2, -r * 0.36, r * 0.5, -1.9, '#63b92e', '#3f8f1d');
    },
    drawHalf(g, r, t) {
      g.beginPath();
      g.ellipse(0, 0, r * 1.12, r * 0.86, 0, 0, Math.PI * 2);
      g.fillStyle = '#f2c40e'; g.fill();
      g.save(); g.clip();
      g.fillStyle = '#fff8d8';
      g.beginPath(); g.ellipse(0, 0, r * 1.02, r * 0.77, 0, 0, Math.PI * 2); g.fill();
      const segs = 8;
      const rand = rng(9);
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2 + 0.05;
        const a1 = ((i + 1) / segs) * Math.PI * 2 - 0.05;
        g.beginPath();
        g.ellipse(0, 0, r * 0.94, r * 0.68, 0, a0, a1);
        g.lineTo(0, 0);
        g.closePath();
        g.fillStyle = i % 2 ? '#fff1a0' : '#ffea6e';
        g.fill();
        // vesicle lines
        const am = (a0 + a1) / 2;
        g.strokeStyle = 'rgba(255,252,214,0.7)';
        g.lineWidth = r * 0.016;
        g.lineCap = 'round';
        for (let k = 0; k < 4; k++) {
          const ra = am + (k - 1.5) * 0.08;
          g.beginPath();
          g.moveTo(Math.cos(ra) * r * 0.18, Math.sin(ra) * r * 0.13);
          g.lineTo(Math.cos(ra) * r * (0.6 + rand() * 0.22), Math.sin(ra) * r * (0.5 + rand() * 0.16));
          g.stroke();
        }
      }
      g.strokeStyle = 'rgba(255,252,222,0.9)';
      g.lineWidth = r * 0.03;
      g.beginPath(); g.ellipse(0, 0, r * 0.94, r * 0.68, 0, 0, Math.PI * 2); g.stroke();
      wetSheen(g, r, { alpha: 0.36 });
      g.restore();
    },
  },

  pear: {
    radius: 1.0,
    juice: '#e8e26a',
    juiceLight: '#faf7bd',
    sfx: 'fruit_pear',
    drawWhole(g, r, t) {
      pearPath(g, r);
      const gr = sphereGradient(g, 0, 0, r, '#f4f49a', '#c8d94e', '#7e9624');
      g.fillStyle = gr; g.fill();
      g.save(); pearPath(g, r); g.clip();
      // red blush
      const blush = g.createRadialGradient(r * 0.35, r * 0.3, r * 0.05, r * 0.35, r * 0.3, r * 0.62);
      blush.addColorStop(0, 'rgba(226,104,62,0.55)');
      blush.addColorStop(1, 'rgba(226,104,62,0)');
      g.fillStyle = blush;
      g.beginPath(); g.arc(r * 0.35, r * 0.3, r * 0.62, 0, Math.PI * 2); g.fill();
      // russet speckles
      const rand = rng(33);
      for (let i = 0; i < 34; i++) {
        const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * r * 0.82;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 1.05;
        g.fillStyle = 'rgba(146,132,64,0.4)';
        g.beginPath(); g.arc(x, y, r * 0.02, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(244,240,180,0.35)';
        g.beginPath(); g.arc(x + r * 0.01, y - r * 0.012, r * 0.011, 0, Math.PI * 2); g.fill();
      }
      // russet patch around the stem cavity
      const russet = g.createRadialGradient(0, -r * 0.8, r * 0.02, 0, -r * 0.8, r * 0.34);
      russet.addColorStop(0, 'rgba(150,116,52,0.5)');
      russet.addColorStop(1, 'rgba(150,116,52,0)');
      g.fillStyle = russet;
      g.fillRect(-r, -r, r * 2, r * 2);
      bottomAO(g, r, { alpha: 0.36, color: '56,52,8' });
      rimLight(g, r, { alpha: 0.3 });
      g.restore();
      glossHighlight(g, -r * 0.26, -r * 0.4, r * 0.24, r * 0.16, -0.5, 0.7);
      glossHighlight(g, -r * 0.3, r * 0.4, r * 0.2, r * 0.1, -0.4, 0.4);
      drawStem(g, 0, -r * 0.96, r * 0.46, 0.12, r * 0.12);
      drawLeaf(g, r * 0.12, -r * 1.3, r * 0.58, -1.05, '#63b92e', '#3f8f1d');
    },
    drawHalf(g, r, t) {
      pearPath(g, r);
      g.fillStyle = '#b7c942'; g.fill();
      g.save(); pearPath(g, r); g.clip();
      const fleshGr = g.createRadialGradient(-r * 0.08, -r * 0.06, r * 0.15, 0, r * 0.05, r * 0.98);
      fleshGr.addColorStop(0, '#fffdf0');
      fleshGr.addColorStop(0.7, '#faf3d4');
      fleshGr.addColorStop(1, '#f0e6b8');
      g.fillStyle = fleshGr;
      g.beginPath(); g.ellipse(0, r * 0.05, r * 0.86, r * 0.9, 0, 0, Math.PI * 2); g.fill();
      // gritty micro-texture near the core
      const rand = rng(41);
      g.fillStyle = 'rgba(214,200,140,0.5)';
      for (let i = 0; i < 18; i++) {
        const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * r * 0.4;
        g.beginPath(); g.arc(Math.cos(a) * rr, r * 0.05 + Math.sin(a) * rr, r * 0.014, 0, Math.PI * 2); g.fill();
      }
      // core + seeds
      g.fillStyle = 'rgba(216,200,140,0.9)';
      g.beginPath(); g.ellipse(0, -r * 0.08, r * 0.15, r * 0.3, 0, 0, Math.PI * 2); g.fill();
      for (const sy of [-r * 0.2, r * 0.04]) {
        const sg = g.createLinearGradient(-r * 0.05, sy - r * 0.08, r * 0.05, sy + r * 0.08);
        sg.addColorStop(0, '#7c4b1e');
        sg.addColorStop(1, '#45260c');
        g.fillStyle = sg;
        g.beginPath(); g.ellipse(0, sy, r * 0.045, r * 0.09, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,242,205,0.5)';
        g.beginPath(); g.ellipse(-r * 0.014, sy - r * 0.025, r * 0.014, r * 0.035, 0, 0, Math.PI * 2); g.fill();
      }
      // stem tunnel
      g.fillStyle = 'rgba(122,74,33,0.45)';
      g.beginPath(); g.ellipse(0, -r * 0.84, r * 0.09, r * 0.06, 0, 0, Math.PI * 2); g.fill();
      wetSheen(g, r, { alpha: 0.38 });
      g.restore();
    },
  },

  plum: {
    radius: 0.9,
    juice: '#8d38c9',
    juiceLight: '#d9a6f2',
    sfx: 'fruit_plum',
    drawWhole(g, r, t) {
      g.save();
      g.scale(1, 0.94);
      g.beginPath();
      g.ellipse(0, 0, r, r * 0.96, 0, 0, Math.PI * 2);
      const gr = sphereGradient(g, 0, 0, r, '#c88ae0', '#8d38c9', '#3f1259');
      g.fillStyle = gr; g.fill();
      g.save(); g.clip();
      // two side creases
      g.strokeStyle = 'rgba(52,12,84,0.5)';
      g.lineWidth = r * 0.055;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-r * 0.04, -r * 0.92);
      g.quadraticCurveTo(-r * 0.36, 0, -r * 0.04, r * 0.92);
      g.stroke();
      g.beginPath();
      g.moveTo(r * 0.05, -r * 0.9);
      g.quadraticCurveTo(r * 0.3, 0, r * 0.05, r * 0.9);
      g.stroke();
      // dusty epicuticular bloom
      const bloom = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.05, -r * 0.1, -r * 0.1, r * 1.05);
      bloom.addColorStop(0, 'rgba(224,206,242,0.34)');
      bloom.addColorStop(0.6, 'rgba(224,206,242,0.09)');
      bloom.addColorStop(1, 'rgba(224,206,242,0)');
      g.fillStyle = bloom;
      g.fillRect(-r, -r, r * 2, r * 2);
      // subtle freckles
      speckleField(g, r, 63, 12, { color: 'rgba(58,16,92,0.22)', size: [0.014, 0.028] });
      bottomAO(g, r, { alpha: 0.4, color: '20,4,34' });
      rimLight(g, r, { alpha: 0.34 });
      g.restore();
      glossHighlight(g, -r * 0.32, -r * 0.36, r * 0.3, r * 0.18, -0.6, 0.85);
      g.restore();
      drawStem(g, 0, -r * 0.86, r * 0.42, -0.1, r * 0.13);
      drawLeaf(g, r * 0.1, -r * 1.2, r * 0.56, -0.95, '#54a02c', '#38731b');
    },
    drawHalf(g, r, t) {
      g.beginPath();
      g.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2);
      g.fillStyle = '#4c1a70'; g.fill();
      g.save(); g.clip();
      const fleshGr = g.createRadialGradient(-r * 0.08, -r * 0.08, r * 0.12, 0, 0, r * 0.94);
      fleshGr.addColorStop(0, '#ffe59a');
      fleshGr.addColorStop(0.55, '#f7b453');
      fleshGr.addColorStop(1, '#d97f26');
      g.fillStyle = fleshGr;
      g.beginPath(); g.arc(0, 0, r * 0.9, 0, Math.PI * 2); g.fill();
      // fibres radiating from the pit
      g.strokeStyle = 'rgba(214,130,40,0.5)';
      g.lineWidth = r * 0.02;
      const rand = rng(29);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + rand() * 0.2;
        g.beginPath();
        g.moveTo(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.32);
        g.lineTo(Math.cos(a) * r * (0.6 + rand() * 0.24), Math.sin(a) * r * (0.6 + rand() * 0.24));
        g.stroke();
      }
      // ridged pit
      const pit = g.createRadialGradient(-r * 0.05, -r * 0.06, r * 0.03, 0, 0, r * 0.27);
      pit.addColorStop(0, '#cf9f63');
      pit.addColorStop(1, '#82511f');
      g.fillStyle = pit;
      g.beginPath(); g.ellipse(0, 0, r * 0.24, r * 0.3, 0.2, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(84,46,12,0.6)';
      g.lineWidth = r * 0.022;
      g.beginPath(); g.ellipse(0, 0, r * 0.165, r * 0.225, 0.2, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(226,190,140,0.4)';
      g.lineWidth = r * 0.03;
      g.beginPath(); g.ellipse(0, 0, r * 0.24, r * 0.3, 0.2, Math.PI * 0.9, Math.PI * 1.7); g.stroke();
      wetSheen(g, r, { alpha: 0.4 });
      g.restore();
    },
  },

  cherry: {
    radius: 1.02,
    juice: '#d81f3d',
    juiceLight: '#ff8fa2',
    sfx: 'fruit_cherry',
    drawWhole(g, r, t) {
      const cherry = (cx, cy, cr) => {
        // body
        g.beginPath();
        g.arc(cx, cy, cr, 0, Math.PI * 2);
        g.fillStyle = sphereGradient(g, cx, cy, cr, '#ff8494', '#e02646', '#7e0a1e');
        g.fill();
        g.save();
        g.translate(cx, cy);
        g.beginPath(); g.arc(0, 0, cr, 0, Math.PI * 2); g.clip();
        // occlusion where the pair touch
        g.fillStyle = 'rgba(90,6,22,0.3)';
        g.beginPath(); g.arc(-cr * 0.85, cr * 0.1, cr * 0.7, 0, Math.PI * 2); g.fill();
        bottomAO(g, cr, { alpha: 0.34, color: '66,4,18' });
        rimLight(g, cr, { alpha: 0.36 });
        // top dimple + stem knot
        g.fillStyle = 'rgba(96,8,26,0.45)';
        g.beginPath(); g.ellipse(0, -cr * 0.88, cr * 0.22, cr * 0.09, 0, 0, Math.PI * 2); g.fill();
        g.restore();
        glossHighlight(g, cx - cr * 0.32, cy - cr * 0.36, cr * 0.3, cr * 0.17, -0.6, 0.92);
        glossHighlight(g, cx + cr * 0.3, cy + cr * 0.32, cr * 0.16, cr * 0.09, -0.3, 0.35);
      };
      cherry(-r * 0.52, r * 0.34, r * 0.62);
      cherry(r * 0.5, r * 0.4, r * 0.58);
      // joined stems with bark shading
      g.lineCap = 'round';
      g.strokeStyle = '#4a2a10';
      g.lineWidth = r * 0.1;
      g.beginPath();
      g.moveTo(-r * 0.52, r * 0.34 - r * 0.56);
      g.quadraticCurveTo(-r * 0.28, -r * 0.72, r * 0.02, -r * 1.0);
      g.moveTo(r * 0.5, r * 0.4 - r * 0.52);
      g.quadraticCurveTo(r * 0.3, -r * 0.66, r * 0.02, -r * 1.0);
      g.stroke();
      g.strokeStyle = '#8a5a28';
      g.lineWidth = r * 0.055;
      g.stroke();
      g.strokeStyle = 'rgba(214,170,120,0.4)';
      g.lineWidth = r * 0.02;
      g.stroke();
      drawLeaf(g, r * 0.06, -r * 1.02, r * 0.5, -0.8, '#63b92e', '#3f8f1d');
    },
    drawHalf(g, r, t) {
      // cut one cherry
      const cr = r * 0.66;
      g.save();
      g.translate(-r * 0.1, r * 0.1);
      g.beginPath(); g.arc(0, 0, cr, 0, Math.PI * 2);
      g.fillStyle = '#9c0f26'; g.fill();
      g.save(); g.clip();
      const fleshGr = g.createRadialGradient(-cr * 0.1, -cr * 0.12, cr * 0.1, 0, 0, cr * 0.95);
      fleshGr.addColorStop(0, '#ffc4bc');
      fleshGr.addColorStop(0.55, '#f46f88');
      fleshGr.addColorStop(1, '#c41739');
      g.fillStyle = fleshGr;
      g.beginPath(); g.arc(0, 0, cr * 0.92, 0, Math.PI * 2); g.fill();
      // juice streaks
      g.strokeStyle = 'rgba(255,205,195,0.55)';
      g.lineWidth = cr * 0.055;
      g.lineCap = 'round';
      const rand = rng(37);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        g.beginPath();
        g.moveTo(Math.cos(a) * cr * 0.3, Math.sin(a) * cr * 0.3);
        g.lineTo(Math.cos(a) * cr * (0.66 + rand() * 0.18), Math.sin(a) * cr * (0.66 + rand() * 0.18));
        g.stroke();
      }
      // glossy pit
      const pit = g.createRadialGradient(-cr * 0.1, -cr * 0.1, cr * 0.03, 0, 0, cr * 0.3);
      pit.addColorStop(0, '#e8c39a');
      pit.addColorStop(0.6, '#b3854c');
      pit.addColorStop(1, '#8a5c28');
      g.fillStyle = pit;
      g.beginPath(); g.arc(0, 0, cr * 0.3, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,246,225,0.7)';
      g.beginPath(); g.ellipse(-cr * 0.1, -cr * 0.1, cr * 0.07, cr * 0.045, -0.6, 0, Math.PI * 2); g.fill();
      wetSheen(g, cr, { alpha: 0.4 });
      g.restore();
      g.restore();
    },
  },

  strawberry: {
    radius: 0.86,
    juice: '#ff2d55',
    juiceLight: '#ff9db4',
    sfx: 'fruit_strawberry',
    drawWhole(g, r, t) {
      strawberryPath(g, r);
      const gr = sphereGradient(g, 0, 0, r * 1.05, '#ff93a6', '#f4284e', '#930a24');
      g.fillStyle = gr; g.fill();
      g.save(); strawberryPath(g, r); g.clip();
      // embedded achenes with 3D chip shading
      const rand = rng(55);
      for (let i = 0; i < 26; i++) {
        const a = rand() * Math.PI * 2, rr = Math.sqrt(rand());
        const x = Math.cos(a) * rr * r * 0.74, y = Math.sin(a) * rr * r * 0.82 - r * 0.02;
        g.fillStyle = 'rgba(122,10,32,0.5)';
        g.beginPath(); g.ellipse(x + r * 0.018, y + r * 0.034, r * 0.045, r * 0.03, a, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffdf8a';
        g.beginPath(); g.ellipse(x, y, r * 0.038, r * 0.052, a, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(150,90,20,0.6)';
        g.beginPath(); g.ellipse(x, y + r * 0.008, r * 0.012, r * 0.02, a, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.beginPath(); g.ellipse(x - r * 0.012, y - r * 0.018, r * 0.013, r * 0.017, a, 0, Math.PI * 2); g.fill();
      }
      // deepen the bottom
      bottomAO(g, r, { alpha: 0.4, color: '86,4,24' });
      rimLight(g, r, { alpha: 0.3 });
      glossHighlight(g, -r * 0.3, -r * 0.32, r * 0.26, r * 0.15, -0.5, 0.66);
      g.restore();
      // leafy calyx
      g.save();
      g.translate(0, -r * 0.52);
      g.fillStyle = 'rgba(40,20,60,0.18)';
      g.beginPath(); g.ellipse(0, r * 0.08, r * 0.5, r * 0.12, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.5;
        g.save();
        g.rotate(a + Math.PI / 2);
        drawLeaf(g, 0, 0, r * 0.46, 0, i % 2 ? '#5db83a' : '#6fca48', '#3f8f1d', true, i % 2 === 0);
        g.restore();
      }
      const core = g.createRadialGradient(-r * 0.03, -r * 0.04, r * 0.01, 0, 0, r * 0.14);
      core.addColorStop(0, '#6fca48');
      core.addColorStop(1, '#3f7d1a');
      g.fillStyle = core;
      g.beginPath(); g.arc(0, -r * 0.02, r * 0.12, 0, Math.PI * 2); g.fill();
      g.restore();
      drawStem(g, 0, -r * 0.6, r * 0.3, 0.05, r * 0.09);
    },
    drawHalf(g, r, t) {
      strawberryPath(g, r);
      g.fillStyle = '#cf1440'; g.fill();
      g.save(); strawberryPath(g, r); g.clip();
      const fleshGr = g.createRadialGradient(0, r * 0.08, r * 0.08, 0, 0, r * 1.02);
      fleshGr.addColorStop(0, '#fff1f2');
      fleshGr.addColorStop(0.5, '#ffc3ce');
      fleshGr.addColorStop(1, '#ff8ba0');
      g.fillStyle = fleshGr;
      g.fillRect(-r, -r, r * 2, r * 2.2);
      // white vascular core streaks
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = r * 0.05;
      g.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.42;
        g.beginPath();
        g.moveTo(Math.cos(a) * r * 0.14, Math.sin(a) * r * 0.14);
        g.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
        g.stroke();
      }
      // hints of achenes ringing the skin edge
      g.fillStyle = 'rgba(255,228,150,0.7)';
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        g.beginPath();
        g.ellipse(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.88, r * 0.026, r * 0.034, a, 0, Math.PI * 2);
        g.fill();
      }
      wetSheen(g, r, { alpha: 0.42 });
      g.restore();
    },
  },

  banana: {
    radius: 1.0,
    juice: '#ffe23e',
    juiceLight: '#fff7b0',
    sfx: 'fruit_banana',
    drawWhole(g, r, t) {
      bananaPath(g, r);
      const gr = g.createLinearGradient(0, -r * 0.3, 0, r * 0.42);
      gr.addColorStop(0, '#fff19a');
      gr.addColorStop(0.55, '#ffd91f');
      gr.addColorStop(1, '#d3a007');
      g.fillStyle = gr;
      g.fill();
      g.save(); bananaPath(g, r); g.clip();
      // ridge lines (5-facet peel)
      g.strokeStyle = 'rgba(158,116,10,0.42)';
      g.lineWidth = r * 0.024;
      for (const k of [0.3, 0.52, 0.74]) {
        g.beginPath();
        g.moveTo(-r * 0.88, r * (0.32 - k * 0.72));
        g.quadraticCurveTo(0, r * (0.42 - k * 0.5), r * 0.88, r * (0.32 - k * 0.72));
        g.stroke();
      }
      // ripeness freckles
      const rand = rng(77);
      for (let i = 0; i < 13; i++) {
        const x = (rand() * 2 - 1) * r * 0.8;
        const y = r * (0.1 + rand() * 0.28);
        g.fillStyle = 'rgba(122,84,8,0.4)';
        g.beginPath();
        g.ellipse(x, y, r * (0.014 + rand() * 0.02), r * (0.01 + rand() * 0.012), rand() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
      // brown tips
      const tipL = g.createLinearGradient(-r, 0, -r * 0.72, 0);
      tipL.addColorStop(0, 'rgba(122,84,10,0.9)');
      tipL.addColorStop(1, 'rgba(122,84,10,0)');
      g.fillStyle = tipL;
      g.fillRect(-r * 1.05, -r * 0.4, r * 0.36, r * 0.9);
      const tipR = g.createLinearGradient(r, 0, r * 0.72, 0);
      tipR.addColorStop(0, 'rgba(122,84,10,0.9)');
      tipR.addColorStop(1, 'rgba(122,84,10,0)');
      g.fillStyle = tipR;
      g.fillRect(r * 0.7, -r * 0.4, r * 0.36, r * 0.9);
      // bottom edge shading
      g.strokeStyle = 'rgba(160,110,8,0.4)';
      g.lineWidth = r * 0.06;
      g.beginPath();
      g.moveTo(-r * 0.82, r * 0.3);
      g.quadraticCurveTo(0, r * 0.44, r * 0.82, r * 0.3);
      g.stroke();
      rimLight(g, r, { alpha: 0.22, cx: 0, cy: -r * 0.6, reach: 1.35 });
      g.restore();
      specularStreak(g, [[-r * 0.5, r * 0.16], [0, r * 0.28], [r * 0.45, r * 0.14]], r * 0.1, 0.55);
      // stem cap with cut face
      g.save();
      g.translate(-r * 1.0, -r * 0.24);
      g.rotate(-0.5);
      g.fillStyle = '#8a6a1a';
      g.fillRect(-r * 0.07, -r * 0.12, r * 0.14, r * 0.24);
      g.fillStyle = '#e8d9a0';
      g.beginPath(); g.ellipse(0, -r * 0.12, r * 0.05, r * 0.022, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      g.fillStyle = '#7a5a10';
      g.beginPath(); g.ellipse(-r * 0.97, -r * 0.2, r * 0.08, r * 0.12, 0.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(r * 0.97, -r * 0.2, r * 0.08, r * 0.12, -0.5, 0, Math.PI * 2); g.fill();
    },
    drawHalf(g, r, t) {
      // cross-section disc
      g.beginPath();
      g.arc(0, 0, r * 0.6, 0, Math.PI * 2);
      g.fillStyle = '#c79a0a'; g.fill();
      g.save(); g.clip();
      g.fillStyle = '#fdf7dc';
      g.beginPath(); g.arc(0, 0, r * 0.52, 0, Math.PI * 2); g.fill();
      // faint peel ridges ring
      g.strokeStyle = 'rgba(214,188,120,0.8)';
      g.lineWidth = r * 0.03;
      g.beginPath(); g.arc(0, 0, r * 0.48, 0, Math.PI * 2); g.stroke();
      // radial flesh lines
      g.strokeStyle = 'rgba(224,206,148,0.9)';
      g.lineWidth = r * 0.026;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * r * 0.1, Math.sin(a) * r * 0.1);
        g.lineTo(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44);
        g.stroke();
      }
      // tiny seeds
      g.fillStyle = '#6e5410';
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        g.beginPath();
        g.ellipse(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, r * 0.026, r * 0.046, a, 0, Math.PI * 2);
        g.fill();
      }
      wetSheen(g, r * 0.6, { alpha: 0.3 });
      g.restore();
    },
  },
};

/** Fallback sliced-face when a fruit has no half art. */
export function getFruit(id) {
  return FRUITS[id] || FRUITS.apple;
}

/* ---------- bomb ---------- */

export const BOMB = {
  radius: 1.0,
  sfx: null,
  drawWhole(g, r, t) {
    // glossy black sphere
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2);
    const gr = g.createRadialGradient(-r * 0.3, -r * 0.36, r * 0.08, 0, 0, r * 1.06);
    gr.addColorStop(0, '#6a6f7a');
    gr.addColorStop(0.35, '#2e323c');
    gr.addColorStop(1, '#0d0f14');
    g.fillStyle = gr; g.fill();
    // big gloss + rim reflections
    glossHighlight(g, -r * 0.34, -r * 0.36, r * 0.34, r * 0.22, -0.6, 0.9);
    glossHighlight(g, r * 0.3, r * 0.34, r * 0.18, r * 0.1, -0.3, 0.35);
    g.strokeStyle = 'rgba(140,150,170,0.35)';
    g.lineWidth = r * 0.05;
    g.beginPath(); g.arc(0, 0, r * 0.94, Math.PI * 0.15, Math.PI * 0.55); g.stroke();
    // cap
    g.fillStyle = '#4a4f5a';
    roundCapPath(g, r * 0.34);
    g.fill();
    g.fillStyle = '#6a707c';
    g.fillRect(-r * 0.34, -r * 1.3, r * 0.68, r * 0.1);
    // fuse
    g.strokeStyle = '#c9a15e';
    g.lineWidth = r * 0.09;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -r * 1.28);
    g.bezierCurveTo(r * 0.28, -r * 1.5, r * 0.05, -r * 1.66, r * 0.3, -r * 1.82);
    g.stroke();
    // spark (flicker)
    const fx = r * 0.3, fy = -r * 1.82;
    const fl = 0.7 + Math.sin(t * 22) * 0.3;
    const spark = g.createRadialGradient(fx, fy, 1, fx, fy, r * 0.3 * fl);
    spark.addColorStop(0, '#ffffff');
    spark.addColorStop(0.3, '#ffe66e');
    spark.addColorStop(0.7, 'rgba(255,120,20,0.55)');
    spark.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = spark;
    g.beginPath(); g.arc(fx, fy, r * 0.3 * fl, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(fx, fy, r * 0.07 * fl, 0, Math.PI * 2); g.fill();
  },
  drawHalf(g, r, t) { BOMB.drawWhole(g, r, t); },
};

function roundCapPath(g, r) {
  g.beginPath();
  g.moveTo(-r, -r * 1.3);
  g.lineTo(r, -r * 1.3);
  g.lineTo(r * 0.8, -r * 0.86);
  g.quadraticCurveTo(0, -r * 0.6, -r * 0.8, -r * 0.86);
  g.closePath();
}
