/**
 * domains.config.js — domain lock.
 * The game runs only on localhost and pipygames.com; any other host sees
 * a notice for redirectDelay seconds, then is redirected to the official site.
 */
const DOMAINS_CONFIG = {
  enabled: true,
  allowedHosts: [
    'localhost',
    '127.0.0.1',
    'pipygames.com',
    'www.pipygames.com',
  ],
  redirectUrl: 'https://pipygames.com/',
  redirectDelay: 3, // seconds before redirecting unauthorized hosts
  message: 'This game can only be played on the official site. Redirecting…',
};

export default DOMAINS_CONFIG;
