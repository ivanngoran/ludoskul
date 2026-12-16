/** Avatars (07-§5 : 12 de base + 1 par tranche de 5 niveaux joueur). Emoji standard uniquement. */
export interface AvatarDef {
    id: string;
    emoji: string;
    name: string;
    /** Niveau joueur requis. */
    minLevel: number;
}

export const AVATARS: AvatarDef[] = [
    { id: 'owl', emoji: '🦉', name: 'Hibou', minLevel: 1 },
    { id: 'fox', emoji: '🦊', name: 'Renard', minLevel: 1 },
    { id: 'panda', emoji: '🐼', name: 'Panda', minLevel: 1 },
    { id: 'lion', emoji: '🦁', name: 'Lion', minLevel: 1 },
    { id: 'frog', emoji: '🐸', name: 'Grenouille', minLevel: 1 },
    { id: 'turtle', emoji: '🐢', name: 'Tortue', minLevel: 1 },
    { id: 'octopus', emoji: '🐙', name: 'Pieuvre', minLevel: 1 },
    { id: 'unicorn', emoji: '🦄', name: 'Licorne', minLevel: 1 },
    { id: 'dolphin', emoji: '🐬', name: 'Dauphin', minLevel: 1 },
    { id: 'bee', emoji: '🐝', name: 'Abeille', minLevel: 1 },
    { id: 'giraffe', emoji: '🦒', name: 'Girafe', minLevel: 1 },
    { id: 'elephant', emoji: '🐘', name: 'Éléphant', minLevel: 1 },
    { id: 'chameleon', emoji: '🦎', name: 'Caméléon', minLevel: 5 },
    { id: 'dragon', emoji: '🐉', name: 'Dragon', minLevel: 10 },
    { id: 'robot', emoji: '🤖', name: 'Robot', minLevel: 15 },
    { id: 'astronaut', emoji: '🧑‍🚀', name: 'Astronaute', minLevel: 20 },
];

export function avatarEmoji(id: string | undefined | null): string {
    return AVATARS.find((a) => a.id === id)?.emoji ?? '🦉';
}
