// Envoie les images de départ (logo + photos produit) dans le stockage R2.
import { execFileSync } from 'node:child_process';
const flag = process.argv.includes('--remote') ? '--remote' : '--local';
const files = [
  ['logo.png', 'seed/media/logo.png'],
  ['logo-360.gif', 'seed/media/logo-360.gif'],
  ['products/necklace-1.png', 'seed/media/necklace-1.png'],
  ['products/necklace-2.png', 'seed/media/necklace-2.png'],
  ['products/necklace-3.png', 'seed/media/necklace-3.png'],
];
for (const [key, file] of files) {
  execFileSync('npx', ['wrangler', 'r2', 'object', 'put', `loco-shop-media/${key}`, '--file', file, flag], { stdio: 'inherit' });
}
