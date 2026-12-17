import type { ExerciseHelp, GeneratorFn, SubjectExtraCode } from '../../types/index.js';
import { enBasicsItems } from './anglais/basics.js';
import { enPhraseItems } from './anglais/phrase.js';
import { enWordsItems } from './anglais/words.js';
import { bankGenerator, type Item } from './bank.js';
import { accordItems } from './francais/accord.js';
import { alphaItems } from './francais/alpha.js';
import { conjItems } from './francais/conj.js';
import { gramItems } from './francais/gram.js';
import { homoItems } from './francais/homo.js';
import { vocabItems } from './francais/vocab.js';
import { capitalItems } from './histgeo/capital.js';
import { civicItems } from './histgeo/civic.js';
import { histItems } from './histgeo/hist.js';
import { worldItems } from './histgeo/world.js';
import { animalItems } from './sciences/animal.js';
import { bodyItems } from './sciences/body.js';
import { matterItems } from './sciences/matter.js';
import { plantItems } from './sciences/plant.js';
import { spaceItems } from './sciences/space.js';

/** Banques de questions par exercice (chargées à la première utilisation). */
export const SUBJECT_BANKS: Partial<Record<SubjectExtraCode, () => readonly Item[]>> = {
    CONJ: conjItems,
    HOMO: homoItems,
    GRAM: gramItems,
    VOCAB: vocabItems,
    ACCORD: accordItems,
    ALPHA: alphaItems,
    ANIMAL: animalItems,
    BODY: bodyItems,
    SPACE: spaceItems,
    MATTER: matterItems,
    PLANT: plantItems,
    CAPITAL: capitalItems,
    WORLD: worldItems,
    HIST: histItems,
    CIVIC: civicItems,
    EN_WORDS: enWordsItems,
    EN_BASICS: enBasicsItems,
    EN_PHRASE: enPhraseItems,
};

/** Générateurs des matières ajoutées (français, sciences, histoire-géo, anglais). */
export const SUBJECT_GENERATORS: Partial<Record<SubjectExtraCode, GeneratorFn>> = Object.fromEntries(
    Object.entries(SUBJECT_BANKS).map(([code, load]) => [code, bankGenerator(load)]),
);

/** Aides hors chrono des matières ajoutées. */
export const SUBJECT_HELP: Partial<Record<SubjectExtraCode, ExerciseHelp>> = {};
