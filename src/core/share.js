/**
 * Social share module.
 *  - Mobile: native Web Share API first (system sheet covers every app).
 *  - Desktop: official share URLs for Facebook / X / Reddit / WhatsApp /
 *    Telegram / LinkedIn (opened in a new tab).
 *  - TikTok / Instagram / YouTube: no web intent exists — generate a themed
 *    share card (canvas snapshot + nickname + QR + site url) and guide the
 *    user to save it & paste the link.
 * Every share action is tracked through the SDK.
 */
import { SDK } from '../sdk/sdk.js';
import { t } from './i18n.js';
import { drawQR } from './qr.js';

export const SITE_URL = 'https://pipygames.com';
export const GAME_TITLE = 'Fruit Slasher';

export const PLATFORMS = [
  { id: 'facebook',  name: 'Facebook',  color: '#1877f2' },
  { id: 'x',         name: 'X',         color: '#111111' },
  { id: 'reddit',    name: 'Reddit',    color: '#ff4500' },
  { id: 'whatsapp',  name: 'WhatsApp',  color: '#25d366' },
  { id: 'telegram',  name: 'Telegram',  color: '#229ed9' },
  { id: 'linkedin',  name: 'LinkedIn',  color: '#0a66c2' },
  { id: 'tiktok',    name: 'TikTok',    color: '#010101' },
  { id: 'youtube',   name: 'YouTube',   color: '#ff0000' },
  { id: 'instagram', name: 'Instagram', color: '#e1306c' },
];

const CARD_ONLY = new Set(['tiktok', 'youtube', 'instagram']);

function shareUrlFor(id, url, text) {
  switch (id) {
    case 'facebook':  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    case 'x':         return `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    case 'reddit':    return `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text)}`;
    case 'whatsapp':  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text + ' ' + url)}`;
    case 'telegram':  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    case 'linkedin':  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    default: return null;
  }
}

export const Share = {
  /** Main entry — called by the share panel with the game snapshot canvas. */
  async share({ platform, snapshot, score, nickname }) {
    const nick = (nickname || '').trim();
    const text = t('share_text', { score })
      + (nick ? ' ' + nick + ' ' + t('share_invite') : '');
    SDK.track('share', { platform, score, nickname: nick, result: 'start' });

    // 1) Web Share API (mobile only) — include the card image when possible.
    //    Desktop keeps the per-platform web intents per spec.
    const isMobile = matchMedia('(pointer: coarse)').matches
      || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    if (isMobile && navigator.share) {
      try {
        const payload = { title: GAME_TITLE, text, url: SITE_URL };
        if (snapshot && navigator.canShare) {
          const blob = await this.canvasToBlob(snapshot);
          if (blob) {
            const file = new File([blob], 'fruit-slasher.png', { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) payload.files = [file];
          }
        }
        await navigator.share(payload);
        SDK.track('share', { platform: 'native', score, result: 'ok' });
        return { ok: true, mode: 'native' };
      } catch (e) {
        if (e && e.name === 'AbortError') { SDK.track('share', { platform: 'native', result: 'cancel' }); return { ok: false, mode: 'native', cancel: true }; }
        // fall through to per-platform flow
      }
    }

    // 2) Card-only platforms: produce the card and copy the link.
    if (CARD_ONLY.has(platform)) {
      const card = await this.makeShareCard(snapshot, score, nick, platform);
      this.downloadCard(card, platform);
      SDK.track('share', { platform, score, result: 'card' });
      return { ok: true, mode: 'card', platform };
    }

    // 3) Desktop web intents.
    const url = shareUrlFor(platform, SITE_URL, text);
    if (url) {
      window.open(url, '_blank', 'noopener,width=680,height=560');
      SDK.track('share', { platform, score, result: 'intent' });
      return { ok: true, mode: 'intent', platform };
    }
    return { ok: false, mode: 'none' };
  },

  async canvasToBlob(canvas) {
    if (!canvas) return null;
    return new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
  },

  /**
   * Compose the share card: game snapshot framed in a juicy orchard card
   * (sunny orchard gradient + watermelon trim), "@nick invites you…",
   * logo, QR.
   */
  async makeShareCard(snapshot, score, nickname, platform = '') {
    const W = 720, H = 1080;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');

    // background: sunny orchard gradient + leafy trim
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#8ed24a'); bg.addColorStop(0.42, '#5cb831'); bg.addColorStop(1, '#2c7d1e');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    // soft sun glow top-right
    const sun = g.createRadialGradient(W - 90, 80, 10, W - 90, 80, 300);
    sun.addColorStop(0, 'rgba(255,244,180,0.9)');
    sun.addColorStop(1, 'rgba(255,244,180,0)');
    g.fillStyle = sun; g.fillRect(0, 0, W, 420);

    // decorative corner fruits
    const dot = (cx, cy, r, c1, c2) => {
      const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
      gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      g.fillStyle = gr;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    };
    dot(52, 52, 20, '#ff8d8d', '#d3222a');
    dot(W - 52, 52, 20, '#ffe680', '#f3a712');
    dot(52, H - 52, 20, '#d2ff9e', '#67c11e');
    dot(W - 52, H - 52, 20, '#e7c6ff', '#8d38c9');
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
    g.strokeRect(14, 14, W - 28, H - 28);

    // game snapshot in a white-rind frame (watermelon style)
    const sx = 60, sy = 130, sw = W - 120, sh = sw * 9 / 16;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
    g.fillStyle = '#1e5c12'; g.fillRect(sx - 10, sy - 10, sw + 20, sh + 20);
    g.fillStyle = '#fff8e6'; g.fillRect(sx - 5, sy - 5, sw + 10, sh + 10);
    g.restore();
    if (snapshot) {
      g.save();
      g.beginPath(); g.rect(sx, sy, sw, sh); g.clip();
      const scale = Math.max(sw / snapshot.width, sh / snapshot.height);
      const dw = snapshot.width * scale, dh = snapshot.height * scale;
      g.drawImage(snapshot, sx + (sw - dw) / 2, sy + (sh - dh) / 2, dw, dh);
      g.restore();
    } else {
      g.fillStyle = '#3a6b21'; g.fillRect(sx, sy, sw, sh);
    }

    // title band
    g.textAlign = 'center';
    g.font = '900 68px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif';
    g.lineJoin = 'round';
    g.strokeStyle = '#1e5c12'; g.lineWidth = 14;
    g.strokeText('FRUIT SLASHER', W / 2, 92);
    g.fillStyle = '#ffe83d';
    g.fillText('FRUIT SLASHER', W / 2, 92);

    // score + invite copy
    g.fillStyle = '#fff';
    g.font = '900 56px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif';
    g.strokeStyle = 'rgba(23,64,12,0.85)'; g.lineWidth = 10;
    g.strokeText(String(score) + ' PTS', W / 2, sy + sh + 88);
    g.fillText(String(score) + ' PTS', W / 2, sy + sh + 88);
    g.font = '600 30px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif';
    const invite = (nickname ? '@' + nickname + ' ' : '') + t('share_invite');
    g.strokeStyle = 'rgba(23,64,12,0.8)'; g.lineWidth = 7;
    g.strokeText(invite, W / 2, sy + sh + 142);
    g.fillText(invite, W / 2, sy + sh + 142);

    // QR block
    const qrSize = drawQR(g, SITE_URL, W / 2 - 60, H - 250, 5, { fg: '#1e5c12', bg: '#fff8ea', quiet: 2 });
    g.fillStyle = '#ffffff';
    g.font = '700 30px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif';
    g.fillText('pipygames.com', W / 2, H - 40);
    if (platform) {
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.font = '500 22px "Arial Rounded MT Bold", "Microsoft YaHei", sans-serif';
      g.fillText(t('share_card_hint', { platform: platform.toUpperCase() }), W / 2, H - 268);
    }
    return c;
  },

  downloadCard(canvas, platform) {
    const a = document.createElement('a');
    a.download = `fruit-slasher-${platform || 'share'}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  },

  async copyLink() {
    try {
      await navigator.clipboard.writeText(SITE_URL);
      SDK.track('share_copy_link');
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = SITE_URL; document.body.appendChild(ta);
      ta.select(); document.execCommand('copy'); ta.remove();
      SDK.track('share_copy_link_fallback');
      return true;
    }
  },
};

export default Share;
