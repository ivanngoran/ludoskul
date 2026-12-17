import { lazy, type Band, type Item } from '../bank.js';

/** EN_WORDS — vocabulaire anglais illustré : image → mot, mot → image, anglais ↔ français. */

interface Word {
    en: string;
    fr: string;
    emoji: string;
    cat: string;
    band: Band;
    /** Le mot anglais s’écrit (presque) comme le mot français : pas de traduction demandée. */
    same?: boolean;
}

const w = (en: string, fr: string, emoji: string, cat: string, band: Band, same = false): Word => ({ en, fr, emoji, cat, band, ...(same ? { same } : {}) });

const WORDS: readonly Word[] = [
    // Tranche 1
    w('cat', 'le chat', '🐈', 'animal', 1),
    w('dog', 'le chien', '🐕', 'animal', 1),
    w('fish', 'le poisson', '🐟', 'animal', 1),
    w('bird', 'l’oiseau', '🐦', 'animal', 1),
    w('cow', 'la vache', '🐄', 'animal', 1),
    w('horse', 'le cheval', '🐎', 'animal', 1),
    w('pig', 'le cochon', '🐖', 'animal', 1),
    w('duck', 'le canard', '🦆', 'animal', 1),
    w('rabbit', 'le lapin', '🐇', 'animal', 1),
    w('lion', 'le lion', '🦁', 'animal', 1, true),
    w('apple', 'la pomme', '🍎', 'food', 1),
    w('banana', 'la banane', '🍌', 'food', 1),
    w('bread', 'le pain', '🍞', 'food', 1),
    w('milk', 'le lait', '🥛', 'food', 1),
    w('egg', 'l’œuf', '🥚', 'food', 1),
    w('cake', 'le gâteau', '🍰', 'food', 1),
    w('ball', 'le ballon', '⚽', 'thing', 1),
    w('book', 'le livre', '📖', 'thing', 1),
    w('car', 'la voiture', '🚗', 'thing', 1),
    w('house', 'la maison', '🏠', 'thing', 1),
    w('sun', 'le soleil', '☀️', 'nature', 1),
    w('moon', 'la lune', '🌙', 'nature', 1),
    w('tree', 'l’arbre', '🌳', 'nature', 1),
    w('flower', 'la fleur', '🌸', 'nature', 1),
    w('star', 'l’étoile', '⭐', 'nature', 1),
    // Tranche 2
    w('eye', 'l’œil', '👁️', 'body', 2),
    w('ear', 'l’oreille', '👂', 'body', 2),
    w('nose', 'le nez', '👃', 'body', 2),
    w('hand', 'la main', '✋', 'body', 2),
    w('foot', 'le pied', '🦶', 'body', 2),
    w('mouth', 'la bouche', '👄', 'body', 2),
    w('hat', 'le chapeau', '👒', 'clothes', 2),
    w('shoe', 'la chaussure', '👟', 'clothes', 2),
    w('T-shirt', 'le tee-shirt', '👕', 'clothes', 2, true),
    w('dress', 'la robe', '👗', 'clothes', 2),
    w('sock', 'la chaussette', '🧦', 'clothes', 2),
    w('pencil', 'le crayon', '✏️', 'school', 2),
    w('scissors', 'les ciseaux', '✂️', 'school', 2),
    w('school bag', 'le cartable', '🎒', 'school', 2),
    w('computer', 'l’ordinateur', '💻', 'school', 2),
    w('bus', 'le bus', '🚌', 'transport', 2, true),
    w('train', 'le train', '🚆', 'transport', 2, true),
    w('plane', 'l’avion', '✈️', 'transport', 2),
    w('boat', 'le bateau', '⛵', 'transport', 2),
    w('bike', 'le vélo', '🚲', 'transport', 2),
    // Tranche 3
    w('rain', 'la pluie', '🌧️', 'weather', 3),
    w('snow', 'la neige', '❄️', 'weather', 3),
    w('cloud', 'le nuage', '☁️', 'weather', 3),
    w('wind', 'le vent', '💨', 'weather', 3),
    w('rainbow', 'l’arc-en-ciel', '🌈', 'weather', 3),
    w('bed', 'le lit', '🛏️', 'home', 3),
    w('door', 'la porte', '🚪', 'home', 3),
    w('key', 'la clé', '🔑', 'home', 3),
    w('clock', 'l’horloge', '🕰️', 'home', 3),
    w('cheese', 'le fromage', '🧀', 'food2', 3),
    w('carrot', 'la carotte', '🥕', 'food2', 3),
    w('strawberry', 'la fraise', '🍓', 'food2', 3),
    w('grapes', 'le raisin', '🍇', 'food2', 3),
    w('pineapple', 'l’ananas', '🍍', 'food2', 3),
    w('rice', 'le riz', '🍚', 'food2', 3),
    w('elephant', 'l’éléphant', '🐘', 'wild', 3, true),
    w('giraffe', 'la girafe', '🦒', 'wild', 3, true),
    w('monkey', 'le singe', '🐒', 'wild', 3),
    w('snake', 'le serpent', '🐍', 'wild', 3),
    w('frog', 'la grenouille', '🐸', 'wild', 3),
    w('turtle', 'la tortue', '🐢', 'wild', 3),
    w('bee', 'l’abeille', '🐝', 'wild', 3),
    w('butterfly', 'le papillon', '🦋', 'wild', 3),
    w('spider', 'l’araignée', '🕷️', 'wild', 3),
    w('whale', 'la baleine', '🐳', 'wild', 3),
    // Tranche 4
    w('mountain', 'la montagne', '⛰️', 'place', 4),
    w('island', 'l’île', '🏝️', 'place', 4),
    w('volcano', 'le volcan', '🌋', 'place', 4),
    w('desert', 'le désert', '🏜️', 'place', 4, true),
    w('beach', 'la plage', '🏖️', 'place', 4),
    w('hammer', 'le marteau', '🔨', 'object', 4),
    w('umbrella', 'le parapluie', '☂️', 'object', 4),
    w('glasses', 'les lunettes', '👓', 'object', 4),
    w('camera', 'l’appareil photo', '📷', 'object', 4),
    w('envelope', 'l’enveloppe', '✉️', 'object', 4, true),
    w('gift', 'le cadeau', '🎁', 'object', 4),
    w('candle', 'la bougie', '🕯️', 'object', 4),
    w('guitar', 'la guitare', '🎸', 'music', 4, true),
    w('drum', 'le tambour', '🥁', 'music', 4),
    w('trumpet', 'la trompette', '🎺', 'music', 4, true),
    w('violin', 'le violon', '🎻', 'music', 4, true),
    w('owl', 'le hibou', '🦉', 'wild2', 4),
    w('shark', 'le requin', '🦈', 'wild2', 4),
    w('bat', 'la chauve-souris', '🦇', 'wild2', 4),
    w('octopus', 'la pieuvre', '🐙', 'wild2', 4),
    w('crab', 'le crabe', '🦀', 'wild2', 4, true),
    w('snail', 'l’escargot', '🐌', 'wild2', 4),
];

/**
 * Paires trop proches pour servir de distracteur l’une à l’autre : l’image ou le sens
 * de l’une convient aussi à l’autre (un nuage de pluie, un canard qui est un oiseau…).
 */
const CONFUSABLE: readonly (readonly [string, string])[] = [
    ['cloud', 'rain'],
    ['bird', 'duck'],
    ['island', 'beach'],
    ['mountain', 'volcano'],
];

const confusable = (a: string, b: string): boolean => CONFUSABLE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

function rotate<T>(list: readonly T[], start: number): T[] {
    const s = list.length === 0 ? 0 : start % list.length;
    return [...list.slice(s), ...list.slice(0, s)];
}

export { CONFUSABLE as EN_CONFUSABLE };

export const enWordsItems = lazy((): Item[] => {
    const out: Item[] = [];
    WORDS.forEach((word, i) => {
        const peers = WORDS.filter((o) => o.cat === word.cat && o !== word && !confusable(o.en, word.en));
        const en = rotate(
            peers.map((o) => o.en),
            i,
        );
        const fam = `mots-${word.cat}`;
        out.push({
            band: word.band,
            family: fam,
            prompt: 'Comment dit-on ce mot en anglais ?',
            answer: word.en,
            distractors: en,
            emoji: word.emoji,
            explanation: `« ${word.en} » veut dire « ${word.fr} ».`,
        });
        out.push({
            band: word.band,
            family: fam,
            prompt: `Quelle image correspond au mot anglais « ${word.en} » ?`,
            answer: word.emoji,
            distractors: rotate(
                peers.map((o) => o.emoji),
                i,
            ),
            optionsKind: 'emoji',
            explanation: `« ${word.en} » veut dire « ${word.fr} ».`,
        });
        if (!word.same) {
            out.push({
                band: word.band,
                family: fam,
                prompt: `Que veut dire le mot anglais « ${word.en} » ?`,
                answer: word.fr,
                distractors: rotate(
                    peers.map((o) => o.fr),
                    i + 1,
                ),
                explanation: `« ${word.en} » se traduit par « ${word.fr} ».`,
            });
            out.push({
                band: word.band,
                family: fam,
                prompt: `Comment dit-on « ${word.fr} » en anglais ?`,
                answer: word.en,
                distractors: rotate(
                    peers.map((o) => o.en),
                    i + 2,
                ),
                explanation: `« ${word.fr} » se dit « ${word.en} » en anglais.`,
            });
        }
    });
    return out;
});
