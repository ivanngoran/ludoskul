import { lazy, rows, type Band, type Item } from '../bank.js';

/** VOCAB — synonymes, contraires, mots génériques, familles, sens, expressions, préfixes, niveaux de langue. */

type Pair = readonly [string, string, string];

function synonyms(band: Band, list: readonly Pair[]): Item[] {
    return list.map(([w, a, d]) => ({
        band,
        family: 'synonyme',
        prompt: `Quel mot veut dire presque la même chose que « ${w} » ?`,
        answer: a,
        distractors: d.split('|'),
        explanation: `« ${w} » et « ${a} » sont des synonymes : ils ont presque le même sens.`,
    }));
}

function antonyms(band: Band, list: readonly Pair[]): Item[] {
    return list.map(([w, a, d]) => ({
        band,
        family: 'contraire',
        prompt: `Quel est le contraire de « ${w} » ?`,
        answer: a,
        distractors: d.split('|'),
        explanation: `« ${w} » et « ${a} » sont des contraires.`,
    }));
}

const SYN_1: readonly Pair[] = [
    ['content', 'heureux', 'triste|fâché|fatigué'],
    ['joli', 'beau', 'laid|lent|sale'],
    ['commencer', 'débuter', 'finir|arrêter|dormir'],
    ['finir', 'terminer', 'commencer|débuter|courir'],
    ['un vélo', 'une bicyclette', 'une voiture|un camion|une moto'],
    ['une auto', 'une voiture', 'un vélo|un avion|un bateau'],
    ['un bateau', 'un navire', 'un avion|un train|un camion'],
    ['un docteur', 'un médecin', 'un boulanger|un pilote|un facteur'],
    ['drôle', 'amusant', 'triste|ennuyeux|sérieux'],
    ['gentil', 'aimable', 'méchant|cruel|grognon'],
    ['triste', 'malheureux', 'joyeux|content|heureux'],
    ['calme', 'tranquille', 'agité|bruyant|nerveux'],
    ['casser', 'briser', 'réparer|coller|construire'],
    ['sauter', 'bondir', 'marcher|dormir|ramper'],
    ['malade', 'souffrant', 'guéri|solide|joyeux'],
    ['un habit', 'un vêtement', 'un jouet|un outil|un repas'],
];

const SYN_2: readonly Pair[] = [
    ['joyeux', 'gai', 'triste|morose|grognon'],
    ['construire', 'bâtir', 'détruire|démolir|casser'],
    ['lancer', 'jeter', 'attraper|garder|saisir'],
    ['facile', 'simple', 'difficile|compliqué|pénible'],
    ['bizarre', 'étrange', 'normal|banal|habituel'],
    ['ancien', 'vieux', 'neuf|moderne|récent'],
    ['brave', 'courageux', 'peureux|lâche|craintif'],
    ['peureux', 'craintif', 'courageux|brave|audacieux'],
    ['fâché', 'en colère', 'calme|ravi|serein'],
    ['énorme', 'gigantesque', 'minuscule|petit|fin'],
    ['vite', 'rapidement', 'lentement|doucement|tard'],
    ['souvent', 'fréquemment', 'rarement|jamais|parfois'],
    ['une erreur', 'une faute', 'une réussite|une réponse|une victoire'],
    ['le début', 'le commencement', 'la fin|le milieu|la suite'],
    ['interroger', 'questionner', 'répondre|ignorer|écouter'],
    ['se dépêcher', 'se presser', 'traîner|flâner|attendre'],
    ['un professeur', 'un enseignant', 'un élève|un cuisinier|un pompier'],
    ['habiter', 'résider', 'voyager|déménager|partir'],
];

const SYN_3: readonly Pair[] = [
    ['dissimuler', 'cacher', 'montrer|révéler|exposer'],
    ['célèbre', 'connu', 'inconnu|ignoré|anonyme'],
    ['un cadeau', 'un présent', 'un oubli|un achat|un vol'],
    ['une demeure', 'une maison', 'une voiture|une forêt|une route'],
    ['épouvanté', 'terrifié', 'rassuré|calme|amusé'],
    ['ravi', 'enchanté', 'déçu|fâché|mécontent'],
    ['un camarade', 'un compagnon', 'un ennemi|un rival|un adversaire'],
    ['prodigieux', 'extraordinaire', 'banal|ordinaire|commun'],
    ['obstiné', 'têtu', 'docile|souple|obéissant'],
    ['bavard', 'loquace', 'silencieux|muet|discret'],
    ['affreux', 'horrible', 'magnifique|superbe|charmant'],
    ['robuste', 'solide', 'fragile|faible|délicat'],
    ['une frayeur', 'une peur', 'une joie|une surprise|une colère'],
    ['apercevoir', 'entrevoir', 'cacher|ignorer|oublier'],
];

const SYN_4: readonly Pair[] = [
    ['perspicace', 'clairvoyant', 'naïf|distrait|crédule'],
    ['éphémère', 'passager', 'éternel|durable|permanent'],
    ['méticuleux', 'minutieux', 'négligent|brouillon|désordonné'],
    ['la quiétude', 'la tranquillité', 'l’agitation|l’inquiétude|le vacarme'],
    ['véloce', 'rapide', 'lent|lourd|paresseux'],
    ['sinistre', 'lugubre', 'joyeux|gai|riant'],
    ['affable', 'aimable', 'désagréable|hautain|grossier'],
    ['intrépide', 'audacieux', 'peureux|timide|craintif'],
    ['taciturne', 'silencieux', 'bavard|loquace|expansif'],
    ['vétuste', 'délabré', 'neuf|moderne|rénové'],
    ['anodin', 'insignifiant', 'grave|important|sérieux'],
    ['insipide', 'fade', 'savoureux|épicé|relevé'],
    ['opulent', 'riche', 'pauvre|modeste|démuni'],
    ['s’esclaffer', 'éclater de rire', 'pleurer|bouder|soupirer'],
    ['exhaustif', 'complet', 'partiel|incomplet|résumé'],
    ['frugal', 'sobre', 'copieux|abondant|gargantuesque'],
    ['un périple', 'un long voyage', 'un repos|un repas|une fête'],
    ['hilare', 'très joyeux', 'abattu|furieux|ennuyé'],
];

const ANT_1: readonly Pair[] = [
    ['grand', 'petit', 'gros|long|haut'],
    ['chaud', 'froid', 'tiède|brûlant|doux'],
    ['le jour', 'la nuit', 'le matin|le soleil|la lumière'],
    ['ouvrir', 'fermer', 'pousser|tirer|entrer'],
    ['monter', 'descendre', 'grimper|sauter|courir'],
    ['rapide', 'lent', 'vif|pressé|fort'],
    ['plein', 'vide', 'rempli|lourd|gros'],
    ['gentil', 'méchant', 'aimable|poli|doux'],
    ['propre', 'sale', 'net|beau|clair'],
    ['jeune', 'vieux', 'petit|nouveau|neuf'],
    ['entrer', 'sortir', 'venir|marcher|rester'],
    ['gagner', 'perdre', 'jouer|réussir|courir'],
    ['lourd', 'léger', 'gros|dur|épais'],
    ['devant', 'derrière', 'dessus|près|avant'],
    ['allumer', 'éteindre', 'brûler|briller|chauffer'],
    ['acheter', 'vendre', 'payer|prendre|choisir'],
    ['rire', 'pleurer', 'sourire|chanter|parler'],
    ['debout', 'assis', 'droit|grand|levé'],
    ['toujours', 'jamais', 'souvent|parfois|encore'],
    ['beaucoup', 'peu', 'trop|plusieurs|très'],
    ['long', 'court', 'grand|large|haut'],
    ['dedans', 'dehors', 'dessous|ici|loin'],
    ['avant', 'après', 'devant|pendant|tôt'],
    ['haut', 'bas', 'grand|long|large'],
];

const ANT_2: readonly Pair[] = [
    ['facile', 'difficile', 'simple|rapide|agréable'],
    ['large', 'étroit', 'long|grand|vaste'],
    ['clair', 'sombre', 'lumineux|blanc|brillant'],
    ['accepter', 'refuser', 'prendre|recevoir|vouloir'],
    ['construire', 'détruire', 'bâtir|fabriquer|réparer'],
    ['augmenter', 'diminuer', 'grandir|ajouter|monter'],
    ['la guerre', 'la paix', 'la bataille|le combat|la dispute'],
    ['la victoire', 'la défaite', 'le succès|la réussite|le match'],
    ['l’entrée', 'la sortie', 'la porte|le couloir|l’accès'],
    ['le départ', 'l’arrivée', 'le voyage|la route|le chemin'],
    ['la question', 'la réponse', 'la demande|le problème|l’exercice'],
    ['se souvenir', 'oublier', 'se rappeler|penser|retenir'],
    ['autoriser', 'interdire', 'permettre|accepter|laisser'],
    ['rapprocher', 'éloigner', 'approcher|attirer|joindre'],
    ['l’intérieur', 'l’extérieur', 'le dedans|le centre|le milieu'],
    ['sec', 'mouillé', 'aride|dur|chaud'],
];

const ANT_3: readonly Pair[] = [
    ['possible', 'impossible', 'probable|facile|réalisable'],
    ['honnête', 'malhonnête', 'sincère|franc|loyal'],
    ['lisible', 'illisible', 'clair|net|propre'],
    ['poli', 'impoli', 'aimable|gentil|courtois'],
    ['patient', 'impatient', 'calme|tranquille|serein'],
    ['connu', 'inconnu', 'célèbre|fameux|reconnu'],
    ['juste', 'injuste', 'équitable|honnête|droit'],
    ['heureux', 'malheureux', 'joyeux|content|ravi'],
    ['coller', 'décoller', 'fixer|attacher|scotcher'],
    ['habiller', 'déshabiller', 'vêtir|couvrir|enfiler'],
    ['obéir', 'désobéir', 'écouter|respecter|suivre'],
    ['visible', 'invisible', 'apparent|clair|évident'],
    ['adroit', 'maladroit', 'habile|agile|doué'],
    ['ancien', 'moderne', 'vieux|antique|âgé'],
    ['calme', 'agité', 'paisible|tranquille|serein'],
    ['abondant', 'rare', 'nombreux|copieux|riche'],
];

const ANT_4: readonly Pair[] = [
    ['optimiste', 'pessimiste', 'confiant|joyeux|enthousiaste'],
    ['le courage', 'la lâcheté', 'la bravoure|l’audace|la force'],
    ['la générosité', 'l’avarice', 'la bonté|le partage|la gentillesse'],
    ['modeste', 'orgueilleux', 'humble|simple|discret'],
    ['le maximum', 'le minimum', 'le sommet|le record|le total'],
    ['majeur', 'mineur', 'principal|important|essentiel'],
    ['légal', 'illégal', 'permis|autorisé|officiel'],
    ['responsable', 'irresponsable', 'sérieux|fiable|prudent'],
    ['l’accord', 'le désaccord', 'l’entente|la paix|l’union'],
    ['réel', 'irréel', 'vrai|concret|véritable'],
    ['éphémère', 'durable', 'bref|court|passager'],
    ['prudent', 'imprudent', 'attentif|sage|réfléchi'],
    ['la sympathie', 'l’antipathie', 'l’amitié|l’affection|la tendresse'],
];

const GENERIC = rows(1, 'mot-generique', [
    ['Pomme, banane et mangue sont des…', 'fruits', 'légumes|animaux|outils', 'Ce sont tous des fruits.'],
    ['Chien, chat et lapin sont des…', 'animaux', 'fruits|meubles|jouets', 'Ce sont tous des animaux.'],
    ['Rouge, bleu et vert sont des…', 'couleurs', 'chiffres|fleurs|jours', 'Ce sont toutes des couleurs.'],
    ['Lundi, mardi et mercredi sont des…', 'jours', 'mois|saisons|années', 'Ce sont des jours de la semaine.'],
    ['Janvier, mars et juillet sont des…', 'mois', 'jours|saisons|fêtes', 'Ce sont des mois de l’année.'],
    ['Carotte, poireau et chou sont des…', 'légumes', 'fruits|fleurs|céréales', 'Ce sont tous des légumes.'],
    ['Marteau, scie et tournevis sont des…', 'outils', 'jouets|meubles|vêtements', 'Ce sont tous des outils.'],
    ['Guitare, tambour et flûte sont des…', 'instruments de musique', 'outils|jouets|meubles', 'On fait de la musique avec : ce sont des instruments.'],
    ['Pantalon, robe et chemise sont des…', 'vêtements', 'meubles|chaussures|bijoux', 'On les porte sur soi : ce sont des vêtements.'],
    ['Voiture, bus et train sont des…', 'véhicules', 'bâtiments|animaux|outils', 'Ils servent à transporter : ce sont des véhicules.'],
    ['Rose, tulipe et marguerite sont des…', 'fleurs', 'arbres|fruits|légumes', 'Ce sont toutes des fleurs.'],
    ['Football, basket et tennis sont des…', 'sports', 'jeux de cartes|métiers|instruments', 'Ce sont des sports.'],
    ['Fourchette, cuillère et couteau sont des…', 'couverts', 'outils|jouets|meubles', 'On mange avec : ce sont des couverts.'],
    ['Triangle, carré et cercle sont des…', 'formes', 'nombres|lettres|couleurs', 'Ce sont des formes géométriques.'],
    ['Aigle, pigeon et moineau sont des…', 'oiseaux', 'poissons|insectes|reptiles', 'Ils ont des plumes : ce sont des oiseaux.'],
    ['Été, hiver et automne sont des…', 'saisons', 'mois|jours|fêtes', 'Il y a quatre saisons : printemps, été, automne, hiver.'],
    ['Bras, jambe et main sont des…', 'parties du corps', 'vêtements|outils|animaux', 'Ce sont des parties du corps.'],
    ['Table, chaise et armoire sont des…', 'meubles', 'outils|véhicules|vêtements', 'Ce sont des meubles.'],
    ['Médecin, boulanger et pompier sont des…', 'métiers', 'sports|outils|loisirs', 'Ce sont des métiers.'],
]);

/** Mots génériques plus savants (félins, céréales) : à partir du CE2. */
const GENERIC_2 = rows(2, 'mot-generique', [
    ['Lion, tigre et guépard sont des…', 'félins', 'rongeurs|oiseaux|reptiles', 'Le lion, le tigre et le guépard sont des félins, comme le chat.'],
    ['Riz, maïs et mil sont des…', 'céréales', 'fruits|légumes secs|épices', 'Ce sont des céréales : on mange leurs grains.'],
]);

const SENS = rows(2, 'sens', [
    ['Un boulanger fabrique…', 'du pain', 'des meubles|des chaussures|des bijoux', 'Le boulanger fait le pain et les croissants.'],
    ['Un apiculteur élève…', 'des abeilles', 'des poules|des moutons|des poissons', 'L’apiculteur élève des abeilles et récolte leur miel.'],
    ['Un vétérinaire soigne…', 'les animaux', 'les voitures|les plantes|les maisons', 'Le vétérinaire est le médecin des animaux.'],
    ['Un pédiatre soigne…', 'les enfants', 'les animaux|les voitures|les arbres', 'Le pédiatre est le médecin des enfants.'],
    ['Un cordonnier répare…', 'les chaussures', 'les montres|les toits|les voitures', 'Le cordonnier répare les chaussures.'],
    ['Un horloger répare…', 'les montres', 'les chaussures|les vélos|les ordinateurs', 'L’horloger répare les montres et les horloges.'],
    ['Un menuisier travaille…', 'le bois', 'le métal|le pain|le tissu', 'Le menuisier fabrique des meubles et des portes en bois.'],
    ['Une ruche est la maison…', 'des abeilles', 'des poules|des lapins|des chevaux', 'Les abeilles vivent dans la ruche.'],
    ['Une niche est la maison…', 'du chien', 'du cheval|des abeilles|du lapin', 'Le chien dort dans sa niche.'],
    ['Une écurie abrite…', 'des chevaux', 'des poules|des abeilles|des poissons', 'Les chevaux dorment à l’écurie.'],
    ['Une bibliothèque contient…', 'des livres', 'des fruits|des voitures|des animaux', 'On emprunte des livres à la bibliothèque.'],
    ['Un aquarium contient…', 'des poissons', 'des oiseaux|des livres|des fleurs', 'Les poissons vivent dans l’eau de l’aquarium.'],
    ['Une boussole sert à…', 'trouver le nord', 'mesurer la chaleur|lire l’heure|peser les fruits', 'L’aiguille de la boussole indique le nord.'],
    ['Un thermomètre mesure…', 'la température', 'le poids|la longueur|l’heure', 'Le thermomètre indique s’il fait chaud ou froid.'],
    ['Un dictionnaire sert à…', 'chercher le sens des mots', 'faire des calculs|écouter de la musique|dessiner des cartes', 'Le dictionnaire explique le sens des mots.'],
    ['Une loupe sert à…', 'voir en plus gros', 'voir dans le noir|entendre de loin|mesurer le temps', 'La loupe grossit ce qu’on regarde.'],
    ['Un sablier mesure…', 'le temps qui passe', 'la température|le poids|la vitesse du vent', 'Le sable s’écoule pendant un temps précis.'],
    ['Un poulailler abrite…', 'des poules', 'des vaches|des abeilles|des chevaux', 'Les poules vivent au poulailler.'],
    ['Un pêcheur attrape…', 'des poissons', 'des oiseaux|des papillons|des lapins', 'Le pêcheur attrape des poissons.'],
    ['Un facteur apporte…', 'le courrier', 'le pain|les médicaments|les meubles', 'Le facteur distribue les lettres et les colis.'],
    ['Un architecte dessine…', 'des bâtiments', 'des vêtements|des bijoux|des affiches', 'L’architecte imagine et dessine les bâtiments.'],
]);

const FAMILLE_Q = 'Quel mot n’est pas de la même famille que les autres ?';
function fam(band: Band, list: readonly (readonly [string, string])[]): Item[] {
    return list.map(([family, intrus]) => ({
        band,
        family: 'famille',
        prompt: FAMILLE_Q,
        answer: intrus,
        distractors: family.split('|'),
        explanation: `« ${intrus} » ressemble aux autres mots, mais n’a pas le même sens : il n’est pas de la famille de « ${family.split('|')[0] ?? ''} ».`,
    }));
}

const FAMILLES_2 = fam(2, [
    ['chanter|chanteur|chanson', 'champ'],
    ['dent|dentiste|dentifrice', 'danse'],
    ['fleur|fleuriste|fleurir', 'flûte'],
    ['grand|grandir|agrandir', 'gant'],
    ['froid|froideur|refroidir', 'foire'],
    ['blanc|blancheur|blanchir', 'banc'],
    ['jour|journée|journal', 'jouer'],
    ['école|écolier|scolaire', 'écorce'],
    ['cheval|chevalier|chevaucher', 'cheveu'],
    ['mur|muraille|emmurer', 'mûr'],
    ['nager|nageur|nage', 'nappe'],
    ['dormir|dortoir|endormi', 'dorer'],
    ['lait|laitier|allaiter', 'laid'],
    ['poisson|poissonnier|poissonnerie', 'poison'],
]);

const FAMILLES_3 = fam(3, [
    ['terre|terrain|enterrer', 'terreur'],
    ['mer|marin|marée', 'mère'],
    ['jardin|jardinier|jardiner', 'jarre'],
    ['pied|piéton|piétiner', 'pierre'],
    ['nuit|nocturne|minuit', 'nuage'],
    ['main|manuel|manucure', 'magie'],
    ['bois|boisé|déboiser', 'boisson'],
    ['roi|royaume|royal', 'rose'],
    ['porte|portail|portier', 'porc'],
    ['sel|salière|saler', 'selle'],
    ['sable|sablier|ensablé', 'sabre'],
    ['mont|montagne|montagnard', 'monstre'],
    ['chaud|chaleur|réchauffer', 'chausser'],
]);

const FAMILLES_4 = fam(4, [
    ['soleil|solaire|ensoleillé', 'solide'],
    ['lune|lunaire|alunir', 'lutin'],
    ['livre|libraire|librairie', 'livrer'],
    ['vent|venteux|éventail', 'vendre'],
    ['courir|coureur|course', 'courage'],
    ['écrire|écriture|écrivain', 'écran'],
    ['voir|vision|revoir', 'voile'],
    ['eau|aquatique|aquarium', 'oiseau'],
    ['bras|brassard|embrasser', 'brave'],
    ['peur|peureux|apeuré', 'peu'],
    ['lire|lecture|lecteur', 'lit'],
]);

const EXPRESSIONS_3 = rows(3, 'expression', [
    ['Que veut dire « avoir un chat dans la gorge » ?', 'être enroué', 'avoir faim|avoir peur|être en colère', 'On a la voix cassée, comme si un chat bloquait la gorge.'],
    ['Que veut dire « poser un lapin » ?', 'ne pas venir à un rendez-vous', 'offrir un cadeau|partir en vacances|faire une blague', 'Poser un lapin, c’est ne pas venir alors qu’on était attendu.'],
    ['Que veut dire « tomber dans les pommes » ?', 's’évanouir', 'manger des fruits|se tromper|s’endormir le soir', 'Tomber dans les pommes, c’est perdre connaissance.'],
    ['Que veut dire « coûter les yeux de la tête » ?', 'coûter très cher', 'faire mal aux yeux|être gratuit|être très beau', 'C’est une façon imagée de dire que c’est très cher.'],
    ['Que veut dire « avoir la tête dans les nuages » ?', 'être distrait', 'avoir mal à la tête|être très grand|avoir froid', 'On pense à autre chose, on rêve.'],
    ['Que veut dire « donner sa langue au chat » ?', 'renoncer à deviner', 'nourrir son chat|parler trop|se taire par politesse', 'On abandonne et on demande la réponse.'],
    ['Que veut dire « avoir une faim de loup » ?', 'avoir très faim', 'avoir peur des loups|manger de la viande|ne pas avoir faim', 'Le loup a la réputation d’être affamé.'],
    ['Que veut dire « être muet comme une carpe » ?', 'ne rien dire', 'bien nager|parler fort|chanter faux', 'La carpe ouvre la bouche sans faire de bruit : être muet comme une carpe, c’est ne rien dire.'],
    ['Que veut dire « mettre la main à la pâte » ?', 'participer au travail', 'faire un gâteau|se salir les mains|se reposer', 'On aide, on participe à ce qu’il faut faire.'],
    ['Que veut dire « avoir le cœur sur la main » ?', 'être généreux', 'être malade du cœur|être amoureux|avoir mal à la main', 'Une personne qui a le cœur sur la main aime donner.'],
    ['Que veut dire « il pleut des cordes » ?', 'il pleut très fort', 'il ne pleut pas|il neige|il fait beau', 'La pluie tombe si fort qu’on dirait des cordes.'],
    ['Que veut dire « être haut comme trois pommes » ?', 'être tout petit', 'être très grand|aimer les pommes|être en hauteur', 'Trois pommes empilées, ce n’est pas bien haut !'],
    ['Que veut dire « prendre ses jambes à son cou » ?', 's’enfuir en courant', 'faire de la gymnastique|se blesser|marcher lentement', 'On court très vite pour se sauver.'],
    ['Que veut dire « avoir la main verte » ?', 'savoir faire pousser les plantes', 'avoir les mains sales|être malade|peindre en vert', 'Les plantes poussent bien chez les gens qui ont la main verte.'],
    ['Que veut dire « raconter des salades » ?', 'dire des mensonges', 'préparer un repas|parler de légumes|chanter', 'Raconter des salades, c’est inventer des histoires fausses.'],
    ['Que veut dire « être comme un poisson dans l’eau » ?', 'être très à l’aise', 'savoir nager|avoir froid|être mouillé', 'Le poisson est à l’aise dans l’eau : on se sent bien.'],
]);

const EXPRESSIONS_4 = rows(4, 'expression', [
    ['Que veut dire « avoir un poil dans la main » ?', 'être paresseux', 'être poilu|être très fort|être adroit', 'Celui qui a un poil dans la main n’aime pas travailler.'],
    ['Que veut dire « se lever du pied gauche » ?', 'être de mauvaise humeur', 'être gaucher|se lever tôt|boiter', 'On est grognon toute la journée.'],
    ['Que veut dire « être une tête de mule » ?', 'être têtu', 'être bête|aimer les animaux|avoir une grosse tête', 'La mule a la réputation d’être têtue.'],
    ['Que veut dire « faire la sourde oreille » ?', 'faire semblant de ne pas entendre', 'avoir mal aux oreilles|écouter attentivement|parler doucement', 'On entend très bien, mais on fait comme si de rien n’était.'],
    ['Que veut dire « rire jaune » ?', 'rire sans en avoir envie', 'rire très fort|rire en mangeant|rire d’une blague', 'On se force à rire alors qu’on est gêné ou vexé.'],
    ['Que veut dire « voir la vie en rose » ?', 'être optimiste', 'porter des lunettes|aimer les fleurs|être triste', 'Tout paraît beau et joyeux.'],
    ['Que veut dire « mettre de l’eau dans son vin » ?', 'devenir moins exigeant', 'cuisiner|se tromper|boire beaucoup', 'On accepte de faire des efforts pour s’entendre.'],
    ['Que veut dire « avoir les yeux plus gros que le ventre » ?', 'se servir plus qu’on ne peut manger', 'avoir de grands yeux|avoir très sommeil|voir très loin', 'On prend trop, et on ne peut pas tout finir.'],
    ['Que veut dire « chercher une aiguille dans une botte de foin » ?', 'chercher une chose presque introuvable', 'faire de la couture|travailler à la ferme|ranger sa chambre', 'Une aiguille dans le foin, c’est très difficile à trouver.'],
    ['Que veut dire « tourner sept fois sa langue dans sa bouche » ?', 'réfléchir avant de parler', 'parler très vite|avoir mal aux dents|bégayer', 'On prend le temps de réfléchir avant de dire quelque chose.'],
    ['Que veut dire « couper la parole » ?', 'interrompre quelqu’un', 'parler trop bas|écrire une lettre|se taire', 'On parle alors que l’autre n’a pas fini.'],
    ['Que veut dire « casser les pieds » ?', 'ennuyer quelqu’un', 'se blesser|danser|marcher vite', 'Casser les pieds, c’est agacer quelqu’un.'],
    ['Que veut dire « être tiré à quatre épingles » ?', 'être très bien habillé', 'être piqué|être en retard|être très fatigué', 'Tout est bien en place, comme fixé par des épingles.'],
    ['Que veut dire « mettre les pieds dans le plat » ?', 'dire une chose gênante sans réfléchir', 'renverser son repas|marcher pieds nus|faire la cuisine', 'On aborde maladroitement un sujet délicat.'],
]);

const PREFIXES = rows(3, 'prefixe', [
    ['Dans « refaire », que veut dire « re- » ?', 'de nouveau', 'pas du tout|avant|contre', 'Refaire, c’est faire de nouveau.'],
    ['Dans « impossible », que veut dire « im- » ?', 'le contraire', 'de nouveau|très|avant', 'Impossible est le contraire de possible.'],
    ['Dans « préhistoire », que veut dire « pré- » ?', 'avant', 'après|contre|sous', 'La préhistoire, c’est la période avant l’invention de l’écriture.'],
    ['Dans « antivol », que veut dire « anti- » ?', 'contre', 'avant|avec|de nouveau', 'Un antivol protège contre le vol.'],
    ['Dans « sous-marin », que veut dire « sous- » ?', 'en dessous', 'au-dessus|à côté|très loin', 'Le sous-marin navigue sous la mer.'],
    ['Dans « bicyclette », que veut dire « bi- » ?', 'deux', 'un|trois|plusieurs', 'Une bicyclette a deux roues.'],
    ['Dans « tricycle », que veut dire « tri- » ?', 'trois', 'deux|quatre|un', 'Un tricycle a trois roues.'],
    ['Dans « multicolore », que veut dire « multi- » ?', 'plusieurs', 'un seul|aucun|deux', 'Multicolore : de plusieurs couleurs.'],
    ['Dans « fillette », que veut dire « -ette » ?', 'petit', 'grand|vieux|joyeux', 'Une fillette est une petite fille.'],
    ['Dans « lavable », que veut dire « -able » ?', 'qui peut être', 'qui ne peut pas être|qui a été|qui sera', 'Lavable : qui peut être lavé.'],
    ['Dans « nageur », que veut dire « -eur » ?', 'celui qui fait l’action', 'l’endroit|l’outil|le moment', 'Le nageur est celui qui nage.'],
    ['Dans « déplier », que veut dire « dé- » ?', 'le contraire', 'de nouveau|avant|très', 'Déplier, c’est le contraire de plier.'],
]);

const PREFIXES_4 = rows(4, 'prefixe', [
    ['Dans « téléphone », que veut dire « télé- » ?', 'loin', 'près|son|lumière', 'Le téléphone permet de parler de loin.'],
    ['Dans « géographie », que veut dire « géo- » ?', 'la Terre', 'l’eau|la vie|le temps', 'La géographie étudie la Terre et ses paysages.'],
    ['Dans « biologie », que veut dire « bio- » ?', 'la vie', 'la Terre|l’eau|le feu', 'La biologie étudie les êtres vivants.'],
    ['Dans « hydravion », que veut dire « hydr- » ?', 'l’eau', 'l’air|le feu|la terre', 'L’hydravion peut se poser sur l’eau.'],
    ['Dans « microbe », que veut dire « micro- » ?', 'très petit', 'très grand|très vieux|très rapide', 'Un microbe est un être vivant minuscule.'],
    ['Dans « autoportrait », que veut dire « auto- » ?', 'soi-même', 'voiture|les autres|plusieurs', 'Un autoportrait est un portrait de soi-même.'],
    ['Dans « uniforme », que veut dire « uni- » ?', 'un seul', 'deux|aucun|plusieurs', 'Uniforme : qui a une seule forme, pareil pour tous.'],
    ['Dans « chronomètre », que veut dire « chrono- » ?', 'le temps', 'la distance|la chaleur|le poids', 'Le chronomètre mesure le temps.'],
]);

const FAMILIER = rows(3, 'registre', [
    ['Quel mot est familier ?', 'bagnole', 'voiture|automobile|véhicule', '« Bagnole » est un mot familier pour « voiture ».'],
    ['Que veut dire le mot familier « bouquin » ?', 'livre', 'bouquet|bonbon|cahier', '« Bouquin » est un mot familier pour « livre ».'],
    ['Que veut dire le mot familier « boulot » ?', 'travail', 'boulangerie|ballon|repos', '« Boulot » est un mot familier pour « travail ».'],
    ['Que veut dire le mot familier « frangin » ?', 'frère', 'voisin|cousin|ami', '« Frangin » est un mot familier pour « frère ».'],
    ['Que veut dire le mot familier « fringues » ?', 'vêtements', 'fruits|jouets|meubles', '« Fringues » est un mot familier pour « vêtements ».'],
    ['Que veut dire le mot familier « piger » ?', 'comprendre', 'piquer|manger|courir', '« Piger » est un mot familier pour « comprendre ».'],
    ['Que veut dire le mot familier « se marrer » ?', 'rire', 'se marier|pleurer|se cacher', '« Se marrer » est un mot familier pour « rire ».'],
    ['Que veut dire le mot familier « godasses » ?', 'chaussures', 'chaussettes|gants|chapeaux', '« Godasses » est un mot familier pour « chaussures ».'],
    ['Quel mot est soutenu ?', 'demeure', 'maison|baraque|piaule', '« Demeure » est un mot soutenu pour « maison ».'],
    ['Quel mot est soutenu ?', 'se restaurer', 'manger|grignoter|goûter', '« Se restaurer » est une façon soutenue de dire « manger ».'],
]);

export const vocabItems = lazy((): Item[] => [
    ...synonyms(1, SYN_1),
    ...synonyms(2, SYN_2),
    ...synonyms(3, SYN_3),
    ...synonyms(4, SYN_4),
    ...antonyms(1, ANT_1),
    ...antonyms(2, ANT_2),
    ...antonyms(3, ANT_3),
    ...antonyms(4, ANT_4),
    ...GENERIC,
    ...GENERIC_2,
    ...SENS,
    ...FAMILLES_2,
    ...FAMILLES_3,
    ...FAMILLES_4,
    ...EXPRESSIONS_3,
    ...EXPRESSIONS_4,
    ...PREFIXES,
    ...PREFIXES_4,
    ...FAMILIER,
]);
