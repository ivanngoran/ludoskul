import { subjectOfCategory, type ExerciseCategory, type ExerciseCode, type Subject } from '../types/index.js';

export interface ExerciseMeta {
    code: ExerciseCode;
    name: string;
    /** Phrase d'accroche FR pour la carte d'accueil (≤90 car.). */
    description: string;
    category: ExerciseCategory;
    subject: Subject;
    icon: string;
    color: string;
    order: number;
    /** Exercice jouable (générateur + aide disponibles). */
    isActive: boolean;
    /** Faisait partie du pilote initial 6 exercices (13-§A). Conservé pour l'historique et les badges. */
    isPilot: boolean;
}

/** Pilote historique (13-§A). Depuis la décision M (2026-12-16), tout le catalogue est actif. */
export const PILOT_CODES: ExerciseCode[] = ['ADD', 'SUB', 'TAB', 'SHAPE_2D', 'TIME', 'SUITE'];

type Row = [ExerciseCode, string, string, ExerciseCategory, string];

export const CATEGORY_COLORS: Record<ExerciseCategory, string> = {
    CALCUL: '#ec6f1a',
    NOMBRES: '#8b5cf6',
    MESURES: '#16a34a',
    GEOMETRIE: '#2563eb',
    LOGIQUE: '#db2777',
    FRANCAIS: '#dc2626',
    SCIENCES: '#0d9488',
    HISTGEO: '#ca8a04',
    ANGLAIS: '#4f46e5',
};

const ROWS: Row[] = [
    // MATHS — catalogue 06/06b (ordre 1-26 inchangé)
    ['ADD', 'Addition Rapide', 'Additionne vite et bien, des petits nombres aux centaines.', 'CALCUL', 'plus'],
    ['SUB', 'Soustraction Rapide', 'Retire, compte à rebours et deviens imbattable.', 'CALCUL', 'minus'],
    ['MUL', 'Multiplication Rapide', 'Multiplie de plus en plus grand.', 'CALCUL', 'x'],
    ['DIV', 'Division Rapide', 'Partage en parts égales, sans reste.', 'CALCUL', 'divide'],
    ['MIX', 'Calcul Mental Mixte', 'Les 4 opérations mélangées : reste concentré !', 'CALCUL', 'shuffle'],
    ['TAB', 'Tables de Multiplication', 'Récite tes tables plus vite que ton ombre.', 'CALCUL', 'table'],
    ['COMP10', 'Compléments', 'Combien manque-t-il pour faire 10, 100 ou 1000 ?', 'CALCUL', 'target'],
    ['DOUBLE', 'Doubles et Moitiés', 'Double, moitié, triple : les réflexes du calcul.', 'CALCUL', 'copy'],
    ['CMP', 'Comparaison', 'Plus grand, plus petit, égal ? À toi de trancher.', 'NOMBRES', 'scale'],
    ['FRAC', 'Fractions Simples', 'Des parts de gâteau aux fractions égales.', 'NOMBRES', 'pie'],
    ['DECI', 'Nombres Décimaux', 'La virgule n’aura plus de secret pour toi.', 'NOMBRES', 'decimal'],
    ['POURC', 'Pourcentages', 'Moitié, quart, 10 % : calcule les réductions.', 'NOMBRES', 'percent'],
    ['TIME', 'Heures et Durées', 'Lis l’horloge et calcule les durées.', 'MESURES', 'clock'],
    ['MES', 'Longueurs et Masses', 'Mètres, grammes, litres : convertis sans te tromper.', 'MESURES', 'ruler'],
    ['MONEY', 'Monnaie', 'Compte les pièces et rends la monnaie.', 'MESURES', 'coins'],
    ['SHAPE_2D', 'Formes Planes', 'Reconnais carrés, losanges, hexagones…', 'GEOMETRIE', 'shapes'],
    ['SHAPE_3D', 'Solides', 'Cubes, cylindres, pyramides : repère les solides.', 'GEOMETRIE', 'cube'],
    ['PROP', 'Propriétés', 'Côtés, sommets, faces : compte comme un géomètre.', 'GEOMETRIE', 'list'],
    ['SYM', 'Symétrie', 'Trouve les axes qui coupent une figure en deux.', 'GEOMETRIE', 'symmetry'],
    ['PERIM', 'Périmètres', 'Fais le tour des figures et additionne.', 'GEOMETRIE', 'perimeter'],
    ['AREA', 'Aires', 'Compte les carreaux et calcule les surfaces.', 'GEOMETRIE', 'area'],
    ['ANGLE', 'Angles', 'Droit, aigu ou obtus ? Mesure à l’œil.', 'GEOMETRIE', 'angle'],
    ['VOL', 'Volumes', 'Compte les cubes des empilements.', 'GEOMETRIE', 'box'],
    ['REP', 'Repérage', 'Chasse au trésor sur le quadrillage.', 'GEOMETRIE', 'grid'],
    ['SUITE', 'Suites Logiques', 'Trouve la règle et devine la suite.', 'LOGIQUE', 'puzzle'],
    ['PROB', 'Petits Problèmes', 'Lis, réfléchis, calcule : résous l’énigme.', 'LOGIQUE', 'bulb'],
    // FRANÇAIS
    ['CONJ', 'Conjugaison', 'Présent, futur, imparfait, passé composé : conjugue !', 'FRANCAIS', 'conj'],
    ['HOMO', 'Homophones', 'a ou à ? et ou est ? Ne tombe plus dans le piège.', 'FRANCAIS', 'homo'],
    ['GRAM', 'Grammaire', 'Nom, verbe, adjectif : trouve la nature des mots.', 'FRANCAIS', 'gram'],
    ['VOCAB', 'Vocabulaire', 'Synonymes, contraires et familles de mots.', 'FRANCAIS', 'book'],
    ['ACCORD', 'Accords', 'Pluriel, féminin, accord du verbe : écris juste.', 'FRANCAIS', 'accord'],
    ['ALPHA', 'Lettres et Sons', 'Alphabet, syllabes et ordre alphabétique.', 'FRANCAIS', 'abc'],
    // SCIENCES
    ['ANIMAL', 'Le Monde Animal', 'Mammifères, oiseaux, insectes : qui mange quoi ?', 'SCIENCES', 'paw'],
    ['BODY', 'Le Corps Humain', 'Organes, os, sens et santé.', 'SCIENCES', 'heart'],
    ['SPACE', 'L’Espace', 'Planètes, Soleil et étoiles : en route !', 'SCIENCES', 'rocket'],
    ['MATTER', 'Matière et Énergie', 'Solide, liquide, gaz, électricité.', 'SCIENCES', 'flask'],
    ['PLANT', 'Plantes et Nature', 'Graines, saisons et écosystèmes.', 'SCIENCES', 'leaf'],
    // HISTOIRE-GÉOGRAPHIE
    ['CAPITAL', 'Pays et Capitales', 'De l’Afrique au monde entier : trouve la capitale.', 'HISTGEO', 'flag'],
    ['WORLD', 'Géographie du Monde', 'Continents, océans, fleuves et montagnes.', 'HISTGEO', 'globe'],
    ['HIST', 'Histoire', 'Grandes inventions, époques et personnages.', 'HISTGEO', 'scroll'],
    ['CIVIC', 'Vivre Ensemble', 'Citoyenneté, règles, environnement et sécurité.', 'HISTGEO', 'people'],
    // ANGLAIS
    ['EN_WORDS', 'English Words', 'Animaux, fruits, objets : apprends les mots anglais.', 'ANGLAIS', 'chat'],
    ['EN_BASICS', 'English Basics', 'Nombres, couleurs, jours et mois en anglais.', 'ANGLAIS', 'numbers'],
    ['EN_PHRASE', 'English Sentences', 'Petites phrases, questions et verbes.', 'ANGLAIS', 'quote'],
];

export const EXERCISES: ExerciseMeta[] = ROWS.map(([code, name, description, category, icon], i) => ({
    code,
    name,
    description,
    category,
    subject: subjectOfCategory(category),
    icon,
    color: CATEGORY_COLORS[category],
    order: i + 1,
    isActive: true,
    isPilot: PILOT_CODES.includes(code),
}));

export function exerciseMeta(code: string): ExerciseMeta | undefined {
    return EXERCISES.find((e) => e.code === code);
}

export const SUBJECTS: Array<{ code: Subject; name: string; emoji: string; color: string }> = [
    { code: 'MATHS', name: 'Maths', emoji: '🔢', color: '#ec6f1a' },
    { code: 'FRANCAIS', name: 'Français', emoji: '📖', color: '#dc2626' },
    { code: 'SCIENCES', name: 'Sciences', emoji: '🔬', color: '#0d9488' },
    { code: 'HISTGEO', name: 'Histoire-Géo', emoji: '🌍', color: '#ca8a04' },
    { code: 'ANGLAIS', name: 'Anglais', emoji: '🗣️', color: '#4f46e5' },
];

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
    CALCUL: 'Calcul',
    NOMBRES: 'Nombres',
    MESURES: 'Mesures',
    GEOMETRIE: 'Géométrie',
    LOGIQUE: 'Logique',
    FRANCAIS: 'Français',
    SCIENCES: 'Sciences',
    HISTGEO: 'Histoire-Géo',
    ANGLAIS: 'Anglais',
};
