import { lazy, rows, type Band, type Item } from '../bank.js';

/** ANIMAL — classification, régime alimentaire, petits, cris, reproduction, chaînes alimentaires. */

type Cls = 'mammifère' | 'oiseau' | 'poisson' | 'reptile' | 'amphibien' | 'insecte' | 'arachnide' | 'mollusque' | 'crustacé';

const VERTEBRATES: readonly Cls[] = ['mammifère', 'oiseau', 'poisson', 'reptile', 'amphibien'];
const INVERTEBRATES: readonly Cls[] = ['insecte', 'arachnide', 'mollusque', 'crustacé'];

interface Animal {
    /** Nom avec article défini : « le lion », « l’éléphant ». */
    the: string;
    name: string;
    emoji?: string;
    cls: Cls;
    /** Tranche de la question « X est un… » (les cas pièges plus tard). */
    band: Band;
    diet?: 'carnivore' | 'herbivore' | 'omnivore';
}

const a = (the: string, cls: Cls, band: Band, emoji?: string, diet?: Animal['diet']): Animal => {
    const name = the.replace(/^(le |la |l’|les )/, '');
    const x: Animal = { the, name, cls, band };
    if (emoji) x.emoji = emoji;
    if (diet) x.diet = diet;
    return x;
};

const ANIMALS: readonly Animal[] = [
    a('le lion', 'mammifère', 1, '🦁', 'carnivore'),
    a('l’éléphant', 'mammifère', 1, '🐘', 'herbivore'),
    a('la girafe', 'mammifère', 1, '🦒', 'herbivore'),
    a('le zèbre', 'mammifère', 1, '🦓', 'herbivore'),
    a('la vache', 'mammifère', 1, '🐄', 'herbivore'),
    a('la chèvre', 'mammifère', 1, '🐐', 'herbivore'),
    a('le mouton', 'mammifère', 1, '🐑', 'herbivore'),
    a('le cheval', 'mammifère', 1, '🐎', 'herbivore'),
    a('le cochon', 'mammifère', 1, '🐖', 'omnivore'),
    a('le chien', 'mammifère', 1, '🐕'),
    a('le chat', 'mammifère', 1, '🐈'),
    a('le lapin', 'mammifère', 1, '🐇', 'herbivore'),
    a('le singe', 'mammifère', 1, '🐒'),
    a('le gorille', 'mammifère', 2, '🦍'),
    a('l’hippopotame', 'mammifère', 2, '🦛'),
    a('le rhinocéros', 'mammifère', 2, '🦏', 'herbivore'),
    a('le léopard', 'mammifère', 2, '🐆', 'carnivore'),
    a('le tigre', 'mammifère', 1, '🐅', 'carnivore'),
    a('le loup', 'mammifère', 2, '🐺', 'carnivore'),
    a('le renard', 'mammifère', 2, '🦊'),
    a('l’ours', 'mammifère', 2, '🐻', 'omnivore'),
    a('le dauphin', 'mammifère', 2, '🐬', 'carnivore'),
    a('la baleine', 'mammifère', 2, '🐳'),
    a('la chauve-souris', 'mammifère', 3, '🦇'),
    a('le dromadaire', 'mammifère', 2, '🐪', 'herbivore'),
    a('le kangourou', 'mammifère', 2, '🦘', 'herbivore'),
    a('le koala', 'mammifère', 2, '🐨', 'herbivore'),
    a('le hérisson', 'mammifère', 2, '🦔'),
    a('la souris', 'mammifère', 1, '🐁'),
    a('le pangolin', 'mammifère', 3),
    a('le lamantin', 'mammifère', 4),
    a('l’ornithorynque', 'mammifère', 4),
    a('le chimpanzé', 'mammifère', 2, undefined, 'omnivore'),
    a('le guépard', 'mammifère', 2, undefined, 'carnivore'),
    a('le buffle', 'mammifère', 2, undefined, 'herbivore'),
    a('l’aigle', 'oiseau', 1, '🦅', 'carnivore'),
    a('le hibou', 'oiseau', 1, '🦉', 'carnivore'),
    a('le manchot', 'oiseau', 3, '🐧'),
    a('la poule', 'oiseau', 1, '🐔', 'omnivore'),
    a('le canard', 'oiseau', 1, '🦆'),
    a('le perroquet', 'oiseau', 1, '🦜'),
    a('le flamant rose', 'oiseau', 2, '🦩'),
    a('le paon', 'oiseau', 2, '🦚'),
    a('le cygne', 'oiseau', 2, '🦢'),
    a('l’autruche', 'oiseau', 2),
    a('le colibri', 'oiseau', 3),
    a('le requin', 'poisson', 3, '🦈', 'carnivore'),
    a('l’hippocampe', 'poisson', 3),
    a('le saumon', 'poisson', 2),
    a('le thon', 'poisson', 2),
    // 🐟 : un poisson ordinaire ; 🐠 représente un poisson tropical, pas un poisson-clown.
    a('la carpe', 'poisson', 2, '🐟'),
    a('le poisson-clown', 'poisson', 1),
    a('le crocodile', 'reptile', 1, '🐊', 'carnivore'),
    a('la tortue', 'reptile', 2, '🐢'),
    a('le serpent', 'reptile', 1, '🐍', 'carnivore'),
    a('le lézard', 'reptile', 2, '🦎'),
    a('le caméléon', 'reptile', 3),
    a('la grenouille', 'amphibien', 2, '🐸'),
    a('la salamandre', 'amphibien', 3),
    a('le crapaud', 'amphibien', 3),
    a('l’abeille', 'insecte', 1, '🐝'),
    a('la fourmi', 'insecte', 1, '🐜'),
    a('le papillon', 'insecte', 1, '🦋'),
    a('la coccinelle', 'insecte', 1, '🐞'),
    a('le grillon', 'insecte', 2, '🦗'),
    a('le moustique', 'insecte', 2, '🦟'),
    a('l’araignée', 'arachnide', 3, '🕷️'),
    a('le scorpion', 'arachnide', 3, '🦂'),
    a('l’escargot', 'mollusque', 3, '🐌'),
    a('la pieuvre', 'mollusque', 4, '🐙'),
    a('la limace', 'mollusque', 4),
    a('le crabe', 'crustacé', 3, '🦀'),
    a('la crevette', 'crustacé', 4, '🦐'),
    a('le homard', 'crustacé', 4, '🦞'),
];

const CLASS_WHY: Record<Cls, string> = {
    mammifère: 'les mammifères ont des poils (même peu) et allaitent leurs petits.',
    oiseau: 'les oiseaux ont des plumes, un bec et pondent des œufs.',
    poisson: 'les poissons vivent dans l’eau et respirent avec des branchies.',
    reptile: 'les reptiles ont une peau couverte d’écailles et pondent souvent des œufs.',
    amphibien: 'les amphibiens ont une peau nue et humide ; leurs petits vivent dans l’eau.',
    insecte: 'les insectes ont 6 pattes et un corps en 3 parties.',
    arachnide: 'les arachnides ont 8 pattes : ce ne sont pas des insectes.',
    mollusque: 'les mollusques ont un corps mou, parfois protégé par une coquille.',
    crustacé: 'les crustacés ont une carapace et souvent 10 pattes.',
};

/** « le lion » → « du lion », « la vache » → « de la vache », « l’ours » → « de l’ours ». */
function ofThe(the: string): string {
    if (the.startsWith('le ')) return `du ${the.slice(3)}`;
    if (the.startsWith('les ')) return `des ${the.slice(4)}`;
    return `de ${the}`;
}

function cap(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

function classItems(): Item[] {
    const out: Item[] = [];
    for (const an of ANIMALS) {
        const group = VERTEBRATES.includes(an.cls) ? VERTEBRATES : INVERTEBRATES;
        const pool = an.band <= 2 && group === VERTEBRATES ? ['mammifère', 'oiseau', 'poisson', 'reptile', 'insecte'] : [...group, ...(group === VERTEBRATES ? ['insecte'] : ['reptile'])];
        const item: Item = {
            band: an.band,
            family: 'classe',
            prompt: `${cap(an.the)} est…`,
            answer: `un ${an.cls}`,
            distractors: pool.filter((c) => c !== an.cls).map((c) => `un ${c}`),
            explanation: `${cap(an.the)} est un ${an.cls} : ${CLASS_WHY[an.cls]}`,
        };
        if (an.emoji) item.emoji = an.emoji;
        out.push(item);
    }
    return out;
}

/** « Quel animal est un … ? » avec des propositions en emoji. */
function classEmojiItems(): Item[] {
    const out: Item[] = [];
    const withEmoji = ANIMALS.filter((x) => x.emoji);
    for (const cls of ['mammifère', 'oiseau', 'poisson', 'reptile', 'insecte'] as const) {
        const yes = withEmoji.filter((x) => x.cls === cls);
        const no = withEmoji.filter((x) => x.cls !== cls && x.band <= 2);
        yes.forEach((an, i) => {
            out.push({
                band: an.band <= 1 ? 1 : 2,
                family: 'classe-emoji',
                prompt: `Quel animal est un ${cls} ?`,
                answer: an.emoji as string,
                distractors: no.filter((_, j) => (j + i) % 4 === 0).map((x) => x.emoji as string),
                optionsKind: 'emoji',
                explanation: `${cap(an.the)} est un ${cls} : ${CLASS_WHY[cls]}`,
            });
        });
    }
    return out;
}

function dietItems(): Item[] {
    const out: Item[] = [];
    // Tournure neutre : « la girafe est herbivore : il mange… » serait faux pour les noms féminins.
    const why = {
        carnivore: 'c’est un animal qui mange de la viande',
        herbivore: 'c’est un animal qui mange des plantes',
        omnivore: 'c’est un animal qui mange des plantes et des animaux',
    } as const;
    for (const an of ANIMALS) {
        if (!an.diet) continue;
        const item: Item = {
            band: an.band <= 1 ? 2 : 3,
            family: 'regime',
            prompt: `Quel est le régime alimentaire ${ofThe(an.the)} ?`,
            answer: an.diet,
            distractors: ['carnivore', 'herbivore', 'omnivore', 'insectivore'].filter((d) => d !== an.diet),
            explanation: `${cap(an.the)} est ${an.diet} : ${why[an.diet]}.`,
        };
        if (an.emoji) item.emoji = an.emoji;
        out.push(item);
    }
    return out;
}

/** [« du lion », petit, emoji]. Les distracteurs sont les petits d’autres animaux. */
const BABIES: readonly (readonly [string, string, Band, string?])[] = [
    ['de la vache', 'le veau', 1, '🐄'],
    ['de la chèvre', 'le chevreau', 2, '🐐'],
    ['de la brebis', 'l’agneau', 1, '🐑'],
    ['de la jument', 'le poulain', 1, '🐎'],
    ['de la poule', 'le poussin', 1, '🐔'],
    ['du chien', 'le chiot', 1, '🐕'],
    ['du chat', 'le chaton', 1, '🐈'],
    ['du lion', 'le lionceau', 1, '🦁'],
    ['du lapin', 'le lapereau', 2, '🐇'],
    ['du canard', 'le caneton', 2, '🦆'],
    ['de l’éléphant', 'l’éléphanteau', 2, '🐘'],
    ['de l’ours', 'l’ourson', 1, '🐻'],
    ['du renard', 'le renardeau', 2, '🦊'],
    ['de la biche', 'le faon', 3],
    ['du loup', 'le louveteau', 2, '🐺'],
    ['de l’âne', 'l’ânon', 3],
    ['de la baleine', 'le baleineau', 2, '🐳'],
    ['de la souris', 'le souriceau', 3, '🐁'],
    ['de l’aigle', 'l’aiglon', 3, '🦅'],
    ['de l’oie', 'l’oison', 3],
    ['de la grenouille', 'le têtard', 2, '🐸'],
    ['du papillon', 'la chenille', 1, '🦋'],
];

function babyItems(): Item[] {
    const all = BABIES.map((b) => b[1]);
    return BABIES.map(([of, baby, band, emoji], i) => {
        const item: Item = {
            band,
            family: 'petit',
            prompt: `Comment s’appelle le petit ${of} ?`,
            answer: baby,
            distractors: all.filter((x, j) => x !== baby && (j + i) % 3 !== 0),
            explanation: `Le petit ${of} s’appelle ${baby}.`,
        };
        if (emoji) item.emoji = emoji;
        return item;
    });
}

const CRIES = rows(2, 'cri', [
    ['Complète : le chien ___.', 'aboie', 'miaule|hennit|bêle', 'Le chien aboie : « ouaf ! ».', '🐕'],
    ['Complète : le chat ___.', 'miaule', 'aboie|hennit|meugle', 'Le chat miaule : « miaou ! ».', '🐈'],
    ['Complète : la vache ___.', 'meugle', 'miaule|hennit|aboie', 'La vache meugle (on dit aussi qu’elle beugle).', '🐄'],
    ['Complète : le lion ___.', 'rugit', 'miaule|bêle|roucoule', 'Le lion rugit très fort.', '🦁'],
    ['Complète : le cheval ___.', 'hennit', 'aboie|miaule|coasse', 'Le cheval hennit.', '🐎'],
    ['Complète : le mouton ___.', 'bêle', 'aboie|hennit|rugit', 'Le mouton bêle : « bêêê ! ».', '🐑'],
    ['Complète : la grenouille ___.', 'coasse', 'aboie|hennit|bêle', 'La grenouille coasse.', '🐸'],
    ['Complète : l’abeille ___.', 'bourdonne', 'aboie|hennit|rugit', 'L’abeille bourdonne en volant.', '🐝'],
    ['Complète : le serpent ___.', 'siffle', 'aboie|hennit|bêle', 'Le serpent siffle : « sss ! ».', '🐍'],
    ['Complète : l’éléphant ___.', 'barrit', 'aboie|miaule|bêle', 'L’éléphant barrit avec sa trompe.', '🐘'],
    ['Complète : le hibou ___.', 'hulule', 'aboie|hennit|meugle', 'Le hibou hulule la nuit.', '🦉'],
    ['Complète : le canard ___.', 'cancane', 'aboie|hennit|rugit', 'Le canard cancane : « coin-coin ! ».', '🦆'],
    ['Complète : le pigeon ___.', 'roucoule', 'aboie|hennit|rugit', 'Le pigeon roucoule.'],
    ['Complète : le corbeau ___.', 'croasse', 'aboie|hennit|miaule', 'Le corbeau croasse (et la grenouille coasse).'],
    ['Complète : l’âne ___.', 'brait', 'miaule|aboie|rugit', 'L’âne brait : « hi-han ! ».'],
    ['Complète : la poule ___.', 'caquette', 'aboie|hennit|rugit', 'La poule caquette.', '🐔'],
]);

const FACTS_1 = rows(1, 'fait', [
    ['Quel animal a une trompe ?', 'l’éléphant', 'la girafe|le zèbre|le lion', 'L’éléphant se sert de sa trompe pour boire, sentir et attraper.'],
    ['Quel animal a un très long cou ?', 'la girafe', 'l’éléphant|le lion|le cochon', 'Grâce à son long cou, la girafe mange les feuilles en haut des arbres.'],
    ['Quel animal fabrique le miel ?', 'l’abeille', 'la fourmi|le papillon|la coccinelle', 'Les abeilles fabriquent le miel avec le nectar des fleurs.'],
    ['Quel animal porte sa coquille sur son dos ?', 'l’escargot', 'le lapin|le chat|la poule', 'L’escargot rentre dans sa coquille pour se protéger.'],
    ['Quel animal a des rayures noires et blanches ?', 'le zèbre', 'la girafe|le lion|l’éléphant', 'Chaque zèbre a des rayures uniques, comme une empreinte.'],
    ['Quel animal fait « cocorico » ?', 'le coq', 'le canard|le chat|la vache', 'Le coq chante « cocorico » le matin.'],
    ['Quel animal tisse une toile ?', 'l’araignée', 'la fourmi|l’abeille|la coccinelle', 'L’araignée tisse sa toile pour attraper des insectes.'],
    ['Où le kangourou porte-t-il son petit ?', 'dans une poche', 'dans un nid|dans un terrier|sur sa tête', 'La maman kangourou porte son petit dans sa poche ventrale.', '🦘'],
    ['Quel animal peut changer de couleur ?', 'le caméléon', 'le lion|la girafe|le cheval', 'Le caméléon change de couleur selon son humeur ou la température.'],
    ['Où vivent les poissons ?', 'dans l’eau', 'dans les arbres|dans le désert|sous la terre', 'Les poissons vivent dans l’eau des mers, rivières et lacs.', '🐠'],
    ['Combien de pattes a une araignée ?', '8', '6|4|10', 'L’araignée a 8 pattes : ce n’est pas un insecte.', '🕷️'],
    ['Combien de pattes a un insecte ?', '6', '8|4|10', 'Tous les insectes ont 6 pattes.', '🐜'],
    ['Combien de pattes a un oiseau ?', '2', '4|6|8', 'Les oiseaux ont 2 pattes et 2 ailes.', '🐦'],
    ['Combien de pattes a une vache ?', '4', '2|6|8', 'La vache marche sur 4 pattes.', '🐄'],
    ['Que donne la vache ?', 'du lait', 'des œufs|du miel|de la laine', 'La vache donne du lait, avec lequel on fait aussi le fromage.'],
    ['Que donne la poule ?', 'des œufs', 'du lait|du miel|de la laine', 'La poule pond des œufs.'],
    ['Que donne le mouton ?', 'de la laine', 'des œufs|du miel|des plumes', 'Avec la laine du mouton, on tricote des pulls.'],
    ['Le corps des oiseaux est couvert de…', 'plumes', 'poils|écailles|piquants', 'Les plumes permettent aux oiseaux de voler et de garder la chaleur.'],
    ['Le corps du chat est couvert de…', 'poils', 'plumes|écailles|piquants', 'Le chat, comme les autres mammifères, a des poils.'],
    ['Le corps du serpent est couvert de…', 'écailles', 'plumes|poils|piquants', 'Les reptiles ont une peau couverte d’écailles.'],
    ['Quel animal fait sa toilette en se léchant ?', 'le chat', 'le poisson|l’escargot|le papillon', 'Le chat se lave avec sa langue râpeuse.'],
    ['Quel animal vole ?', 'le papillon', 'la vache|le chien|l’escargot', 'Le papillon vole grâce à ses quatre ailes.'],
]);

const FACTS_2 = rows(2, 'fait', [
    ['Combien de bosses a le dromadaire ?', '1', '2|3|0', 'Le dromadaire a une bosse, le chameau en a deux.', '🐪'],
    ['Combien de bosses a le chameau ?', '2', '1|3|0', 'Le chameau a deux bosses, le dromadaire une seule.', '🐫'],
    ['Quel est l’animal terrestre le plus lourd ?', 'l’éléphant', 'le rhinocéros|l’hippopotame|la girafe', 'Un éléphant d’Afrique peut peser plus de 6 tonnes.'],
    ['Quel est le plus grand animal du monde ?', 'la baleine bleue', 'l’éléphant|le requin blanc|la girafe', 'La baleine bleue peut mesurer plus de 25 mètres.'],
    ['Quel est l’animal terrestre le plus rapide ?', 'le guépard', 'le lion|le cheval|la gazelle', 'Le guépard peut dépasser 100 km/h en courte course.'],
    ['Quel est le plus grand oiseau du monde ?', 'l’autruche', 'l’aigle|le pigeon|le flamant rose', 'L’autruche ne vole pas mais court très vite.'],
    ['Quel oiseau ne vole pas ?', 'l’autruche', 'l’aigle|le pigeon|le perroquet', 'L’autruche est trop lourde pour voler, mais elle court vite.'],
    ['Que devient la chenille ?', 'un papillon', 'une abeille|une araignée|une fourmi', 'La chenille fabrique une chrysalide puis devient papillon.', '🐛'],
    ['Que devient le têtard ?', 'une grenouille', 'un poisson|un serpent|un lézard', 'Le têtard perd sa queue et devient grenouille.'],
    ['Avec quoi respire le poisson ?', 'des branchies', 'des poumons|des narines|la peau seulement', 'Les branchies prennent l’oxygène dissous dans l’eau.', '🐟'],
    ['Avec quoi respire la baleine ?', 'des poumons', 'des branchies|des nageoires|des écailles', 'La baleine est un mammifère : elle remonte respirer l’air.', '🐳'],
    ['Quel animal dort tout l’hiver (il hiberne) ?', 'la marmotte', 'la vache|la poule|le cheval', 'La marmotte hiberne plusieurs mois dans son terrier.'],
    ['Où vivent les abeilles ?', 'dans une ruche', 'dans un terrier|dans une niche|dans une écurie', 'Les abeilles vivent en colonie dans la ruche.', '🐝'],
    ['Où vivent les fourmis ?', 'dans une fourmilière', 'dans une ruche|dans un nid d’oiseau|dans une écurie', 'Les fourmis vivent en colonie dans la fourmilière.', '🐜'],
    ['Où vit le lapin de garenne ?', 'dans un terrier', 'dans une ruche|dans un arbre|dans l’eau', 'Le lapin de garenne creuse un terrier dans la terre.'],
    ['Quel animal produit la soie ?', 'le ver à soie', 'le criquet|la coccinelle|l’escargot', 'La chenille du ver à soie fabrique un cocon de soie.'],
    ['Quel animal pond des œufs ?', 'la tortue', 'la vache|le chien|le dauphin', 'La tortue pond ses œufs dans le sable.'],
    ['Quel animal pond des œufs ?', 'le crocodile', 'le lion|le cheval|la baleine', 'La maman crocodile pond ses œufs et les surveille.'],
    ['Quel animal pond des œufs ?', 'la poule', 'la chèvre|le lapin|le chat', 'La poule pond des œufs.'],
    ['Quel animal allaite ses petits ?', 'la vache', 'la poule|la tortue|le requin', 'Les mammifères nourrissent leurs petits avec leur lait.'],
    ['Quel animal allaite ses petits ?', 'le dauphin', 'le requin|le crocodile|le perroquet', 'Le dauphin est un mammifère : il allaite son petit.'],
    ['Quel animal allaite ses petits ?', 'la chauve-souris', 'le hibou|le papillon|le serpent', 'La chauve-souris est un mammifère volant.'],
]);

const FACTS_3 = rows(3, 'fait', [
    ['Herbe → zèbre → ? Qui mange le zèbre ?', 'le lion', 'la girafe|l’éléphant|le lapin', 'C’est une chaîne alimentaire : le lion mange le zèbre, qui mange l’herbe.'],
    ['Graines → poule → ? Qui peut manger la poule ?', 'le renard', 'la vache|le mouton|le lapin', 'Le renard est un prédateur de la poule.'],
    ['Feuilles → chenille → ? Qui mange la chenille ?', 'la mésange', 'la vache|le lapin|le cheval', 'Beaucoup de petits oiseaux comme la mésange mangent des chenilles.'],
    ['Comment appelle-t-on un animal qui chasse d’autres animaux ?', 'un prédateur', 'une proie|un herbivore|un parasite', 'Le prédateur chasse, la proie est chassée.'],
    ['Comment appelle-t-on un animal mangé par un autre ?', 'une proie', 'un prédateur|un carnivore|un omnivore', 'La gazelle est la proie du guépard.'],
    ['Comment la chauve-souris se repère-t-elle dans le noir ?', 'grâce à l’écho de ses cris', 'grâce à une lampe|grâce à sa queue|grâce à ses ailes seulement', 'Elle pousse des cris très aigus et écoute leur écho.', '🦇'],
    ['Pourquoi certains oiseaux migrent-ils ?', 'pour trouver nourriture et chaleur', 'pour changer de plumes|pour apprendre à voler|pour dormir', 'Les hirondelles partent vers des régions plus chaudes en hiver.'],
    ['Quel animal aide à polliniser les fleurs ?', 'l’abeille', 'le ver de terre|l’escargot|l’araignée', 'En butinant, l’abeille transporte le pollen d’une fleur à l’autre.'],
    ['Lequel de ces animaux est un invertébré ?', 'l’escargot', 'le chat|le requin|la grenouille', 'L’escargot n’a pas de squelette osseux ni de colonne vertébrale.'],
    ['Lequel de ces animaux est un invertébré ?', 'la fourmi', 'le lézard|le pigeon|le saumon', 'Les insectes sont des invertébrés.'],
    ['Lequel de ces animaux est un vertébré ?', 'le lézard', 'la fourmi|l’escargot|l’araignée', 'Le lézard a une colonne vertébrale.'],
    ['Lequel de ces animaux est un vertébré ?', 'le saumon', 'le crabe|la pieuvre|le papillon', 'Les poissons sont des vertébrés.'],
    ['Le requin est…', 'un poisson', 'un mammifère|un reptile|un amphibien', 'Le requin respire avec des branchies : c’est un poisson.', '🦈'],
    ['Pourquoi le rhinocéros est-il menacé ?', 'il est chassé pour sa corne', 'il mange trop|il ne sait pas nager|il dort trop', 'Le braconnage menace les rhinocéros : il faut les protéger.', '🦏'],
    ['Où vit l’ours polaire ?', 'sur la banquise de l’Arctique', 'dans la savane|dans le désert du Sahara|dans la forêt tropicale', 'L’ours polaire vit dans le grand froid de l’Arctique.'],
    ['Où vivent les manchots empereurs ?', 'en Antarctique', 'en Afrique de l’Ouest|au Sahara|en Amazonie', 'Les manchots empereurs vivent dans le froid de l’Antarctique.', '🐧'],
    ['Quel animal vit dans la savane africaine ?', 'le lion', 'l’ours polaire|le manchot|le koala', 'Le lion vit dans la savane, avec les zèbres et les girafes.'],
    ['Quel animal vit en Australie à l’état sauvage ?', 'le koala', 'le lion|le zèbre|l’éléphant', 'Le koala vit en Australie et mange des feuilles d’eucalyptus.', '🐨'],
    ['Quelle est la principale nourriture du koala ?', 'les feuilles d’eucalyptus', 'les bananes|les insectes|les poissons', 'Le koala ne mange presque que des feuilles d’eucalyptus.', '🐨'],
    ['Que mange principalement le panda géant ?', 'du bambou', 'du poisson|des fourmis|des fruits de mer', 'Le panda géant passe de longues heures à mâcher du bambou.'],
    ['Quel est le seul mammifère capable de vraiment voler ?', 'la chauve-souris', 'l’écureuil volant|le lémurien|le chat', 'Ses ailes sont faites de peau tendue entre ses doigts.'],
]);

const FACTS_4 = rows(4, 'fait', [
    ['Comment appelle-t-on un animal sans colonne vertébrale ?', 'un invertébré', 'un vertébré|un mammifère|un omnivore', 'Insectes, mollusques et crustacés sont des invertébrés.'],
    ['Les animaux dont le petit se développe dans le ventre de la mère sont…', 'vivipares', 'ovipares|carnivores|invertébrés', 'Vivipare : le petit naît vivant, comme chez la plupart des mammifères.'],
    ['Les animaux qui pondent des œufs sont…', 'ovipares', 'vivipares|herbivores|mammifères', 'Ovipare : qui pond des œufs, comme les oiseaux.'],
    ['Quel mammifère pond des œufs ?', 'l’ornithorynque', 'le dauphin|le kangourou|la chauve-souris', 'L’ornithorynque est un mammifère, pourtant il pond des œufs.'],
    ['Le corps d’un insecte est formé de combien de parties ?', '3', '2|4|5', 'Tête, thorax et abdomen : 3 parties.'],
    ['Combien d’ailes a une abeille ?', '4', '2|6|8', 'L’abeille a deux paires d’ailes, soit 4 ailes.'],
    ['Combien de pattes a un crabe, pinces comprises ?', '10', '8|6|12', 'Le crabe a 8 pattes pour marcher et 2 pinces : 10 en tout.', '🦀'],
    ['Comment s’appelle la transformation de la chenille en papillon ?', 'la métamorphose', 'la mue|la germination|l’hibernation', 'Œuf, chenille, chrysalide, papillon : c’est la métamorphose.'],
    ['Dans quoi la chenille se transforme-t-elle en papillon ?', 'une chrysalide', 'un terrier|une coquille d’œuf|une ruche', 'Dans la chrysalide, le corps de la chenille se transforme.'],
    ['Comment appelle-t-on le changement de peau d’un serpent ?', 'la mue', 'la métamorphose|la migration|la ponte', 'Le serpent abandonne son ancienne peau : c’est la mue.'],
    ['Quel oiseau est le plus rapide en piqué ?', 'le faucon pèlerin', 'l’autruche|le pigeon|la poule', 'En piqué, le faucon pèlerin dépasse 300 km/h.'],
    ['Quel est le plus petit oiseau du monde ?', 'le colibri', 'le moineau|la mésange|le pigeon', 'Certains colibris pèsent à peine 2 grammes.'],
    ['Les animaux qui ne mangent que des insectes sont…', 'insectivores', 'herbivores|granivores|frugivores', 'Le pangolin et le fourmilier sont insectivores.'],
    ['Le pangolin est protégé car il est menacé par…', 'le braconnage', 'le froid|les moustiques|la pluie', 'Le pangolin, mammifère couvert d’écailles, est très braconné.'],
    ['L’hippocampe est…', 'un poisson', 'un mammifère|un mollusque|un crustacé', 'L’hippocampe respire avec des branchies : c’est un poisson.'],
    ['Chez l’hippocampe, qui porte les œufs jusqu’à l’éclosion ?', 'le mâle', 'la femelle|les deux tour à tour|personne', 'La femelle dépose ses œufs dans la poche du mâle.'],
    ['Les animaux qui mangent les restes morts et nourrissent le sol sont…', 'des décomposeurs', 'des prédateurs|des herbivores|des parasites', 'Vers de terre et cloportes recyclent la matière morte.'],
    ['Pourquoi le dauphin remonte-t-il à la surface ?', 'pour respirer de l’air', 'pour boire|pour dormir|pour chasser des oiseaux', 'Le dauphin est un mammifère marin : il respire par un évent.', '🐬'],
    ['Quel animal a un « évent » sur la tête pour respirer ?', 'la baleine', 'le requin|la pieuvre|le crabe', 'L’évent est la narine des baleines et des dauphins.'],
    ['Comment appelle-t-on les animaux actifs surtout la nuit ?', 'nocturnes', 'diurnes|domestiques|aquatiques', 'La chouette et la chauve-souris sont nocturnes.'],
    ['Comment appelle-t-on le long voyage de certains oiseaux à chaque saison ?', 'la migration', 'l’hibernation|la mue|la métamorphose', 'Les cigognes migrent vers l’Afrique pour passer l’hiver.'],
    ['Comment appelle-t-on un groupe de loups ?', 'une meute', 'un essaim|un banc|une ruche', 'Les loups chassent en meute.', '🐺'],
    ['Comment appelle-t-on un groupe de poissons qui nagent ensemble ?', 'un banc', 'une meute|un essaim|une harde', 'Nager en banc protège les poissons des prédateurs.', '🐟'],
    ['Comment appelle-t-on un groupe d’abeilles qui quitte la ruche avec une reine ?', 'un essaim', 'une meute|un banc|un troupeau', 'L’essaim part fonder une nouvelle colonie.', '🐝'],
    ['Les coraux sont…', 'des animaux', 'des plantes|des pierres|des champignons', 'Les coraux sont de minuscules animaux qui bâtissent des récifs.'],
    ['Où vivent les lémuriens à l’état sauvage ?', 'à Madagascar', 'en Australie|en Antarctique|au Groenland', 'Les lémuriens ne vivent naturellement qu’à Madagascar.'],
    ['Combien de cœurs a une pieuvre ?', '3', '1|2|8', 'La pieuvre a 3 cœurs et 8 bras.', '🐙'],
    ['Quel gaz dissous dans l’eau les branchies captent-elles ?', 'le dioxygène', 'le dioxyde de carbone|l’hélium|la vapeur d’eau', 'Les branchies font passer le dioxygène de l’eau dans le sang.'],
    ['Comment appelle-t-on un animal qui vit sur un autre et se nourrit à ses dépens ?', 'un parasite', 'un prédateur|un décomposeur|un herbivore', 'La tique et la puce sont des parasites.'],
    ['Quel animal est un parasite du chien ?', 'la tique', 'le chat|la vache|le pigeon', 'La tique s’accroche à la peau et suce le sang.'],
    ['Comment appelle-t-on une espèce dont il ne reste plus aucun individu ?', 'une espèce éteinte', 'une espèce protégée|une espèce domestique|une espèce sauvage', 'Le dodo de l’île Maurice est une espèce éteinte.'],
    ['Quels animaux ont disparu il y a environ 66 millions d’années ?', 'les grands dinosaures', 'les crocodiles|les requins|les fourmis', 'Crocodiles et requins existaient déjà et ont survécu.'],
    ['Quel animal figure sur les armoiries de la Côte d’Ivoire ?', 'l’éléphant', 'le lion|l’aigle|le crocodile', 'Une tête d’éléphant orne les armoiries ivoiriennes.', '🐘'],
    ['Quelle est la particularité du lamantin ?', 'c’est un mammifère marin herbivore', 'c’est un poisson carnivore|c’est un reptile géant|il vole', 'Le lamantin broute les plantes aquatiques des fleuves et des côtes.'],
]);

export const animalItems = lazy((): Item[] => [
    ...classItems(),
    ...classEmojiItems(),
    ...dietItems(),
    ...babyItems(),
    ...CRIES,
    ...FACTS_1,
    ...FACTS_2,
    ...FACTS_3,
    ...FACTS_4,
]);
