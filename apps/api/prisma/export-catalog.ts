import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogRows } from './catalog.js';

// Régénère seeds/exercises.json depuis EXERCISES (shared). Ne jamais éditer le JSON à la main.
const dir = dirname(fileURLToPath(import.meta.url));
writeFileSync(join(dir, 'seeds', 'exercises.json'), `${JSON.stringify(catalogRows(), null, 2)}\n`);
console.warn(`seeds/exercises.json régénéré : ${catalogRows().length} exercices`);
