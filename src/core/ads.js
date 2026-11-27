/**
 * Ads module — reads config/ads.config.js and exposes a stable bridge API.
 * With the placeholder network it no-ops (but still fires SDK analytics
 * events), so a real SDK can be dropped in without touching game code.
 */
import ADS_CONFIG from '../../config/ads.config.js';
import { SDK } from '../sdk/sdk.js';

const state = { lastInterstitial: 0, roundCounter: 0 };

function log(...args) { if (ADS_CONFIG.debug) console.log('[ads]', ...args); }

export const Ads = {
  config: ADS_CONFIG,

  enabled() { return ADS_CONFIG.enabled; },

  /** Called when a round finishes — decides interstitial timing. */
  onRoundEnd() {
    state.roundCounter++;
    const f = ADS_CONFIG.frequency;
    if (ADS_CONFIG.enabled && state.roundCounter % f.interstitialEveryNRounds === 0) {
      this.showInterstitial('interstitial_round');
    }
  },

  showInterstitial(slotId) {
    const slot = ADS_CONFIG.slots[slotId];
    if (!slot || !slot.enabled) return;
    const now = Date.now();
    if (now - state.lastInterstitial < ADS_CONFIG.frequency.minInterval * 1000) {
      log('interstitial skipped (frequency cap)', slotId);
      return;
    }
    state.lastInterstitial = now;
    SDK.track('ad_request', { slot: slotId, type: slot.type });
    // TODO(ad-network): replace with real SDK call, e.g.
    //   window.gdsdk && window.gdsdk.showAd();
    log('interstitial shown (placeholder)', slotId);
    SDK.track('ad_complete', { slot: slotId, type: slot.type, result: 'done' });
  },

  showRewarded(slotId) {
    return new Promise((resolve) => {
      const slot = ADS_CONFIG.slots[slotId];
      if (!slot || !slot.enabled) { resolve(false); return; }
      const now = Date.now();
      if (now - state.lastInterstitial < ADS_CONFIG.frequency.rewardedCooldown * 1000) {
        resolve(false); return;
      }
      state.lastInterstitial = now;
      SDK.track('ad_request', { slot: slotId, type: 'rewarded' });
      log('rewarded shown (placeholder)', slotId);
      SDK.track('ad_complete', { slot: slotId, type: 'rewarded', result: 'done' });
      resolve(true);
    });
  },

  showBanner(slotId, container) {
    const slot = ADS_CONFIG.slots[slotId];
    if (!slot || !slot.enabled || !container) return;
    log('banner mounted (placeholder)', slotId);
  },
};

export default Ads;
