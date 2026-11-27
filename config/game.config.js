/**
 * game.config.js — global tuning for Fruit Slasher
 * World is a fixed 1920x1080 stage, scaled to fit the viewport.
 */
const GAME_CONFIG = {
  world: {
    width: 1920,
    height: 1080,
    theme: 'orchard',              // art theme id (see src/art/background.js)
  },

  physics: {
    gravity: 1500,                 // px/s^2
    tossVyMin: -1450,              // upward launch speed range
    tossVyMax: -1750,
    tossVx: 420,                   // max horizontal launch speed
    spinMin: -4.2,                 // rad/s angular velocity range
    spinMax: 4.2,
    wallBounce: 0.82,              // energy kept when bouncing off side/top walls
    wallInset: 26,                 // wall thickness used for bouncing (px)
    spawnY: 1210,                  // fruits launch from just below the screen
    marginX: 140,                  // horizontal spawn margins
  },

  fruits: {
    radius: 84,                    // base collision radius (px)
    radiusJitter: 14,
    bombRadius: 88,
    maxOnScreen: 9,
  },

  slicing: {
    minSegment: 3,                 // min pointer travel (px) to count as a cut
    trailLife: 0.14,               // seconds a blade point stays visible
    trailWidth: 30,                // blade ribbon width at the head
    swipeSoundSpeed: 900,          // px/s to play the whoosh
    swipeSoundGap: 0.09,           // min seconds between whooshes
  },

  timer: {
    startSeconds: 30,              // classic rule: round starts at 0:30
    bonusPerFruit: 1,              // +1s for every sliced fruit
    maxSeconds: 120,               // display/physics cap
    warnAt: 10,                    // red pulse + ticking under this
  },

  lives: {
    start: 3,                      // 3 hearts, like the original
    max: 3,
  },

  combo: {
    window: 0.25,                  // seconds between cuts to chain
    minCount: 3,                   // fruits needed to trigger COMBO xN
    bonusPerFruit: 10,             // score += N * 10
  },

  spawning: {
    firstDelay: 0.6,
    // difficulty is interpolated through config/levels.js waves by elapsed round time
    useWaves: true,
  },

  difficulty: {
    bombChanceStart: 0.08,         // probability a toss is a bomb (wave 1)
    bombChanceEnd: 0.20,           // at the last wave
    multiTossStart: 0.12,          // chance of a double toss (wave 1)
    multiTossEnd: 0.55,
    tripleTossStart: 0.0,
    tripleTossEnd: 0.22,
  },

  effects: {
    juiceCount: 14,                // droplets per sliced fruit
    juiceSpeed: [220, 760],
    splashLife: 0.55,
    shakeOnExplosion: 26,          // px
    flashOnExplosion: 0.85,        // 0..1 white flash strength
    hitVignette: 0.55,
  },

  ui: {
    hudScale: 1.0,
    heartSize: 74,
    showFps: false,
  },

  dev: {
    autoDemo: false,               // ?autodemo=1 — bot plays for GIF capture
  },
};

export default GAME_CONFIG;
