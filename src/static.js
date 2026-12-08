// Fichiers fixes servis par le site (intégrés au code au moment de la mise en ligne)
import siteCss from '../public/css/site.css';
import siteJs from '../public/js/site.js';
import returnsJs from '../public/js/returns.js';
import contactJs from '../public/js/contact.js';
import terminalJs from '../public/js/terminal.js';
import terminalCss from '../public/css/terminal.css';
import seasonsJs from '../public/js/seasons.js';
import giftcardJs from '../public/js/giftcard.js';
import payJs from '../public/js/pay.js';
import adminCss from '../public/css/admin.css';
import adminJs from '../public/js/admin.js';
import adminSw from '../public/js/admin-sw.js';
import editorJs from '../public/js/editor.js';
import editorFrameJs from '../public/js/editor-frame.js';
import statsJs from '../public/js/stats.js';
import globeDataJs from '../public/js/globe-data.js';
import wrappedJs from '../public/js/wrapped.js';
import wrappedCss from '../public/css/wrapped.css';
import gateJs from '../public/js/gate.js';
import gateCss from '../public/css/gate.css';
import robotoMono from '../public/fonts/roboto-mono-400.woff2';
import robotoMono700 from '../public/fonts/roboto-mono-700.woff2';
import openSans400 from '../public/fonts/open-sans-400.woff2';
import openSans700 from '../public/fonts/open-sans-700.woff2';
import adminIcon180 from '../public/img/admin-icon-180.png';
import adminIcon192 from '../public/img/admin-icon-192.png';
import adminIcon512 from '../public/img/admin-icon-512.png';
import atelierJs from '../public/js/atelier.js';
import atelierCss from '../public/css/atelier.css';
import bgcutJs from '../public/js/bgcut-worker.js';
import atMr from '../public/img/atelier/mr.png';
import atCol from '../public/img/atelier/col.png';
import atStripe from '../public/img/atelier/stripe.png';
import atPay from '../public/img/atelier/pay.png';
import adminManifest from '../public/admin.webmanifest';
import leafletJs from '../public/vendor/leaflet.js';
import leafletCss from '../public/vendor/leaflet.css';
import mp4MuxerJs from '../public/vendor/mp4-muxer.js';

const year = 'public, max-age=31536000, immutable';
const files = {
  '/css/site.css': [siteCss, 'text/css; charset=utf-8', 'public, max-age=3600'],
  '/js/site.js': [siteJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/js/terminal.js': [terminalJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/css/terminal.css': [terminalCss, 'text/css; charset=utf-8', 'public, max-age=3600'],
  '/js/seasons.js': [seasonsJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/js/giftcard.js': [giftcardJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/js/pay.js': [payJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/js/returns.js': [returnsJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/js/contact.js': [contactJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/admin.css': [adminCss, 'text/css; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/admin.js': [adminJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  // Notifications de l'admin : doit pouvoir agir sur tout /admin
  '/admin-assets/sw.js': [adminSw, 'text/javascript; charset=utf-8', 'no-cache', { 'service-worker-allowed': '/admin' }],
  '/admin-assets/editor.js': [editorJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/editor-frame.js': [editorFrameJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/stats.js': [statsJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/wrapped.js': [wrappedJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/wrapped.css': [wrappedCss, 'text/css; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/gate.js': [gateJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/gate.css': [gateCss, 'text/css; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/globe-data.js': [globeDataJs, 'text/javascript; charset=utf-8', 'public, max-age=86400'],
  '/admin-assets/icon-180.png': [adminIcon180, 'image/png', 'public, max-age=86400'],
  '/admin-assets/icon-192.png': [adminIcon192, 'image/png', 'public, max-age=86400'],
  '/admin-assets/icon-512.png': [adminIcon512, 'image/png', 'public, max-age=86400'],
  '/admin-assets/atelier.js': [atelierJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/atelier.css': [atelierCss, 'text/css; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/bgcut-worker.js': [bgcutJs, 'text/javascript; charset=utf-8', 'public, max-age=3600'],
  '/admin-assets/atelier/mr.png': [atMr, 'image/png', 'public, max-age=86400'],
  '/admin-assets/atelier/col.png': [atCol, 'image/png', 'public, max-age=86400'],
  '/admin-assets/atelier/stripe.png': [atStripe, 'image/png', 'public, max-age=86400'],
  '/admin-assets/atelier/pay.png': [atPay, 'image/png', 'public, max-age=86400'],
  '/admin-assets/manifest.webmanifest': [adminManifest, 'application/manifest+json; charset=utf-8', 'public, max-age=3600'],
  '/vendor/leaflet.js': [leafletJs, 'text/javascript; charset=utf-8', 'public, max-age=604800'],
  '/vendor/leaflet.css': [leafletCss, 'text/css; charset=utf-8', 'public, max-age=604800'],
  '/vendor/mp4-muxer.js': [mp4MuxerJs, 'text/javascript; charset=utf-8', 'public, max-age=604800'],
  '/fonts/roboto-mono-400.woff2': [robotoMono, 'font/woff2', year],
  '/fonts/roboto-mono-700.woff2': [robotoMono700, 'font/woff2', year],
  '/fonts/open-sans-400.woff2': [openSans400, 'font/woff2', year],
  '/fonts/open-sans-700.woff2': [openSans700, 'font/woff2', year],
};

export function serveStatic(path) {
  const f = files[path];
  if (!f) return null;
  return new Response(f[0], { headers: { 'content-type': f[1], 'cache-control': f[2], ...(f[3] || {}) } });
}
