// Bandeau d'annonce (plusieurs messages qui défilent) et bandeau cookies
import { safeHref } from './menus.js';

export const BANNER_INTERVALS = [3, 4, 5, 6, 8, 10];
export const DEFAULT_BANNER_INTERVAL = 5; // assez long pour lire une phrase, assez court pour voir défiler

const str = (v, max) => String(v ?? '').trim().slice(0, max);

export const cleanBannerMessages = (list) => (Array.isArray(list) ? list : []).slice(0, 8)
  .map((m) => ({ text: str(m?.text, 200), link_text: str(m?.link_text, 40), link: safeHref(m?.link || '') }));

// Messages du bandeau ; reprend l'ancien message unique s'il n'y a pas encore de liste
export function bannerMessages(settings) {
  if (settings.banner_messages) {
    try { return cleanBannerMessages(JSON.parse(settings.banner_messages)); } catch { /* ancien format */ }
  }
  return settings.banner_text ? [{ text: settings.banner_text, link_text: settings.banner_link_text || '', link: settings.banner_link || '' }] : [];
}

export const bannerInterval = (settings) => {
  const n = Number(settings.banner_interval);
  return BANNER_INTERVALS.includes(n) ? n : DEFAULT_BANNER_INTERVAL;
};

export const DEFAULT_COOKIE_TEXT = 'We only use essential cookies and storage to run this site (your cart and checkout). No advertising or tracking cookies.';
export const cookieBanner = (settings) => (settings.cookie_banner === '0' ? null : { text: settings.cookie_text || DEFAULT_COOKIE_TEXT });
