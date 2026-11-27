/**
 * Audio engine — loads WAV assets synthesized by tools/gen_audio.py (all
 * AI-original material, nothing ripped) and plays them through WebAudio.
 * The single-file dist build embeds every clip as base64 via AUDIO_DATA.
 */
const MANIFEST = [
  { id: 'bgm_menu',      src: 'assets/audio/bgm_menu.wav',      loop: true, bus: 'music' },
  { id: 'bgm_game',      src: 'assets/audio/bgm_game.wav',      loop: true, bus: 'music' },
  { id: 'slice',         src: 'assets/audio/sfx_slice.wav',     bus: 'sfx' },
  { id: 'whoosh',        src: 'assets/audio/sfx_whoosh.wav',    bus: 'sfx' },
  { id: 'fruitup',       src: 'assets/audio/sfx_fruitup.wav',   bus: 'sfx' },
  { id: 'fruitdown',     src: 'assets/audio/sfx_fruitdown.wav', bus: 'sfx' },
  { id: 'fruit_apple',       src: 'assets/audio/sfx_fruit_apple.wav',       bus: 'sfx' },
  { id: 'fruit_greenapple',  src: 'assets/audio/sfx_fruit_greenapple.wav',  bus: 'sfx' },
  { id: 'fruit_orange',      src: 'assets/audio/sfx_fruit_orange.wav',      bus: 'sfx' },
  { id: 'fruit_lemon',       src: 'assets/audio/sfx_fruit_lemon.wav',       bus: 'sfx' },
  { id: 'fruit_pear',        src: 'assets/audio/sfx_fruit_pear.wav',        bus: 'sfx' },
  { id: 'fruit_plum',        src: 'assets/audio/sfx_fruit_plum.wav',        bus: 'sfx' },
  { id: 'fruit_cherry',      src: 'assets/audio/sfx_fruit_cherry.wav',      bus: 'sfx' },
  { id: 'fruit_strawberry',  src: 'assets/audio/sfx_fruit_strawberry.wav',  bus: 'sfx' },
  { id: 'fruit_banana',      src: 'assets/audio/sfx_fruit_banana.wav',      bus: 'sfx' },
  { id: 'combo',         src: 'assets/audio/sfx_combo.wav',     bus: 'sfx' },
  { id: 'bomb',          src: 'assets/audio/sfx_bomb.wav',      bus: 'sfx' },
  { id: 'explosion',     src: 'assets/audio/sfx_explosion.wav', bus: 'sfx' },
  { id: 'button',        src: 'assets/audio/sfx_button.wav',    bus: 'sfx' },
  { id: 'gamestart',     src: 'assets/audio/sfx_gamestart.wav', bus: 'sfx' },
  { id: 'gameover',      src: 'assets/audio/sfx_gameover.wav',  bus: 'sfx' },
  { id: 'timeover',      src: 'assets/audio/sfx_timeover.wav',  bus: 'sfx' },
  { id: 'tick',          src: 'assets/audio/sfx_tick.wav',      bus: 'sfx' },
  { id: 'heart',         src: 'assets/audio/sfx_heart.wav',     bus: 'sfx' },
];

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.musicVol = 0.6;
    this.sfxVol = 0.9;
    this.musicOn = true;
    this.sfxOn = true;
    this.currentBgm = null;
    this._unlocked = false;
  }

  async init(onProgress) {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this._master = this.ctx.createGain();
    this._master.gain.value = 1;
    this._master.connect(this.ctx.destination);
    this._musicBus = this.ctx.createGain();
    this._sfxBus = this.ctx.createGain();
    this._musicBus.connect(this._master);
    this._sfxBus.connect(this._master);
    this._musicBus.gain.value = this.musicVol;
    this._sfxBus.gain.value = this.sfxVol;

    const EMBED = window.AUDIO_DATA || {};
    let done = 0;
    await Promise.all(MANIFEST.map(async (m) => {
      try {
        let raw;
        if (EMBED[m.id]) {
          raw = await (await fetch(EMBED[m.id])).arrayBuffer();
        } else {
          const resp = await fetch(m.src);
          if (!resp.ok) throw new Error('http ' + resp.status);
          raw = await resp.arrayBuffer();
        }
        const buf = await this.ctx.decodeAudioData(raw);
        this.buffers.set(m.id, { buf, meta: m });
      } catch (e) {
        console.warn('[audio] missing or bad:', m.id, e.message);
      } finally {
        done += 1;
        if (onProgress) onProgress(done / MANIFEST.length);
      }
    }));
  }

  unlock() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this._unlocked = true;
  }

  setMusicOn(on) {
    this.musicOn = on;
    if (this._musicBus) this._musicBus.gain.value = on ? this.musicVol : 0;
    if (!on) this.stopBgm();
    else if (this.currentBgm) { const id = this.currentBgm; this.currentBgm = null; this.playBgm(id); }
  }

  setSfxOn(on) {
    this.sfxOn = on;
    if (this._sfxBus) this._sfxBus.gain.value = on ? this.sfxVol : 0;
  }

  playBgm(id) {
    if (!this.ctx || !this.musicOn) { this.currentBgm = id; return; }
    if (this.currentBgm === id) return;
    this.stopBgm();
    this.currentBgm = id;
    const entry = this.buffers.get(id);
    if (!entry) return;
    const src = this.ctx.createBufferSource();
    src.buffer = entry.buf;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    src.connect(g).connect(this._musicBus);
    src.start();
    g.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 0.8);
    this._bgm = { src, g };
  }

  stopBgm() {
    if (this._bgm) {
      try {
        const { src, g } = this._bgm;
        g.gain.cancelScheduledValues(this.ctx.currentTime);
        g.gain.setValueAtTime(g.gain.value, this.ctx.currentTime);
        g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.3);
        src.stop(this.ctx.currentTime + 0.35);
      } catch (e) { /* already stopped */ }
      this._bgm = null;
    }
  }

  play(id, { rate = 1, volume = 1, loop = false } = {}) {
    if (!this.ctx || !this.sfxOn) return null;
    const entry = this.buffers.get(id);
    if (!entry) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = entry.buf;
    src.playbackRate.value = rate;
    src.loop = loop;
    const g = this.ctx.createGain();
    g.gain.value = volume;
    src.connect(g).connect(this._sfxBus);
    src.start();
    return { src, g };
  }
}

export const Audio = new AudioEngine();
export default Audio;
