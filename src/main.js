/**
 * main.js — boot sequence & app shell:
 * domain lock -> SDK -> canvas scale -> input -> audio preload -> menu.
 */
import GAME_CONFIG from '../config/game.config.js';
import { enforceDomainLock } from './core/domain-lock.js';
import { SDK } from './sdk/sdk.js';
import { Audio } from './core/audio.js';
import { Save } from './core/save.js';
import { t } from './core/i18n.js';
import Engine from './game/engine.js';
import { UIManager } from './ui/ui.js';

enforceDomainLock();
SDK.init();

const W = GAME_CONFIG.world.width;
const H = GAME_CONFIG.world.height;

/* ---------------- canvas scaling (letterbox) ---------------- */
const canvas = document.getElementById('game');
const stage = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 2);

let engine = null; // assigned below; resize() keeps its DPR in sync

function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const scale = Math.min(vw / W, vh / H);
  const cw = Math.round(W * scale), ch = Math.round(H * scale);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (engine) engine.dpr = DPR;
  stage.style.setProperty('--stage-w', cw + 'px');
  stage.style.setProperty('--stage-h', ch + 'px');
  document.body.dataset.scale = scale.toFixed(3);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
resize();

/* ---------------- engine & UI ---------------- */
engine = new Engine(canvas);
engine.dpr = DPR;
engine.start();

// apply i18n to all static DOM labels
document.querySelectorAll('[data-i18n]').forEach((node) => {
  node.textContent = t(node.dataset.i18n, node.dataset.i18nArgs ? JSON.parse(node.dataset.i18nArgs) : undefined);
});
document.querySelectorAll('[data-i18n-ph]').forEach((node) => {
  node.placeholder = t(node.dataset.i18nPh);
});

const ui = new UIManager(engine);
engine.onEvent = (ev) => ui.onEngineEvent(ev);
ui.show('boot');

/* ---------------- input (world coordinates) ---------------- */
function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  const scale = GAME_CONFIG.world.width / r.width;
  return {
    x: (e.clientX - r.left) * scale,
    y: (e.clientY - r.top) * (GAME_CONFIG.world.height / r.height),
  };
}

let unlocked = false;
function firstUnlock() {
  if (unlocked) return;
  unlocked = true;
  Audio.unlock();
  const save = Save.load();
  Audio.setMusicOn(save.musicOn);
  Audio.setSfxOn(save.sfxOn);
  Audio.playBgm('bgm_menu');
}
window.addEventListener('pointerdown', firstUnlock, { once: false });
window.addEventListener('keydown', firstUnlock);

const PAUSE_POS = { x: W - 86, y: 190, r: 60 };

canvas.addEventListener('pointerdown', (e) => {
  const p = toWorld(e);
  if (engine.state === 'playing' && Math.hypot(p.x - PAUSE_POS.x, p.y - PAUSE_POS.y) < PAUSE_POS.r) {
    Audio.play('button');
    engine.pause();
    ui.show('pause-panel');
    return;
  }
  engine.pointerDown(p.x, p.y);
  engine.pointerMove(p.x, p.y, true);
});
canvas.addEventListener('pointermove', (e) => {
  const p = toWorld(e);
  engine.pointerMove(p.x, p.y, engine.pointer.down || e.pressure > 0);
});
window.addEventListener('pointerup', () => engine.pointerUp());
window.addEventListener('pointercancel', () => engine.pointerUp());
// touch-action handled in CSS; prevent context menu / selection
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    if (engine.state === 'playing') { engine.pause(); ui.show('pause-panel'); }
    else if (engine.state === 'paused') { engine.resume(); ui.hideAll(); }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && engine.state === 'playing') {
    engine.pause();
    ui.show('pause-panel');
  }
});

/* ---------------- audio preload & boot progress ---------------- */
const bar = document.getElementById('boot-bar-fill');
const pct = document.getElementById('boot-pct');
let audioDone = false;

function setProgress(k) {
  // non-negative clamp (lesson learned) + audio weighted 80%
  const total = audioDone ? 1 : Math.max(0, Math.min(1, k)) * 0.8;
  const v = Math.max(0, Math.min(1, total));
  bar.style.width = (v * 100).toFixed(1) + '%';
  pct.textContent = Math.round(v * 100) + '%';
}
setProgress(0);

Audio.init((k) => setProgress(k)).then(() => {
  audioDone = true;
  setProgress(1);
  setTimeout(() => {
    ui.show('menu');
    engine.toMenu();
    // apply saved audio settings
    const save = Save.load();
    Audio.setMusicOn(save.musicOn);
    Audio.setSfxOn(save.sfxOn);
    if (unlocked) Audio.playBgm('bgm_menu');
  }, 350);
});

/* ---------------- boot notices ---------------- */
document.getElementById('boot-site').textContent = 'pipygames.com';
document.getElementById('boot-notice').textContent = t('health_notice');
document.getElementById('boot-loading').textContent = t('loading');

/* ---------------- autodemo (GIF capture bot) ---------------- */
if (new URLSearchParams(location.search).has('autodemo')) {
  import('./game/bot.js').then(({ Bot }) => {
    engine.bot = new Bot();
    // skip straight into a round for capture
    setTimeout(() => { ui.startRound(); }, 400);
  });
}

/* expose for QA tooling */
window.__fruitSlasher = { engine, ui, Audio, Save };
