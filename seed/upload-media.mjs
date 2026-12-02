// Envoie les images de départ (logo + photos produit) dans le stockage R2.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const flag = process.argv.includes('--remote') ? '--remote' : '--local';
const files = [
  ['favicon.png', 'seed/media/favicon.png'],
  ['logo-360.gif', 'seed/media/logo-360.gif'],
  ['products/necklace-1.webp', 'seed/media/necklace-1.webp'],
  ['products/necklace-2.webp', 'seed/media/necklace-2.webp'],
  ['products/necklace-3.webp', 'seed/media/necklace-3.webp'],
  ...readdirSync('seed/media/flags').filter((f) => f.endsWith('.svg')).map((f) => [`flags/${f}`, `seed/media/flags/${f}`]),
  ...readdirSync('seed/media/fonts').filter((f) => f.endsWith('.woff2')).map((f) => [`fonts/${f}`, `seed/media/fonts/${f}`]),
];
for (const [key, file] of files) {
  execFileSync('npx', ['wrangler', 'r2', 'object', 'put', `loco-shop-media/${key}`, '--file', file, flag], { stdio: 'inherit' });
}
