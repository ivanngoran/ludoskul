import { playerLevel } from '@ludoskul/shared/catalog';

/** Progression du niveau joueur (07-§5 : niveau = floor(sqrt(xp/100)) + 1). */
export function levelProgress(xp: number) {
    const level = playerLevel(xp);
    const start = (level - 1) ** 2 * 100;
    const next = level ** 2 * 100;
    return { level, start, next, inLevel: xp - start, span: next - start };
}
