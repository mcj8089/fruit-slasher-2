/**
 * ui.js — DOM screens & panels (boot splash, menu, pause, game over,
 * share panel, tutorial skip). The in-canvas HUD lives in engine.js.
 */
import { Audio } from '../core/audio.js';
import { Save } from '../core/save.js';
import { Ads } from '../core/ads.js';
import { Share, PLATFORMS } from '../core/share.js';
import { SDK } from '../sdk/sdk.js';
import { t } from '../core/i18n.js';
import { spawnConfetti } from '../art/ui-art.js';

const $ = (sel) => document.querySelector(sel);

function el(id) { return document.getElementById(id); }

export class UIManager {
  constructor(engine) {
    this.engine = engine;
    this.shareSnapshot = null;
    this._bindButtons();
    this._buildSharePanel();
    this._syncAudioToggles();
  }

  /* ---------------- screens ---------------- */

  show(name) {
    for (const s of ['boot', 'menu', 'pause-panel', 'gameover-panel', 'share-panel', 'tutorial-ui']) {
      const node = el(s);
      if (node) node.classList.toggle('visible', s === name);
    }
  }

  hideAll() { this.show('__none__'); }

  showBanner(text, color = '#ffd23e', hold = 1400) {
    const b = el('banner-text');
    b.textContent = text;
    b.style.color = color;
    b.classList.remove('visible');
    void b.offsetWidth; // restart animation
    b.classList.add('visible');
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => b.classList.remove('visible'), hold);
  }

  /* ---------------- buttons ---------------- */

  _bindButtons() {
    const engine = this.engine;
    const click = (id, fn) => {
      const node = el(id);
      if (!node) return;
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        Audio.play('button');
        fn(e);
      });
    };

    // boot screen is informational only

    click('btn-play', () => {
      SDK.track('play_click');
      this.startTutorialOrRound();
    });

    click('btn-howto', () => {
      SDK.track('tutorial_replay');
      this.startTutorial();
    });

    click('btn-more', () => {
      SDK.track('more_games');
      window.open('https://pipygames.com/', '_blank', 'noopener');
    });

    click('btn-fullscreen-menu', () => this._toggleFullscreen());
    click('btn-fullscreen-pause', () => this._toggleFullscreen());

    click('btn-music-menu', () => this._toggleMusic());
    click('btn-music-pause', () => this._toggleMusic());
    click('btn-sfx-menu', () => this._toggleSfx());
    click('btn-sfx-pause', () => this._toggleSfx());

    click('btn-pause-resume', () => { engine.resume(); this.hideAll(); });
    click('btn-pause-restart', () => { engine.startRound(); Audio.play('gamestart'); this.hideAll(); });
    click('btn-pause-menu', () => { engine.toMenu(); Audio.playBgm('bgm_menu'); this.show('menu'); });
    click('btn-pause-tutorial', () => this.startTutorial());

    // game over panel
    click('btn-go-restart', () => { Ads.onRoundEnd(); engine.startRound(); Audio.play('gamestart'); this.hideAll(); });
    click('btn-go-menu', () => { Ads.onRoundEnd(); engine.toMenu(); Audio.playBgm('bgm_menu'); this.show('menu'); });
    click('btn-go-share', () => this.openSharePanel());

    // share panel
    click('btn-share-close', () => this.show(this._returnPanel || 'menu'));
    click('btn-copy-link', async () => {
      await Share.copyLink();
      const node = el('btn-copy-link');
      node.textContent = t('share_link_copied');
      setTimeout(() => { node.textContent = t('share_copy_link'); }, 1400);
    });

    // tutorial skip — immediate visible feedback + state cleanup
    click('btn-tut-skip', () => {
      const node = el('btn-tut-skip');
      node.classList.add('pressed');
      if (engine.guide) engine.guide.skip();
      engine.guide = null;
      node.classList.remove('pressed');
      // jump straight into a fresh round
      engine.startRound();
      Audio.play('gamestart');
      this.hideAll();
      this.showBanner(t('tap_to_start').replace(t('tap_to_start'), ''), '#fff', 0); // no-op banner
    });

    // menu "tap anywhere" quick start
    el('menu').addEventListener('pointerdown', (e) => {
      if (e.target.closest('.ui-btn, .menu-toggles')) return;
      // quick start on background tap (mobile-friendly), like the original tap-to-play
    });
  }

  startTutorialOrRound() {
    const save = Save.load();
    if (save.guideDone) {
      this.startRound();
    } else {
      this.startTutorial();
    }
  }

  startRound() {
    Audio.unlock();
    Audio.play('gamestart');
    this.engine.startRound();
    this.hideAll();
  }

  startTutorial() {
    Audio.unlock();
    const engine = this.engine;
    engine.clearFruits();
    engine.state = 'tutorial';
    engine.score = 0;
    this.hideAll();
    this.show('tutorial-ui');
    const guide = engine.guide || null;
    import('../game/guide.js').then(({ Guide }) => {
      const g = new Guide();
      g.onSkip = () => {
        el('btn-tut-skip').classList.remove('visible');
      };
      g.onComplete = () => {
        const save = Save.load();
        save.guideDone = true;
        Save.persist();
        engine.guide = null;
        engine.startRound();
        Audio.play('gamestart');
        this.hideAll();
      };
      engine.guide = g;
      g.start(engine, { onComplete: g.onComplete });
    });
    this._returnPanel = 'menu';
  }

  _toggleMusic() {
    const save = Save.load();
    save.musicOn = !save.musicOn;
    Save.persist();
    Audio.setMusicOn(save.musicOn);
    this._syncAudioToggles();
    SDK.track('toggle_music', { on: save.musicOn });
  }

  _toggleSfx() {
    const save = Save.load();
    save.sfxOn = !save.sfxOn;
    Save.persist();
    Audio.setSfxOn(save.sfxOn);
    this._syncAudioToggles();
    SDK.track('toggle_sfx', { on: save.sfxOn });
  }

  _syncAudioToggles() {
    const save = Save.load();
    for (const [id, on] of [['btn-music-menu', save.musicOn], ['btn-music-pause', save.musicOn], ['btn-sfx-menu', save.sfxOn], ['btn-sfx-pause', save.sfxOn]]) {
      const node = el(id);
      if (node) {
        node.classList.toggle('off', !on);
        node.dataset.on = on ? '1' : '0';
      }
    }
  }

  _toggleFullscreen() {
    const doc = document;
    if (!doc.fullscreenElement) {
      (doc.documentElement.requestFullscreen || doc.documentElement.webkitRequestFullscreen || function () {}).call(doc.documentElement);
    } else {
      (doc.exitFullscreen || doc.webkitExitFullscreen || function () {}).call(doc);
    }
    SDK.track('toggle_fullscreen');
  }

  /* ---------------- engine event wiring ---------------- */

  onEngineEvent(ev) {
    const engine = this.engine;
    switch (ev.type) {
      case 'state':
        if (ev.state === 'menu') {
          el('best-chip').textContent = t('hud_best', { n: Save.load().best });
        }
        break;
      case 'dying':
        if (ev.reason === 'time') this.showBanner(t('time_over'), '#ffd23e', 1500);
        if (ev.reason === 'bomb') this.showBanner(t('game_over'), '#ff8a8a', 1500);
        if (ev.reason === 'dropped') this.showBanner(t('game_over'), '#ff8a8a', 1500);
        break;
      case 'gameover': {
        const record = Save.finishRound(ev.score, ev.bestCombo);
        SDK.track('round_end', { score: ev.score, best: Save.load().best, reason: ev.reason, record });
        Ads.onRoundEnd();
        Audio.play('gameover');
        el('go-reason').textContent =
          ev.reason === 'bomb' ? t('bombed') : ev.reason === 'dropped' ? t('dropped') : '';
        el('go-score').textContent = String(ev.score);
        el('go-best').textContent = String(Save.load().best);
        el('go-newrecord').classList.toggle('visible', record);
        if (record) {
          import('../art/ui-art.js').then((m) => spawnConfetti(engine.popups.items, engine.W ? engine.W / 2 : 960, 260));
        }
        this.show('gameover-panel');
        this.shareSnapshot = engine.snapshot();
        break;
      }
      case 'combo':
        SDK.track('combo', { n: ev.n, bonus: ev.bonus });
        break;
      case 'slicedAny':
        if (engine.guide) engine.guide.onSliced(ev.type);
        break;
      default:
        break;
    }
  }

  /* ---------------- share panel ---------------- */

  openSharePanel(score) {
    const engine = this.engine;
    this._returnPanel = 'gameover-panel';
    const s = score ?? (engine.state === 'gameover' ? engine.score : Save.load().lastScore);
    this.shareSnapshot = this.shareSnapshot || engine.snapshot();
    el('share-score').textContent = `${s} PTS`;
    el('share-nick').value = Save.load().nickname || '';
    this._renderPlatformButtons(s);
    this.show('share-panel');
  }

  _renderPlatformButtons(score) {
    const grid = el('share-grid');
    grid.innerHTML = '';
    for (const p of PLATFORMS) {
      const btn = document.createElement('button');
      btn.className = 'share-platform';
      btn.style.setProperty('--pc', p.color);
      btn.innerHTML = `<span class="sp-icon">${platformIcon(p.id)}</span><span class="sp-name">${p.name}</span>`;
      btn.addEventListener('click', async () => {
        Audio.play('button');
        const nickname = el('share-nick').value.trim();
        const save = Save.load();
        save.nickname = nickname;
        Save.persist();
        const res = await Share.share({
          platform: p.id,
          snapshot: this.shareSnapshot,
          score,
          nickname,
        });
        if (res && res.mode === 'card') {
          this.showBanner(t('share_card_hint', { platform: p.name }), '#fff', 2200);
        }
      });
      grid.appendChild(btn);
    }
  }

  _buildSharePanel() {
    // static markup exists in index.html; nothing dynamic to build here
  }
}

/* Inline SVG platform icons (brand glyphs, no external assets). */
function platformIcon(id) {
  switch (id) {
    case 'facebook': return '<svg viewBox="0 0 24 24"><path fill="#fff" d="M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.6-1.5h1.3V4.9c-.6-.1-1.4-.2-2.2-.2-2.2 0-3.7 1.3-3.7 3.8V11H8v3h2.5v7h3z"/></svg>';
    case 'x': return '<svg viewBox="0 0 24 24"><path fill="#fff" d="M17.7 3H21l-7.1 8.2L22.2 21h-6.6l-5.1-6.1L4.6 21H1.3l7.6-8.7L1 3h6.8l4.6 5.6L17.7 3zm-1.2 16h1.8L6.8 4.9H4.9L16.5 19z"/></svg>';
    case 'reddit': return '<svg viewBox="0 0 24 24"><circle cx="12" cy="14" r="7" fill="#fff"/><circle cx="9" cy="13.5" r="1.2" fill="#ff4500"/><circle cx="15" cy="13.5" r="1.2" fill="#ff4500"/><path d="M9.5 16.5c1.6 1.1 3.4 1.1 5 0" stroke="#ff4500" stroke-width="1.2" fill="none" stroke-linecap="round"/><circle cx="18.5" cy="5" r="1.8" fill="#fff"/><path d="M12 7l1-3 4.5 1" stroke="#fff" stroke-width="1.3" fill="none"/></svg>';
    case 'whatsapp': return '<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zm4.6 12.4c-.2.6-1.2 1.1-1.7 1.1-.4.1-1 .1-1.6-.1-2.6-.9-4.3-3.5-4.4-3.7-.1-.2-1-1.4-1-2.7s.7-1.9.9-2.2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.4l.9 2.1c.1.2.1.4 0 .6l-.4.6c-.1.2-.3.4-.1.7.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.4 2.6 1.6.3.1.5.1.6-.1l.9-1c.2-.2.4-.3.6-.2l2 1c.2.1.4.2.4.3.1.2.1.7-.3 1.7z"/></svg>';
    case 'telegram': return '<svg viewBox="0 0 24 24"><path fill="#fff" d="M21 4 2.7 11.1c-.9.3-.9 1.5 0 1.8l4.6 1.5 1.8 5.4c.3.8 1.3 1 1.9.4l2.6-2.5 4.7 3.5c.7.5 1.6.1 1.8-.7L22.5 5.2c.2-.9-.7-1.6-1.5-1.2zM9 13.8l8.5-5.3c.3-.2.6.2.4.4l-6.7 6.3-.3 3-1.9-4.4z"/></svg>';
    case 'linkedin': return '<svg viewBox="0 0 24 24"><path fill="#fff" d="M6.5 8.5H3.6V21h2.9V8.5zM5 7.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4zM21 13.9c0-3.2-1.7-4.7-4-4.7-1.8 0-2.6 1-3.1 1.7V8.5H11V21h2.9v-6.7c0-1.3.9-2.1 2-2.1s1.9.8 1.9 2.1V21H21v-7.1z"/></svg>';
    case 'tiktok': return '<svg viewBox="0 0 24 24"><path fill="#fff" d="M16.6 3c.3 2.3 1.7 3.7 4 3.9v3c-1.5 0-2.9-.5-4-1.3v6.1c0 3.6-2.4 6.3-6 6.3-3.2 0-5.9-2.6-5.9-5.9 0-3.5 3-6.2 6.7-5.8v3.1c-.3-.1-.7-.2-1-.2-1.6 0-2.9 1.3-2.9 2.9s1.3 2.9 2.9 2.9c1.7 0 3-1.3 3-3.2V3h3.2z"/></svg>';
    case 'youtube': return '<svg viewBox="0 0 24 24"><path fill="#fff" d="M21.6 7.2c-.2-1.2-1-2.1-2.2-2.3C17.6 4.6 12 4.6 12 4.6s-5.6 0-7.4.3C3.4 5.1 2.6 6 2.4 7.2 2.1 9 2.1 12 2.1 12s0 3 .3 4.8c.2 1.2 1 2.1 2.2 2.3 1.8.3 7.4.3 7.4.3s5.6 0 7.4-.3c1.2-.2 2-1.1 2.2-2.3.3-1.8.3-4.8.3-4.8s0-3-.3-4.8zM10 15.5v-7l6 3.5-6 3.5z"/></svg>';
    case 'instagram': return '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#fff" stroke-width="2"/><circle cx="17.2" cy="6.8" r="1.4" fill="#fff"/></svg>';
    default: return '';
  }
}

export default UIManager;
