import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { helpFor, type ExerciseCode } from '@ludoskul/shared';
import { catalogRows } from './catalog.js';

const dir = dirname(fileURLToPath(import.meta.url));
const badges = JSON.parse(readFileSync(join(dir, 'seeds', 'badges.json'), 'utf8')) as Array<{
    code: string;
    name: string;
    description: string;
    xpBonus: number;
    icon: string;
}>;

const prisma = new PrismaClient();
const rows = catalogRows();

// Idempotent (upsert par code) : 44 exercices lus directement depuis EXERCISES (shared).
for (const e of rows) {
    const help = (helpFor(e.code as ExerciseCode) ?? { rule: e.description, examples: [] }) as object;
    const data = {
        name: e.name,
        description: e.description,
        category: e.category,
        icon: e.icon,
        color: e.color,
        config: e.config,
        help,
        isActive: e.isActive,
        order: e.order,
    };
    await prisma.exercise.upsert({ where: { code: e.code }, update: data, create: { code: e.code, ...data } });
}

for (const b of badges) {
    // `requires` (badges pros 9-14) reste servi par GET /api/badges depuis le référentiel JSON (07-§5, 17-§3).
    await prisma.badge.upsert({
        where: { code: b.code },
        update: { name: b.name, description: b.description, xpBonus: b.xpBonus, icon: b.icon },
        create: { code: b.code, name: b.name, description: b.description, xpBonus: b.xpBonus, icon: b.icon },
    });
}

const active = rows.filter((e) => e.isActive).length;
console.warn(`seed OK: ${rows.length} exercices (${active} actifs), ${badges.length} badges`);
await prisma.$disconnect();
