/**
 * Domain lock — the game may only run on whitelisted hosts.
 * Any unauthorized host sees a notice for N seconds, then gets redirected.
 */
import DOMAINS_CONFIG from '../../config/domains.config.js';

export function enforceDomainLock() {
  if (!DOMAINS_CONFIG.enabled) return;
  // file:// (local single-file dist) and other non-http schemes always run
  if (!/^https?:$/.test(location.protocol)) return;
  let host = location.hostname.toLowerCase();
  if (host.startsWith('www.')) host = host.slice(4);
  const ok = DOMAINS_CONFIG.allowedHosts.some((h) => h === host || host === h.replace('www.', ''));
  if (ok) return;

  // Unauthorized host: show a themed notice, then bounce to the official site.
  const notice = document.createElement('div');
  notice.id = 'domain-notice';
  notice.innerHTML = `
    <div class="dn-box">
      <div class="dn-icon">&#9763;</div>
      <div class="dn-msg">${DOMAINS_CONFIG.message}</div>
      <div class="dn-site">pipygames.com</div>
    </div>`;
  document.body.appendChild(notice);
  setTimeout(() => {
    location.href = DOMAINS_CONFIG.redirectUrl;
  }, DOMAINS_CONFIG.redirectDelay * 1000);
  throw new Error('[DomainLock] Unauthorized host: ' + host);
}

export default enforceDomainLock;
