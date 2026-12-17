import { lazy, rows, type Band, type Item } from '../bank.js';

/** PLANT — parties de la plante, besoins, reproduction, cultures, plantes utiles d’ici et d’ailleurs. */

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const ofThe = (the: string): string => the.replace(/^le /, 'du ').replace(/^la /, 'de la ').replace(/^l’/, 'de l’');

const PARTS = ['la racine', 'la tige', 'la feuille', 'la fleur', 'le fruit', 'la graine'] as const;

/** [aliment, partie mangée, tranche, emoji?] */
const EATEN: readonly (readonly [string, string, Band, string?])[] = [
    ['la carotte', 'la racine', 1, '🥕'],
    ['la salade', 'la feuille', 1, '🥬'],
    ['la banane', 'le fruit', 1, '🍌'],
    ['la tomate', 'le fruit', 2, '🍅'],
    ['les petits pois', 'la graine', 2],
    ['le radis', 'la racine', 2],
    ['les épinards', 'la feuille', 2],
    ['le manioc', 'la racine', 2],
    ['la betterave', 'la racine', 2],
    ['la noix de coco', 'le fruit', 2, '🥥'],
    ['la pomme de terre', 'le tubercule', 3, '🥔'],
    ['le chou-fleur', 'la fleur', 3],
    ['le brocoli', 'la fleur', 3, '🥦'],
    ['l’artichaut', 'la fleur', 3],
    ['l’asperge', 'la tige', 3],
    ['la canne à sucre', 'la tige', 3],
    ['l’oignon', 'le bulbe', 3, '🧅'],
    ['la cacahuète', 'la graine', 3, '🥜'],
    ['l’aubergine', 'le fruit', 3, '🍆'],
    ['le poivron', 'le fruit', 3],
    ['les lentilles', 'la graine', 3],
    ['le thé', 'la feuille', 3],
    ['le haricot vert', 'le fruit', 4],
    ['le concombre', 'le fruit', 4, '🥒'],
    ['l’ail', 'le bulbe', 4, '🧄'],
    ['la courgette', 'le fruit', 4],
    ['le café', 'la graine', 4],
    ['la vanille', 'le fruit', 4],
    ['le clou de girofle', 'la fleur', 4],
];

/** Produits que l’on boit ou qui parfument : « utilise » plutôt que « mange ». */
const USED = new Set(['le thé', 'le café', 'la vanille', 'le clou de girofle']);

/** Ce que l’on mange, pour l’explication « Dans la salade, on mange les feuilles. » */
const WHY_PART: Record<string, string> = {
    'la racine': 'la racine, qui pousse sous la terre',
    'la tige': 'la tige',
    'la feuille': 'les feuilles',
    'la fleur': 'la fleur (ou des boutons de fleurs)',
    'le fruit': 'le fruit, qui contient les graines',
    'la graine': 'la graine',
    'le tubercule': 'le tubercule, une tige souterraine gonflée de réserves',
    'le bulbe': 'le bulbe, fait de feuilles serrées gorgées de réserves',
};

/**
 * Distracteurs à éviter car en partie vrais : le tubercule est une tige (pomme de terre),
 * le bulbe est fait de feuilles (oignon, ail).
 */
const NOT_WRONG: Record<string, readonly string[]> = {
    'le tubercule': ['la tige'],
    'le bulbe': ['la feuille'],
};

function eatenItems(): Item[] {
    return EATEN.map(([food, part, band, emoji], i) => {
        const verb = USED.has(food) ? 'utilise-t-on' : 'mange-t-on';
        const pool = PARTS.filter((p) => p !== part && !(NOT_WRONG[part] ?? []).includes(p));
        const start = i % pool.length;
        const distractors = [...pool.slice(start), ...pool.slice(0, start)];
        const item: Item = {
            band,
            family: 'partie-mangee',
            prompt: `Quelle partie de la plante ${verb} dans ${food} ?`,
            answer: part,
            distractors,
            explanation: `Dans ${food}, on ${verb.replace('-t-on', '')} ${WHY_PART[part] ?? part}.`,
        };
        if (emoji) item.emoji = emoji;
        return item;
    });
}

/** [produit, plante qui le donne, tranche, emoji?] */
const GIVES: readonly (readonly [string, string, Band, string?])[] = [
    ['les pommes', 'le pommier', 1, '🍎'],
    ['les bananes', 'le bananier', 1, '🍌'],
    ['les noix de coco', 'le cocotier', 1, '🥥'],
    ['les oranges', 'l’oranger', 1, '🍊'],
    ['les cerises', 'le cerisier', 1, '🍒'],
    ['les mangues', 'le manguier', 1, '🥭'],
    ['les citrons', 'le citronnier', 1, '🍋'],
    ['les poires', 'le poirier', 1, '🍐'],
    ['les avocats', 'l’avocatier', 2, '🥑'],
    ['les fèves de cacao', 'le cacaoyer', 2],
    ['les dattes', 'le palmier dattier', 2],
    ['les olives', 'l’olivier', 2],
    ['les noix', 'le noyer', 2],
    ['le raisin', 'la vigne', 2, '🍇'],
    ['les grains de café', 'le caféier', 3],
    ['les noix de cajou', 'l’anacardier', 3],
    ['l’huile de palme', 'le palmier à huile', 3],
    ['le latex du caoutchouc naturel', 'l’hévéa', 3],
];

function givesItems(): Item[] {
    return GIVES.map(([product, plant, band, emoji], i) => {
        const others = GIVES.filter(([, p, b]) => p !== plant && b <= Math.max(band, 2)).map(([, p]) => p);
        const start = (i * 3) % others.length;
        const item: Item = {
            band,
            family: 'plante-utile',
            prompt: `Quelle plante donne ${product} ?`,
            answer: plant,
            distractors: [...others.slice(start), ...others.slice(0, start)].slice(0, 4),
            explanation: `${cap(product)} ${product.startsWith('les ') ? 'viennent' : 'vient'} ${ofThe(plant)}.`,
        };
        if (emoji) item.emoji = emoji;
        return item;
    });
}

/** [nom, emoji] — « Comment s’appelle ce fruit ou ce légume ? » */
const PRODUCE: readonly (readonly [string, string, string])[] = [
    ['l’ananas', '🍍', 'L’ananas pousse au ras du sol, au cœur d’une touffe de feuilles.'],
    ['la pastèque', '🍉', 'La pastèque contient plus de 90 % d’eau.'],
    ['le raisin', '🍇', 'Le raisin pousse en grappes sur la vigne.'],
    ['la fraise', '🍓', 'Les petits grains sur la fraise sont ses vrais fruits : des akènes.'],
    ['le kiwi', '🥝', 'Le kiwi est très riche en vitamine C.'],
    ['la pêche', '🍑', 'La pêche a un gros noyau qui renferme sa graine.'],
    ['le citron', '🍋', 'Le citron est un agrume très acide.'],
    ['la mangue', '🥭', 'La mangue pousse sur le manguier, un grand arbre des pays chauds.'],
    ['la banane', '🍌', 'Les bananes poussent en régimes sur le bananier.'],
    ['la pomme', '🍎', 'Il existe des milliers de variétés de pommes.'],
    ['la poire', '🍐', 'La poire pousse sur le poirier.'],
    ['la cerise', '🍒', 'La cerise a un noyau qui renferme sa graine.'],
    ['la carotte', '🥕', 'La carotte est une racine que l’on mange crue ou cuite.'],
    ['la pomme de terre', '🥔', 'La pomme de terre pousse sous la terre : c’est un tubercule.'],
    ['le maïs', '🌽', 'Le maïs est une céréale aux grains souvent jaunes.'],
    ['le concombre', '🥒', 'Le concombre contient beaucoup d’eau.'],
    ['l’aubergine', '🍆', 'L’aubergine est le fruit d’une plante cousine de la tomate.'],
    ['le brocoli', '🥦', 'Dans le brocoli, on mange des boutons de fleurs.'],
    ['l’oignon', '🧅', 'Couper un oignon fait souvent pleurer.'],
    ['le piment', '🌶️', 'Le piment pique grâce à une substance appelée capsaïcine.'],
];

function produceItems(): Item[] {
    return PRODUCE.map(([name, emoji, fact], i) => {
        const others = PRODUCE.filter(([n]) => n !== name).map(([n]) => n);
        const start = (i * 5) % others.length;
        return {
            band: 1,
            family: 'reconnaitre',
            prompt: 'Comment s’appelle ce fruit ou ce légume ?',
            answer: name,
            distractors: [...others.slice(start), ...others.slice(0, start)].slice(0, 4),
            emoji,
            explanation: fact,
        };
    });
}

const BAND_1 = rows(1, 'plante', [
    ['Quelle partie de la plante se trouve sous la terre ?', 'les racines', 'les feuilles|les fleurs|les fruits', 'Les racines fixent la plante dans le sol.', '🌱'],
    ['À quoi servent les racines ?', 'à puiser l’eau et à tenir la plante', 'à faire des fleurs|à attraper les insectes|à voir la lumière', 'Les racines boivent l’eau du sol.'],
    ['Quelle partie de la plante est souvent verte et plate ?', 'la feuille', 'la racine|la graine|le fruit', 'Les feuilles captent la lumière du Soleil.', '🍃'],
    ['Que fait une graine mise dans de la terre humide ?', 'elle germe', 'elle fond|elle s’envole|elle devient un caillou', 'Une petite plante sort de la graine.', '🌱'],
    ['De quoi une plante a-t-elle besoin pour pousser ?', 'd’eau, de lumière et d’air', 'de sucre et de lait|d’obscurité totale|de sel', 'Sans eau ou sans lumière, la plante s’affaiblit.', '🌱'],
    ['Que devient une plante qu’on oublie d’arroser ?', 'elle fane', 'elle grandit plus vite|elle devient bleue|elle donne plus de fleurs', 'Sans eau, la plante se dessèche.', '🥀'],
    ['Où trouve-t-on les pépins d’une pomme ?', 'au centre du fruit', 'dans la racine|dans la feuille|sur la tige', 'Les pépins sont les graines de la pomme.', '🍎'],
    ['De quelle couleur sont la plupart des feuilles ?', 'vertes', 'bleues|noires|blanches', 'Les feuilles sont vertes grâce à la chlorophylle.', '🍃'],
    ['En automne, en France, que font les feuilles de beaucoup d’arbres ?', 'elles jaunissent et tombent', 'elles deviennent bleues|elles grandissent|elles se changent en fleurs', 'L’arbre se met au repos pour l’hiver.', '🍂'],
    ['Quel insecte aide les fleurs en transportant leur pollen ?', 'l’abeille', 'le moustique|la puce|le pou', 'En butinant, l’abeille porte le pollen de fleur en fleur.', '🐝'],
    ['Que fabriquent les abeilles avec le nectar des fleurs ?', 'du miel', 'du lait|du pain|du sucre de canne', 'Le nectar est un jus sucré produit par les fleurs.', '🍯'],
    ['Qu’est-ce qu’un potager ?', 'un jardin où l’on cultive des légumes', 'un abri pour les poules|une sorte de soupe|une forêt', 'Tomates, salades et carottes poussent au potager.'],
    ['Avec quoi arrose-t-on les plantes ?', 'un arrosoir', 'une pelle|un râteau|un sécateur', 'L’arrosoir verse l’eau en pluie douce.'],
    ['Quel outil sert à creuser la terre ?', 'une pelle', 'un arrosoir|un sécateur|un tuyau', 'On creuse un trou pour planter.'],
    ['Où pousse le cactus dans la nature ?', 'dans le désert', 'dans la mer|sur la banquise|dans les grottes', 'Le cactus garde l’eau dans sa tige épaisse.', '🌵'],
    ['Vers quoi les jeunes tournesols se tournent-ils ?', 'le Soleil', 'la Lune|le nord|la rivière', 'Les jeunes tournesols suivent le Soleil dans la journée.', '🌻'],
    ['Quelle plante flotte sur l’eau des étangs ?', 'le nénuphar', 'le cactus|le blé|le sapin', 'Ses grandes feuilles rondes flottent à la surface.'],
    ['Quand le sapin garde-t-il ses aiguilles ?', 'toute l’année', 'seulement en été|jamais|une seule journée', 'Le sapin reste vert même en hiver.', '🌲'],
    ['Les plantes sont-elles vivantes ?', 'oui, elles naissent, grandissent et meurent', 'non, ce sont des objets|seulement les fleurs|seulement la nuit', 'Les plantes sont des êtres vivants, comme les animaux.'],
    ['Avec quelle plante fait-on la farine du pain ?', 'le blé', 'le coton|le tournesol|la rose', 'On moud les grains de blé pour obtenir la farine.', '🌾'],
    ['Comment s’appelle la partie colorée de la fleur ?', 'les pétales', 'les racines|les épines|les graines', 'Les pétales colorés attirent les insectes.', '🌸'],
    ['Quelle plante a des épines sur sa tige ?', 'le rosier', 'la salade|le blé|le nénuphar', 'Les épines protègent le rosier.', '🌹'],
    ['Avec quoi fait-on les frites ?', 'des pommes de terre', 'des carottes|des pommes|des oignons', 'Les pommes de terre sont coupées en bâtonnets puis cuites.', '🍟'],
]);

const BAND_2 = rows(2, 'vie', [
    ['Le tronc d’un arbre est…', 'sa tige', 'sa racine|sa feuille|sa fleur', 'Le tronc est une tige devenue dure, en bois.', '🌳'],
    ['D’où vient le fruit ?', 'de la fleur', 'de la racine|de la feuille|de la tige', 'Après la floraison, la fleur se transforme en fruit.'],
    ['Où le riz pousse-t-il souvent ?', 'dans des rizières inondées', 'dans le désert|sur la neige|dans les grottes', 'Le riz aime avoir les pieds dans l’eau.', '🍚'],
    ['Avec quelle plante fabrique-t-on du sucre ?', 'la canne à sucre', 'le coton|le blé|le cactus', 'On fait aussi du sucre avec la betterave.'],
    ['Le gland est le fruit de quel arbre ?', 'le chêne', 'le pommier|le sapin|le palmier', 'Un gland planté peut devenir un grand chêne.'],
    ['Que deviennent les feuilles mortes tombées au sol ?', 'de l’humus qui nourrit le sol', 'du plastique|du sable|des cailloux', 'Vers de terre et petits animaux les transforment.', '🍂'],
    ['Comment s’appelle la poudre fine produite par les fleurs ?', 'le pollen', 'le nectar|la sève|la résine', 'Le pollen permet aux fleurs de faire des graines.', '🌼'],
    ['Comment appelle-t-on le liquide sucré des fleurs ?', 'le nectar', 'le pollen|la sève|la rosée', 'Les abeilles le récoltent pour faire le miel.', '🐝'],
    ['Comment s’appelle le transport du pollen d’une fleur à une autre ?', 'la pollinisation', 'la germination|la photosynthèse|la respiration', 'Insectes et vent assurent la pollinisation.', '🐝'],
    ['Comment s’appelle la naissance d’une plante à partir d’une graine ?', 'la germination', 'la pollinisation|la floraison|la récolte', 'La graine gonfle puis une racine en sort.', '🌱'],
    ['Comment les graines du pissenlit voyagent-elles ?', 'avec le vent', 'dans l’eau seulement|en rampant|sous la terre', 'Ses graines ont de petits parachutes.'],
    ['Comment la noix de coco peut-elle voyager très loin ?', 'en flottant sur la mer', 'avec le vent|en roulant sur la route|portée par des fourmis', 'Elle peut germer sur une plage lointaine.', '🥥'],
    ['En mangeant des fruits, les oiseaux aident à…', 'disperser les graines', 'faire pleuvoir|arrêter le vent|chasser les insectes', 'Les graines rejetées plus loin germent ailleurs.'],
    ['Quel arbre géant d’Afrique garde beaucoup d’eau dans son tronc ?', 'le baobab', 'le sapin|le pommier|le bouleau', 'Le tronc du baobab peut stocker des milliers de litres d’eau.'],
    ['Que devient une plante gardée longtemps dans le noir ?', 'elle jaunit et s’affaiblit', 'elle devient plus verte|elle grandit plus forte|elle fleurit davantage', 'Sans lumière, elle ne peut plus fabriquer sa nourriture.'],
    ['Quelle partie de la plante transporte l’eau des racines aux feuilles ?', 'la tige', 'la fleur|le fruit|la graine', 'La sève monte dans la tige.'],
    ['Que mangent les plantes carnivores ?', 'des insectes', 'des vaches|des pierres|du pain', 'La dionée referme ses feuilles sur les insectes.'],
    ['Quel arbre donne les pommes de pin ?', 'le pin', 'le chêne|le palmier|le pommier', 'Les pommes de pin protègent les graines du pin.'],
    ['Que faut-il à une graine pour germer ?', 'de l’eau, de l’air et une bonne température', 'du sel|de la glace|du sucre', 'Une graine sèche peut attendre longtemps avant de germer.', '🌱'],
    ['Pourquoi les forêts sont-elles précieuses ?', 'elles produisent du dioxygène et abritent des animaux', 'elles fabriquent du plastique|elles empêchent le Soleil de briller|elles font fondre la neige', 'Les forêts sont essentielles à la vie sur Terre.', '🌳'],
    ['Comment s’appelle une grande forêt chaude et très humide ?', 'une forêt tropicale', 'une toundra|une steppe|un désert', 'L’Amazonie et la forêt du bassin du Congo sont des forêts tropicales.'],
    ['En France, à quelle saison les pommiers fleurissent-ils ?', 'au printemps', 'en hiver|en automne|jamais', 'Les fleurs du printemps deviennent les pommes de l’automne.', '🌸'],
    ['Quelle plante donne le coton ?', 'le cotonnier', 'le cacaoyer|le baobab|le palmier', 'Les fibres de coton entourent les graines du cotonnier.'],
    ['Le maïs, le blé et le riz sont des…', 'céréales', 'légumes-feuilles|fruits rouges|fleurs', 'Les céréales sont des plantes cultivées pour leurs grains.', '🌾'],
    ['Avec quelle céréale fait-on le pop-corn ?', 'le maïs', 'le blé|le riz|l’avoine', 'Les grains de maïs éclatent sous la chaleur.', '🍿'],
    ['À partir de quoi fabrique-t-on le chocolat ?', 'des fèves de cacao', 'des grains de café|des feuilles de thé|des graines de tournesol', 'Les fèves sont séchées, grillées puis broyées.', '🍫'],
    ['Avec quelle plante prépare-t-on l’attiéké ?', 'le manioc', 'le riz|le maïs|le mil', 'L’attiéké, semoule de manioc fermenté, est un plat ivoirien.'],
    ['Que tire-t-on des graines de tournesol ?', 'de l’huile', 'du sucre|du papier|du tissu', 'On presse les graines pour en faire de l’huile.', '🌻'],
    ['Comment appelle-t-on un terrain planté d’arbres fruitiers ?', 'un verger', 'un potager|une forêt|une prairie', 'Pommiers, poiriers et cerisiers poussent au verger.'],
    ['Comment appelle-t-on un ensemble de champs de vigne ?', 'un vignoble', 'un verger|un potager|une rizière', 'La vigne donne le raisin.', '🍇'],
]);

const BAND_3 = rows(3, 'botanique', [
    ['Quel pays est le premier producteur mondial de cacao ?', 'la Côte d’Ivoire', 'le Ghana|le Brésil|l’Inde', 'La Côte d’Ivoire produit environ 40 % du cacao mondial.'],
    ['Comment appelle-t-on le fruit du baobab ?', 'le pain de singe', 'la cabosse|la gousse de vanille|la pomme de pin', 'Sa pulpe blanche est riche en vitamine C.'],
    ['Comment s’appelle le fruit du cacaoyer ?', 'la cabosse', 'la gousse|le gland|la pomme de pin', 'La cabosse contient des dizaines de fèves de cacao.'],
    ['Comment appelle-t-on les arbres qui perdent leurs feuilles en hiver ?', 'des arbres à feuilles caduques', 'des arbres à feuilles persistantes|des conifères|des cactus', 'Le chêne et le pommier ont des feuilles caduques.'],
    ['Comment appelle-t-on les arbres qui gardent leurs feuilles toute l’année ?', 'des arbres à feuilles persistantes', 'des arbres à feuilles caduques|des arbres morts|des arbres fruitiers', 'Le sapin et le palmier gardent leurs feuilles.'],
    ['Les champignons sont…', 'ni des plantes ni des animaux', 'des plantes vertes|des animaux|des minéraux', 'Les champignons forment un règne à part : ils ne font pas de photosynthèse.', '🍄'],
    ['Où poussent les palétuviers, aux racines dans l’eau salée ?', 'dans les mangroves', 'dans le désert|en haute montagne|sur la banquise', 'Les mangroves bordent les côtes tropicales.'],
    ['Quelle partie femelle de la fleur reçoit le pollen ?', 'le pistil', 'les étamines|les pétales|les sépales', 'Le pistil contient les ovules, futures graines.'],
    ['Quelle partie mâle de la fleur produit le pollen ?', 'les étamines', 'le pistil|les sépales|les racines', 'Le pollen se forme au bout des étamines.'],
    ['Comment s’appellent les petites pièces vertes sous les pétales ?', 'les sépales', 'les étamines|les racines|les graines', 'Les sépales protègent le bouton de la fleur.'],
    ['Quel gaz les plantes vertes rejettent-elles à la lumière ?', 'le dioxygène', 'le dioxyde de carbone|l’azote|l’hélium', 'C’est grâce aux plantes que l’air contient du dioxygène.'],
    ['Où la sève circule-t-elle ?', 'dans des vaisseaux de la plante', 'dans les pétales seulement|dans le pollen|à l’extérieur de l’écorce', 'De fins tuyaux parcourent racines, tiges et feuilles.'],
    ['Quelle épice vient de l’écorce d’un arbre ?', 'la cannelle', 'le poivre|la vanille|le sel', 'On roule l’écorce séchée du cannelier en bâtons.'],
    ['Comment s’appelle la fabrication de nourriture par la plante grâce à la lumière ?', 'la photosynthèse', 'la germination|la pollinisation|la respiration', 'Avec la lumière, la plante fabrique du sucre.', '☀️'],
    ['Quel gaz les plantes absorbent-elles pour la photosynthèse ?', 'le dioxyde de carbone', 'le dioxygène|l’azote|l’hélium', 'La plante prend le dioxyde de carbone de l’air.'],
    ['Quel pigment rend les feuilles vertes ?', 'la chlorophylle', 'la sève|le pollen|la mélanine', 'La chlorophylle capte la lumière.', '🍃'],
    ['Quelle partie sort en premier de la graine qui germe ?', 'la racine', 'la fleur|le fruit|une feuille adulte', 'La petite racine s’enfonce d’abord dans le sol.'],
    ['Que contient une graine pour nourrir la jeune plante ?', 'des réserves de nourriture', 'de l’eau salée|des insectes|du sable', 'Ces réserves servent avant que les feuilles fonctionnent.'],
    ['Comment connaître l’âge d’un arbre coupé ?', 'en comptant les cernes du tronc', 'en comptant ses feuilles|en mesurant ses racines|en comptant ses fruits', 'Chaque année, l’arbre forme un nouveau cerne.'],
    ['Par quoi les feuilles du cactus sont-elles remplacées ?', 'par des épines', 'par des racines|par des fleurs|par des graines', 'Les épines limitent la perte d’eau et protègent le cactus.', '🌵'],
    ['Qu’est-ce que la déforestation ?', 'la destruction des forêts', 'la plantation d’arbres|la culture du riz|l’arrosage des plantes', 'On coupe les forêts pour le bois ou pour cultiver.'],
    ['Pourquoi la déforestation est-elle un problème ?', 'des animaux perdent leur habitat', 'il y a trop d’oxygène|les arbres deviennent trop grands|les fleurs deviennent bleues', 'Elle menace aussi le climat et les sols.'],
    ['Pourquoi met-on du compost au jardin ?', 'pour nourrir le sol', 'pour chasser la pluie|pour faire fondre la neige|pour attirer les serpents', 'Le compost est fait de déchets végétaux décomposés.', '♻️'],
    ['Près d’une fenêtre, de quel côté une plante se penche-t-elle ?', 'vers la lumière', 'vers le mur|vers le sol|elle ne bouge jamais', 'Les plantes poussent en direction de la lumière.'],
    ['Quel arbre d’Afrique de l’Ouest donne des noix dont on tire un beurre pour la peau ?', 'le karité', 'le cocotier|le baobab|l’hévéa', 'Le beurre de karité est surtout préparé par des femmes, en coopératives.'],
]);

const BAND_4 = rows(4, 'biologie', [
    ['Quel est l’arbre le plus haut du monde ?', 'le séquoia', 'le baobab|le chêne|le palmier', 'Un séquoia de Californie dépasse 115 mètres.', '🌲'],
    ['Comment le fraisier se multiplie-t-il sans graines ?', 'par des stolons', 'par des bulbes|par des spores|par des cônes', 'Les stolons sont des tiges qui rampent et forment de nouveaux pieds.', '🍓'],
    ['De quelle plante la vanille est-elle le fruit ?', 'd’une orchidée (le vanillier)', 'd’un palmier|d’un cactus|d’un chêne', 'Le vanillier est une orchidée grimpante : sa gousse est la vanille.'],
    ['Que produit la photosynthèse ?', 'des sucres et du dioxygène', 'du sel et de l’azote|du pétrole et de l’eau|des protéines et du dioxyde de carbone', 'Eau + dioxyde de carbone + lumière donnent sucres et dioxygène.'],
    ['Dans quelles parties des cellules végétales a lieu la photosynthèse ?', 'les chloroplastes', 'les noyaux|les globules rouges|les neurones', 'Les chloroplastes contiennent la chlorophylle.'],
    ['Par quels petits orifices les gaz entrent-ils dans les feuilles ?', 'les stomates', 'les racines|les pétales|les étamines', 'Les stomates s’ouvrent et se ferment sous la feuille.'],
    ['Comment s’appelle la perte d’eau par les feuilles ?', 'la transpiration', 'la germination|la pollinisation|la photosynthèse', 'Cette évaporation aide la sève à monter.'],
    ['Que contient la sève brute ?', 'de l’eau et des sels minéraux', 'du sucre seulement|du sang|du pollen', 'Elle monte des racines vers les feuilles.'],
    ['Que transporte la sève élaborée ?', 'les sucres fabriqués par les feuilles', 'l’eau de pluie pure|le pollen|du sable', 'Elle nourrit toutes les parties de la plante.'],
    ['Les plantes respirent-elles ?', 'oui, jour et nuit', 'non, jamais|seulement le jour|seulement en hiver', 'La respiration ne s’arrête jamais ; la photosynthèse, seulement à la lumière.'],
    ['Après la fécondation, que devient l’ovaire de la fleur ?', 'le fruit', 'la racine|la tige|la feuille', 'Le fruit protège les graines.'],
    ['Après la fécondation, que deviennent les ovules ?', 'les graines', 'les pétales|les racines|les feuilles', 'Chaque ovule fécondé devient une graine.'],
    ['Où les conifères, comme le pin, portent-ils leurs graines ?', 'dans des cônes', 'dans des cabosses|dans des gousses|dans des baies', 'Les conifères n’ont pas de vraies fleurs ni de fruits.', '🌲'],
    ['Grâce à quoi les fougères se reproduisent-elles ?', 'des spores', 'des graines|des fruits|des bulbes', 'Les spores se trouvent sous les feuilles des fougères.'],
    ['Qu’est-ce qu’un lichen ?', 'une association entre une algue et un champignon', 'une mousse de mer|une fleur sans pétales|une racine aérienne', 'L’algue fabrique la nourriture, le champignon retient l’eau.'],
    ['Qu’est-ce que le bouturage ?', 'planter un morceau de tige pour obtenir une nouvelle plante', 'semer une graine|arroser une fleur|couper toutes les feuilles', 'La nouvelle plante est identique à la plante mère.'],
    ['À quelle famille de plantes le blé appartient-il ?', 'les graminées', 'les cactus|les orchidées|les conifères', 'Le riz, le maïs et le mil sont aussi des graminées.', '🌾'],
    ['En quoi les légumineuses, comme le haricot, enrichissent-elles le sol ?', 'en azote', 'en sable|en sel|en plastique', 'Des bactéries de leurs racines fixent l’azote de l’air.'],
    ['Combien d’années un baobab peut-il vivre ?', 'plus de 1 000 ans', 'environ 10 ans|environ 50 ans|environ 100 ans', 'Certains baobabs ont plus de 2 000 ans.'],
    ['De quelle plante a-t-on d’abord tiré la quinine contre le paludisme ?', 'le quinquina', 'le cacaoyer|le baobab|le tournesol', 'La quinine vient de l’écorce du quinquina.'],
    ['Quel savant suédois a donné un nom en deux mots à chaque espèce ?', 'Carl von Linné', 'Charles Darwin|Louis Pasteur|Gregor Mendel', 'Par exemple Homo sapiens pour l’être humain.'],
    ['Qui a découvert les lois de l’hérédité en étudiant des petits pois ?', 'Gregor Mendel', 'Carl von Linné|Charles Darwin|Isaac Newton', 'Mendel a croisé des milliers de plants de petits pois.'],
    ['Quelle grande forêt tropicale d’Afrique centrale est la 2e du monde ?', 'la forêt du bassin du Congo', 'la forêt de Brocéliande|la taïga|la forêt Noire', 'Elle s’étend sur plusieurs pays d’Afrique centrale.'],
    ['Pourquoi les feuilles changent-elles de couleur en automne ?', 'la chlorophylle disparaît', 'le vent les peint|elles boivent trop d’eau|elles brûlent au soleil', 'Les autres pigments, jaunes et rouges, deviennent visibles.', '🍂'],
    ['Quelle partie de la plante pousse toujours vers le bas ?', 'la racine', 'la tige|la fleur|le bourgeon', 'Les racines suivent la gravité.'],
    ['Sur quel continent cultive-t-on la plus grande partie du riz ?', 'en Asie', 'en Antarctique|en Océanie|en Europe', 'La Chine et l’Inde sont les plus grands producteurs.'],
    ['D’où le caféier est-il originaire ?', 'd’Éthiopie', 'de France|du Canada|de Norvège', 'Le café arabica est né sur les hauts plateaux éthiopiens.'],
    ['D’où la pomme de terre est-elle originaire ?', 'd’Amérique du Sud', 'd’Europe|d’Afrique|d’Australie', 'Les peuples des Andes la cultivaient bien avant l’arrivée des Européens.', '🥔'],
    ['D’où le cacaoyer est-il originaire ?', 'd’Amérique tropicale', 'd’Afrique de l’Ouest|d’Europe|d’Asie', 'Il a ensuite été cultivé en Afrique, aujourd’hui première région productrice.'],
    ['D’où le manioc est-il originaire ?', 'd’Amérique du Sud', 'd’Afrique de l’Ouest|d’Europe|d’Asie', 'Il est devenu un aliment de base dans toute l’Afrique.'],
    ['Dans quel pays le maïs a-t-il été cultivé pour la première fois ?', 'au Mexique', 'en France|en Chine|en Égypte', 'Il a été domestiqué il y a environ 9 000 ans.', '🌽'],
    ['Quelle plante a la plus grande fleur du monde ?', 'la rafflésie', 'le tournesol|la rose|la tulipe', 'Sa fleur peut mesurer près d’un mètre et sent très mauvais.'],
    ['Dans une chaîne alimentaire, les plantes vertes sont…', 'des producteurs', 'des consommateurs|des prédateurs|des parasites', 'Elles fabriquent leur propre matière grâce à la lumière.'],
]);

export const plantItems = lazy((): Item[] => [...eatenItems(), ...givesItems(), ...produceItems(), ...BAND_1, ...BAND_2, ...BAND_3, ...BAND_4]);
