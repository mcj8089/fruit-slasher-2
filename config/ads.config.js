/**
 * ads.config.js — ad SDK placeholder wiring.
 * All slots are disabled until a real ad account is connected; the game
 * calls Ads.* bridges at the right moments so integration is drop-in.
 */
const ADS_CONFIG = {
  enabled: false,                 // master switch — flip on with a real network
  network: 'placeholder',         // e.g. 'gdsdk' / 'adinplay' / 'gamemonetize'
  debug: false,

  slots: {
    // Shown between rounds (game over -> restart / menu).
    interstitial_round: {
      type: 'interstitial',
      enabled: true,
      id: 'interstitial-round-001',
    },
    // Optional: offer a rewarded ad to restore one heart once per round.
    rewarded_extra_heart: {
      type: 'rewarded',
      enabled: false,             // disabled — classic rules keep 3 hearts fixed
      id: 'rewarded-heart-001',
    },
    banner_menu: {
      type: 'banner',
      enabled: false,
      id: 'banner-menu-001',
      size: '728x90',
    },
  },

  frequency: {
    interstitialEveryNRounds: 3,  // show interstitial at most every N finished rounds
    minInterval: 90,              // seconds between two interstitials
    rewardedCooldown: 120,        // seconds between rewarded offers
  },
};

export default ADS_CONFIG;
