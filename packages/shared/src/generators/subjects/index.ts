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
export const SUBJECT_HELP: Partial<Record<SubjectExtraCode, ExerciseHelp>> = {
    CONJ: {
        rule: 'Pour conjuguer, cherche d’abord qui fait l’action (le sujet), puis le temps : passé, présent ou futur. La terminaison change selon la personne : je, tu, il, nous, vous, ils.',
        examples: ['Nous chantons (présent).', 'Tu finiras (futur).', 'Ils ont mangé (passé composé).'],
        tip: 'Avec « nous », la terminaison finit très souvent par -ons, et avec « vous » par -ez.',
    },
    HOMO: {
        rule: 'Des homophones se prononcent pareil mais s’écrivent différemment. Pour choisir, remplace le mot par un autre qui a le même sens dans la phrase.',
        examples: ['a → avait : « Il a un vélo. »', 'à : « Je vais à l’école. »', 'son → mon : « son chat » ; sont → étaient : « ils sont là ».'],
        tip: 'Si tu peux dire « avait », écris « a » sans accent.',
    },
    GRAM: {
        rule: 'En grammaire, on cherche le rôle de chaque mot : le nom désigne une chose ou une personne, le verbe dit l’action, l’adjectif décrit le nom. Le sujet répond à la question « qui fait l’action ? ».',
        examples: ['« Le chat dort » : chat est le sujet, dort est le verbe.', '« une grande maison » : grande est un adjectif.'],
        tip: 'Pour trouver le sujet, pose la question « Qui est-ce qui… ? » devant le verbe.',
    },
    VOCAB: {
        rule: 'Le vocabulaire, c’est le sens des mots. Un synonyme veut dire presque la même chose, un contraire dit l’inverse, et une famille de mots partage le même radical.',
        examples: ['content → joyeux (synonyme)', 'grand → petit (contraire)', 'dent, dentiste, dentifrice (même famille)'],
        tip: 'Essaie de remplacer le mot dans une phrase : si le sens ne change pas, c’est un synonyme.',
    },
    ACCORD: {
        rule: 'Le déterminant et l’adjectif s’accordent avec le nom : au féminin, on ajoute souvent -e ; au pluriel, on ajoute souvent -s. Le verbe s’accorde avec son sujet.',
        examples: ['un ami poli → une amie polie', 'des fleurs rouges', 'Les enfants jouent.'],
        tip: 'Cherche le nom, puis regarde s’il est masculin ou féminin, singulier ou pluriel.',
    },
    ALPHA: {
        rule: 'L’alphabet compte 26 lettres, de A à Z. Pour ranger des mots, on compare la première lettre ; si elle est pareille, on compare la deuxième, et ainsi de suite.',
        examples: ['A, B, C, D, E…', 'arbre avant bateau', 'cheval avant chien (e vient avant i)'],
        tip: 'Chante l’alphabet dans ta tête pour retrouver quelle lettre vient avant.',
    },
    ANIMAL: {
        rule: 'Les animaux se distinguent par leur façon de se nourrir, de se déplacer, de respirer et de naître. On les classe selon ce qu’ils ont : poils, plumes, écailles ou squelette.',
        examples: ['La vache mange de l’herbe : elle est herbivore.', 'La poule pond des œufs.', 'Le poisson respire avec des branchies.'],
        tip: 'Pense à son corps : poils pour les mammifères, plumes pour les oiseaux.',
    },
    BODY: {
        rule: 'Notre corps est fait d’organes qui travaillent ensemble. Les poumons servent à respirer, le cœur fait circuler le sang, l’estomac aide à digérer et le cerveau commande tout.',
        examples: ['On voit avec les yeux.', 'Le squelette tient le corps debout.', 'Se laver les mains protège des microbes.'],
        tip: 'Demande-toi à quoi sert cette partie du corps dans ta journée.',
    },
    SPACE: {
        rule: 'La Terre tourne sur elle-même en un jour et autour du Soleil en un an. Le Soleil est une étoile, la Lune tourne autour de la Terre, et huit planètes tournent autour du Soleil.',
        examples: ['Le jour et la nuit viennent de la rotation de la Terre.', 'Mercure est la planète la plus proche du Soleil.', 'Jupiter est la plus grosse planète.'],
        tip: 'Pour l’ordre des planètes : Mercure, Vénus, Terre, Mars, Jupiter, Saturne, Uranus, Neptune.',
    },
    MATTER: {
        rule: 'La matière existe sous trois états : solide, liquide et gaz. Elle peut changer d’état avec la chaleur ou le froid. Certains objets flottent, d’autres coulent, et certains conduisent l’électricité.',
        examples: ['La glace fond et devient de l’eau liquide.', 'L’eau qui bout devient de la vapeur.', 'Le fer est attiré par un aimant.'],
        tip: 'Chaud : la glace fond. Froid : l’eau gèle.',
    },
    PLANT: {
        rule: 'Une plante a besoin de lumière, d’eau, d’air et d’un sol pour grandir. Ses racines puisent l’eau, ses feuilles fabriquent sa nourriture avec la lumière, et ses fleurs donnent des fruits et des graines.',
        examples: ['La graine germe et devient une petite plante.', 'Le cacao vient des fèves du cacaoyer.', 'La carotte est une racine que l’on mange.'],
        tip: 'Racines en bas, feuilles vers la lumière, fleurs puis fruits.',
    },
    CAPITAL: {
        rule: 'La capitale est la ville choisie officiellement comme centre politique d’un pays. Ce n’est pas toujours la plus grande ville : la capitale économique peut être ailleurs.',
        examples: ['Côte d’Ivoire → Yamoussoukro (Abidjan est la capitale économique)', 'Sénégal → Dakar', 'France → Paris', 'Canada → Ottawa (et non Toronto)'],
        tip: 'Méfie-toi des très grandes villes : Lagos n’est pas la capitale du Nigeria (c’est Abuja), ni New York celle des États-Unis.',
    },
    WORLD: {
        rule: 'La Terre compte cinq océans et, le plus souvent, on compte six continents : l’Afrique, l’Amérique, l’Asie, l’Europe, l’Océanie et l’Antarctique. Une carte aide à repérer les pays, les fleuves et les montagnes.',
        examples: ['Le Nil est en Afrique.', 'La Côte d’Ivoire est bordée par l’océan Atlantique.', 'L’équateur partage la Terre en deux hémisphères.'],
        tip: 'Sur une carte, le nord est en haut et le sud en bas.',
    },
    HIST: {
        rule: 'L’histoire raconte le passé dans l’ordre. On compte les années en siècles : un siècle dure cent ans. Les grandes personnes du passé ont changé la vie de leur pays ou du monde.',
        examples: ['L’an 1950 est au XXe siècle.', 'Soundiata Keïta a fondé l’empire du Mali.', 'Nelson Mandela a lutté contre l’apartheid.'],
        tip: 'Pour le siècle, prends les deux premiers chiffres et ajoute 1 : 1789 → XVIIIe siècle. Mais 1900 est encore au XIXe siècle.',
    },
    CIVIC: {
        rule: 'Vivre ensemble, c’est respecter des règles, les autres et l’environnement. Chaque pays a ses symboles, sa devise et ses institutions. Les enfants ont aussi des droits, protégés par une convention internationale.',
        examples: ['On lève la main pour parler en classe.', 'En France, le 18 appelle les pompiers.', 'La devise de la Côte d’Ivoire est « Union – Discipline – Travail ».'],
        tip: 'En cas d’urgence, le 112 fonctionne dans tous les pays de l’Union européenne.',
    },
    EN_WORDS: {
        rule: 'Pour apprendre un mot anglais, associe-le à une image et répète-le à voix haute. Beaucoup de mots ressemblent au français, mais pas tous.',
        examples: ['🐶 dog = chien', '🍎 apple = pomme', '🏠 house = maison'],
        tip: 'Fais attention : en anglais, on ne prononce pas toujours toutes les lettres.',
    },
    EN_BASICS: {
        rule: 'Les bases de l’anglais : compter, dire les couleurs, les jours, les mois et saluer. En anglais, les jours et les mois s’écrivent avec une majuscule.',
        examples: ['three = 3', 'red = rouge', 'Monday = lundi', 'Good morning! = Bonjour (le matin)'],
        tip: 'De 13 à 19, les nombres finissent par -teen : thirteen, fourteen…',
    },
    EN_PHRASE: {
        rule: 'Une phrase anglaise suit souvent l’ordre sujet + verbe + complément. Au présent, on ajoute -s au verbe avec he, she ou it. Pour poser une question, on utilise souvent do ou does.',
        examples: ['I like apples. = J’aime les pommes.', 'She plays football.', 'Do you speak English?'],
        tip: 'He, she, it : pense au -s du verbe !',
    },
};
