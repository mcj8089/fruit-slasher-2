/**
 * Save module — persistent best score & settings via localStorage.
 */
const NS = 'fruit-slasher.';
const KEY = NS + 'save.v1';

const DEFAULTS = {
  best: 0,            // best score ever
  lastScore: 0,       // last finished round
  rounds: 0,          // rounds played
  totalFruits: 0,     // lifetime sliced fruits
  bestCombo: 0,       // best combo chain
  guideDone: false,   // tutorial completed once
  musicOn: true,
  sfxOn: true,
  nickname: '',
};

export const Save = {
  data: null,
  load() {
    if (this.data) return this.data;
    try {
      const raw = localStorage.getItem(KEY);
      this.data = raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
    } catch (e) {
      this.data = { ...DEFAULTS };
    }
    return this.data;
  },
  persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* private mode */ }
  },
  /** Record a finished round; returns whether it was a new record. */
  finishRound(score, bestCombo) {
    const d = this.load();
    d.lastScore = score;
    d.rounds += 1;
    d.totalFruits += score;
    if (bestCombo > (d.bestCombo || 0)) d.bestCombo = bestCombo;
    let record = false;
    if (score > d.best) { d.best = score; record = true; }
    this.persist();
    return record;
  },
};

export default Save;
