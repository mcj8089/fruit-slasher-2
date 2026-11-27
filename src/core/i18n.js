/**
 * i18n module — resolves strings from config/locales.js by current language.
 */
import { LOCALES, getLocale } from '../../config/locales.js';

let current = getLocale();

export const I18N = {
  get lang() { return current; },
  t(key, params) {
    let s = (LOCALES[current] && LOCALES[current][key]) ?? (LOCALES.en[key] ?? key);
    if (params) {
      for (const k of Object.keys(params)) s = s.replaceAll(`{${k}}`, params[k]);
    }
    return s;
  },
};

export function t(key, params) { return I18N.t(key, params); }
export default I18N;
