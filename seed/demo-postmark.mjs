// Données de démonstration pour tester Postmark (même chose que le bouton de l'admin : Postmark → Réglages)
// node seed/demo-postmark.mjs sortie.sql
import { writeFileSync } from 'node:fs';
import { demoSql } from '../src/demo.js';

const out = demoSql();
writeFileSync(process.argv[2] || 'demo-postmark.sql', out.join('\n') + '\n');
console.log(out.length, 'requêtes');
