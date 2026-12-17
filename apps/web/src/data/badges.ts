/** Les 39 badges de 07-§5 (repli d'affichage si l'API est injoignable ; le serveur fait foi). */
export interface BadgeDef {
    code: string;
    name: string;
    emoji: string;
    description: string;
}

export const BADGES: BadgeDef[] = [
    { code: 'FIRST_STEP', name: 'Premier pas', emoji: '👣', description: 'Finir un niveau 1' },
    { code: 'STREAK_5', name: 'Série 5', emoji: '🔥', description: '5 bonnes réponses d’affilée' },
    { code: 'STREAK_10', name: 'Série 10', emoji: '🌋', description: '10 bonnes réponses d’affilée' },
    { code: 'FLAWLESS_LEVEL', name: 'Sans faute', emoji: '🎯', description: '3/3 sur un niveau' },
    { code: 'SPEEDY', name: 'Rapide', emoji: '⚡', description: '3 réponses éclair dans un niveau' },
    { code: 'SURVIVOR', name: 'Survivant', emoji: '🛟', description: 'Finir un niveau avec 1 vie' },
    { code: 'MARATHON', name: 'Marathon', emoji: '🏃', description: 'Finir les 15 niveaux d’un exercice' },
    { code: 'PERFECT', name: 'Perfection', emoji: '💎', description: '45 bonnes réponses sur 45' },
    { code: 'CALC_PRO', name: 'Calculateur Pro', emoji: '🧮', description: 'Addition, soustraction, multiplication et division 15/15' },
    { code: 'GEOMETER', name: 'Géomètre', emoji: '📐', description: 'Formes, solides, propriétés et symétrie 15/15' },
    { code: 'NUMERATION_PRO', name: 'Numération Pro', emoji: '🔢', description: 'Comparaison, fractions, décimaux et pourcentages 15/15' },
    { code: 'MEASURES_PRO', name: 'Mesures Pro', emoji: '📏', description: 'Heures, mesures et monnaie 15/15' },
    { code: 'LOGICIAN', name: 'Logicien', emoji: '🧩', description: 'Suites et problèmes 15/15' },
    { code: 'POLYVALENT', name: 'Polyvalent Maths', emoji: '🌈', description: 'Les 26 exercices de maths 15/15' },
    { code: 'EARLY_BIRD', name: 'Tôt', emoji: '🌅', description: 'Jouer avant 8 h' },
    { code: 'NIGHT_OWL', name: 'Tard', emoji: '🦉', description: 'Jouer après 20 h' },
    { code: 'REGULAR_3', name: 'Régulier (3 j)', emoji: '📅', description: '3 jours de suite' },
    { code: 'REGULAR_7', name: 'Régulier (7 j)', emoji: '🗓️', description: '7 jours de suite' },
    { code: 'TOP_100', name: 'Top 100 hebdo', emoji: '🏅', description: 'Top 100 de la semaine en Arcade' },
    { code: 'TOP_10', name: 'Top 10 hebdo', emoji: '🥈', description: 'Top 10 de la semaine en Arcade' },
    { code: 'TOP_1', name: 'Numéro 1 hebdo', emoji: '🥇', description: 'Premier de la semaine en Arcade' },
    { code: 'WORKER', name: 'Bosseur', emoji: '🛠️', description: '50 questions d’entraînement dans la semaine' },
    { code: 'PERSEVERANT', name: 'Persévérant', emoji: '🐢', description: '3 blocs d’affilée au même niveau' },
    { code: 'READY_ARCADE', name: 'Prêt pour l’Arcade', emoji: '🚦', description: '80 % sur 2 blocs d’entraînement' },
    { code: 'EXPLORER_3', name: 'Explorateur', emoji: '🧭', description: 'Un niveau fini dans 3 exercices' },
    { code: 'EXPLORER_6', name: 'Aventurier', emoji: '🗺️', description: 'Un niveau fini dans 6 exercices' },
    { code: 'FAITHFUL_10', name: 'Fidèle', emoji: '🤝', description: '10 parties d’Arcade terminées' },
    { code: 'MARATHON_3', name: 'Triple marathon', emoji: '🏆', description: '15/15 dans 3 exercices' },
    { code: 'FLAWLESS_5', name: 'Sans faute ×5', emoji: '🎖️', description: '5 niveaux sans faute' },
    { code: 'SPEED_DEMON', name: 'Éclair', emoji: '🌩️', description: '10 réponses éclair en Arcade' },
    { code: 'COMEBACK', name: 'Revanche', emoji: '💪', description: 'Réussir un niveau après 2 essais ratés' },
    { code: 'TRAINING_100', name: 'Assidu', emoji: '📘', description: '100 questions d’entraînement' },
    { code: 'TRAINING_500', name: 'Infatigable', emoji: '📚', description: '500 questions d’entraînement' },
    { code: 'MENTOR', name: 'Grand frère', emoji: '👨‍👧', description: 'Parent : 2 profils enfants créés' },
    { code: 'CURIOUS', name: 'Curieux', emoji: '🔎', description: 'Ouvrir l’aide 5 fois' },
    { code: 'LISTENER', name: 'Auditeur', emoji: '🎧', description: '10 lectures à voix haute' },
    { code: 'WEEKEND_WARRIOR', name: 'Guerrier du week-end', emoji: '🛡️', description: 'Finir un niveau d’Arcade le week-end' },
    { code: 'PERFECT_LEVEL_3', name: 'Triple sans faute', emoji: '🌟', description: '3 niveaux sans faute d’affilée' },
    { code: 'LOYAL_30', name: 'Loyal', emoji: '👑', description: '30 jours de suite' },
];

const BY_CODE = new Map(BADGES.map((b) => [b.code, b]));

export function badgeDef(code: string): BadgeDef {
    return BY_CODE.get(code) ?? { code, name: code, emoji: '🏅', description: '' };
}
