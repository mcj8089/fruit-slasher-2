/**
 * levels.js — difficulty waves for the endless score-attack round.
 * The engine interpolates smoothly between waves by elapsed round time,
 * so toss rate, multi-fruit chances and bomb ratio escalate the longer
 * the player survives — matching the original's ramping difficulty.
 */
const LEVELS = {
  // Each wave: t = seconds into the round where the wave is fully in effect.
  waves: [
    {
      id: 1,
      name: 'Orchard Morning',
      t: 0,
      spawnInterval: 1.5,     // seconds between tosses
      bombChance: 0.07,
      multiToss: 0.10,        // chance of 2 fruits at once
      tripleToss: 0.0,
      tossSpread: 0.75,       // multiplier on launch speed variance
    },
    {
      id: 2,
      name: 'Breezy Noon',
      t: 25,
      spawnInterval: 1.25,
      bombChance: 0.10,
      multiToss: 0.22,
      tripleToss: 0.04,
      tossSpread: 0.9,
    },
    {
      id: 3,
      name: 'Windy Harvest',
      t: 55,
      spawnInterval: 1.05,
      bombChance: 0.13,
      multiToss: 0.34,
      tripleToss: 0.10,
      tossSpread: 1.0,
    },
    {
      id: 4,
      name: 'Storm Season',
      t: 95,
      spawnInterval: 0.9,
      bombChance: 0.16,
      multiToss: 0.45,
      tripleToss: 0.16,
      tossSpread: 1.1,
    },
    {
      id: 5,
      name: 'Fruit Frenzy',
      t: 140,
      spawnInterval: 0.78,
      bombChance: 0.19,
      multiToss: 0.55,
      tripleToss: 0.22,
      tossSpread: 1.2,
    },
    {
      id: 6,
      name: 'Juice Volcano',
      t: 200,
      spawnInterval: 0.68,
      bombChance: 0.22,
      multiToss: 0.62,
      tripleToss: 0.28,
      tossSpread: 1.3,
    },
  ],

  // Fruit type weights by wave (relative). Cherry/strawberry are smaller & faster.
  fruitWeights: [
    { id: 'apple',       w: 3 },
    { id: 'greenapple',  w: 3 },
    { id: 'orange',      w: 3 },
    { id: 'lemon',       w: 2.5 },
    { id: 'pear',        w: 2.5 },
    { id: 'plum',        w: 2 },
    { id: 'cherry',      w: 2 },
    { id: 'strawberry',  w: 2 },
    { id: 'banana',      w: 2 },
  ],

  /** Pick a wave config (interpolated with the previous one) for time t. */
  at(t) {
    const ws = this.waves;
    if (t <= ws[0].t) return { ...ws[0] };
    for (let i = 0; i < ws.length; i++) {
      const a = ws[i];
      const b = ws[i + 1];
      if (!b || t < b.t) {
        if (!b) return { ...a };
        const k = (t - a.t) / (b.t - a.t);
        const lerp = (x, y) => x + (y - x) * k;
        return {
          id: b.id,
          name: b.name,
          spawnInterval: lerp(a.spawnInterval, b.spawnInterval),
          bombChance: lerp(a.bombChance, b.bombChance),
          multiToss: lerp(a.multiToss, b.multiToss),
          tripleToss: lerp(a.tripleToss, b.tripleToss),
          tossSpread: lerp(a.tossSpread, b.tossSpread),
        };
      }
    }
    return { ...ws[ws.length - 1] };
  },

  randomFruit(rng = Math.random) {
    const total = this.fruitWeights.reduce((s, f) => s + f.w, 0);
    let r = rng() * total;
    for (const f of this.fruitWeights) {
      r -= f.w;
      if (r <= 0) return f.id;
    }
    return 'apple';
  },
};

export default LEVELS;
