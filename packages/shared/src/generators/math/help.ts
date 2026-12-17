import type { ExerciseHelp, MathCode } from '../../types/index.js';

/**
 * Aides hors chrono maths (BE-3.3, 06b-§6) : règle courte, exemples résolus, astuce.
 * Destinées à un enfant de 6-14 ans : phrases simples, vocabulaire de l'école.
 */
export const MATH_HELP: Record<MathCode, ExerciseHelp> = {
    ADD: {
        rule: 'Pour additionner, on ajoute les dizaines entre elles, puis les unités entre elles. Si les unités atteignent ou dépassent 10, on fait une retenue.',
        examples: ['23 + 47 : 20 + 40 = 60, 3 + 7 = 10, donc 70', '12 + 7 : on part de 12 et on avance de 7, donc 19', '486 + 275 = 761 (deux retenues)'],
        tip: 'Commence par le plus grand nombre et avance du plus petit.',
    },
    SUB: {
        rule: 'Pour soustraire, on enlève d’abord les dizaines, puis les unités. On peut vérifier avec une addition : le résultat + le nombre enlevé = le nombre de départ.',
        examples: ['53 − 27 : 53 − 20 = 33, puis 33 − 7 = 26', '15 − 8 = 7 car 7 + 8 = 15', '523 − 278 = 245'],
        tip: 'Vérifie toujours : réponse + nombre enlevé = nombre de départ.',
    },
    MUL: {
        rule: 'Multiplier, c’est additionner plusieurs fois le même nombre. Pour un grand nombre, on le coupe en dizaines et unités.',
        examples: ['4 × 3 = 4 + 4 + 4 = 12', '14 × 6 : 10 × 6 = 60, 4 × 6 = 24, donc 84', '13 × 14 : 13 × 10 = 130, 13 × 4 = 52, donc 182'],
        tip: 'L’ordre ne change rien : 3 × 8 = 8 × 3.',
    },
    DIV: {
        rule: 'Diviser, c’est partager en parts égales. On cherche quel nombre, multiplié par le diviseur, donne le nombre de départ.',
        examples: ['12 ÷ 4 = 3 car 4 × 3 = 12', '56 ÷ 8 = 7 car 8 × 7 = 56', '144 ÷ 12 = 12 car 12 × 12 = 144'],
        tip: 'Pense à la table de multiplication du diviseur.',
    },
    MIX: {
        rule: 'Regarde bien le signe avant de calculer : ➕ addition, ➖ soustraction, ✖️ multiplication, ➗ division.',
        examples: ['➕ 12 + 7 = 19', '➖ 30 − 8 = 22', '➗ 56 ÷ 8 = 7'],
        tip: 'Lis le symbole en premier, puis calcule.',
    },
    TAB: {
        rule: 'Les tables de multiplication se connaissent par cœur. Chaque résultat est la somme du précédent et du nombre de la table.',
        examples: ['Table de 2 : 2, 4, 6, 8, 10, 12, 14, 16, 18, 20', '7 × 8 = 56', '9 × 6 = 54 : 10 × 6 − 6'],
        tip: 'Table de 9 : 10 fois le nombre moins le nombre (9 × 7 = 70 − 7).',
    },
    COMP10: {
        rule: 'Le complément, c’est ce qui manque pour arriver au nombre rond. On compte de l’un à l’autre, ou on fait la soustraction.',
        examples: ['7 + 3 = 10', '45 + ? = 100 : 45 → 50 (5), 50 → 100 (50), donc 55', '0,7 + 0,3 = 1'],
        tip: 'Fais des sauts jusqu’à la dizaine, puis jusqu’au nombre rond.',
    },
    DOUBLE: {
        rule: 'Le double, c’est 2 fois le nombre ; la moitié, c’est le partager en 2. Le triple, 3 fois ; le tiers, partager en 3.',
        examples: ['Double de 14 : 14 + 14 = 28', 'Moitié de 34 : 17 car 17 + 17 = 34', 'Triple de 6 : 6 + 6 + 6 = 18'],
        tip: 'Le quart, c’est la moitié de la moitié.',
    },
    CMP: {
        rule: 'Pour comparer, on regarde d’abord le nombre de chiffres, puis on compare chiffre par chiffre en partant de la gauche. Le signe < s’ouvre vers le plus grand.',
        examples: ['43 > 34 : 4 dizaines, c’est plus que 3 dizaines', '3 420 > 3 402', '2,4 > 2,38 car 2,40 > 2,38'],
        tip: 'Pour les décimaux, ajoute des zéros : 2,4 = 2,40.',
    },
    FRAC: {
        rule: 'Une fraction partage un tout en parts égales. Le nombre du bas dit en combien de parts on coupe, celui du haut combien on en prend.',
        examples: ['3/4 : on coupe en 4 et on prend 3 parts', '1/2 = 2/4 = 4/8', '1/4 de 12 = 12 ÷ 4 = 3'],
        tip: 'Plus on coupe en parts, plus chaque part est petite : 1/2 > 1/4.',
    },
    DECI: {
        rule: 'Après la virgule, le 1er chiffre compte les dixièmes, le 2e les centièmes. On aligne les virgules pour calculer.',
        examples: ['0,5 = 5 dixièmes = la moitié de 1', '1,5 > 1,05', '2,5 + 1,75 = 2,50 + 1,75 = 4,25'],
        tip: '× 10 : la virgule avance d’un rang vers la droite (3,4 × 10 = 34).',
    },
    POURC: {
        rule: 'Un pourcentage, c’est une part sur 100. 50 % = la moitié, 25 % = le quart, 10 % = un dixième.',
        examples: ['50 % de 20 = 10', '25 % de 12 = 12 ÷ 4 = 3', '30 % de 60 : 10 % = 6, donc 30 % = 18'],
        tip: 'Calcule d’abord 10 % (on divise par 10), puis multiplie.',
    },
    TIME: {
        rule: 'La petite aiguille montre les heures, la grande les minutes. 1 heure = 60 minutes, 1 minute = 60 secondes.',
        examples: ['Grande aiguille sur 3 : 15 minutes (et quart)', '10 h 40 + 45 min : 10 h 40 + 20 min = 11 h, + 25 min = 11 h 25', '90 min = 60 min + 30 min = 1 h 30'],
        tip: 'Pour ajouter des minutes, passe d’abord par l’heure pile.',
    },
    MES: {
        rule: 'Pour convertir, retiens : 10 mm = 1 cm, 100 cm = 1 m, 1 000 m = 1 km, 1 000 g = 1 kg, 100 cL = 1 L.',
        examples: ['2 m = 200 cm', '30 mm = 3 cm', '1 L = 4 verres de 25 cL'],
        tip: 'Pour comparer, mets d’abord les deux mesures dans la même unité.',
    },
    MONEY: {
        rule: '1 € = 100 centimes. Pour un total, on additionne les euros puis les centimes. Avec les francs CFA, il n’y a pas de centimes. Pour le rendu, on compte de ce qu’on paie jusqu’à ce qu’on donne.',
        examples: ['2 € + 50 centimes = 2,50 €', 'Rendu sur 1 000 FCFA pour 650 FCFA : 650 → 700 (50) → 1 000 (300), donc 350 FCFA', 'Rendu sur 10 € pour 7,20 € : 7,20 → 8 (80 centimes) → 10 (2 €), donc 2,80 €'],
        tip: 'Pour rendre la monnaie, avance d’abord jusqu’au montant rond (l’euro, la centaine de francs).',
    },
    SHAPE_2D: {
        rule: 'Compte les côtés et regarde les angles : le carré a 4 côtés égaux et 4 angles droits, le losange 4 côtés égaux, le rectangle 4 angles droits. Le parallélogramme a 2 paires de côtés opposés parallèles.',
        examples: ['Triangle : 3 côtés', 'Pentagone : 5 côtés, hexagone : 6, octogone : 8', 'Ellipse : ronde mais allongée'],
        tip: 'Un carré tourné reste un carré : cherche les angles droits.',
    },
    SHAPE_3D: {
        rule: 'Un solide a des faces. Le cube a 6 faces carrées, le pavé 6 faces rectangulaires, le cylindre 2 disques, le cône une pointe.',
        examples: ['Sphère : une boule', 'Pyramide : une base et des triangles qui se rejoignent en haut', 'Prisme : deux bases pareilles reliées par des rectangles'],
        tip: 'Pointe en haut : cône (base ronde) ou pyramide (base à côtés).',
    },
    PROP: {
        rule: 'Côtés et sommets pour les figures planes ; faces, arêtes et sommets pour les solides. Un sommet, c’est un coin. Une face plane est toute plate : la boule n’en a aucune.',
        examples: ['Carré : 4 côtés, 4 sommets, 4 angles droits', 'Cube : 6 faces, 8 sommets, 12 arêtes', 'Cercle : aucun côté'],
        tip: 'Un polygone a autant de côtés que de sommets.',
    },
    SYM: {
        rule: 'Un axe de symétrie est un pli qui coupe la figure en 2 parties qui se superposent exactement.',
        examples: ['Rectangle : 2 axes', 'Carré : 4 axes', 'Cercle : une infinité d’axes (tous ses diamètres)'],
        tip: 'Imagine que tu plies la feuille : les deux moitiés tombent-elles l’une sur l’autre ?',
    },
    PERIM: {
        rule: 'Le périmètre, c’est la longueur du tour de la figure : on additionne tous les côtés.',
        examples: ['Carré de côté 5 cm : 4 × 5 = 20 cm', 'Rectangle 7 cm × 4 cm : 2 × (7 + 4) = 22 cm', 'Triangle 3, 4, 5 cm : 12 cm'],
        tip: 'Le périmètre se mesure en cm, l’aire en cm².',
    },
    AREA: {
        rule: 'L’aire, c’est la surface à l’intérieur. Pour un rectangle : longueur × largeur. Pour un triangle rectangle : la moitié du produit des deux côtés de l’angle droit.',
        examples: ['Carré de côté 3 cm : 3 × 3 = 9 cm²', 'Rectangle 6 × 4 : 24 cm²', 'Triangle rectangle 4 et 6 : 4 × 6 ÷ 2 = 12 cm²'],
        tip: 'Compte les carreaux : chaque carreau de 1 cm de côté fait 1 cm².',
    },
    ANGLE: {
        rule: 'Un angle droit mesure 90° (coin d’une feuille). Plus petit : aigu. Plus grand : obtus. Un angle plat mesure 180°.',
        examples: ['45° : aigu', '120° : obtus', 'Dans un triangle, 90° + 60° + 30° = 180°'],
        tip: 'Compare avec le coin d’une feuille pour savoir si c’est un angle droit.',
    },
    VOL: {
        rule: 'Le volume compte les petits cubes. Pour un pavé : longueur × largeur × hauteur. Il se mesure en cm³.',
        examples: ['2 couches de 2 × 2 cubes : 8 cubes', 'Cube d’arête 3 cm : 3 × 3 × 3 = 27 cm³', 'Pavé 4 × 3 × 2 : 24 cm³'],
        tip: 'N’oublie pas les cubes cachés sous les autres !',
    },
    REP: {
        rule: 'Une case se nomme par sa colonne (lettre) puis sa ligne (chiffre). Les lignes se comptent à partir du bas.',
        examples: ['C3 : colonne C, ligne 3', 'De B2, 1 case à droite : C2', 'De B2, 1 case vers le haut : B3'],
        tip: 'D’abord la lettre, ensuite le chiffre, comme aux échecs : la ligne 1 est en bas.',
    },
    SUITE: {
        rule: 'Cherche ce qui change d’un nombre au suivant : on ajoute, on enlève ou on multiplie toujours de la même façon. Pour les motifs, repère le groupe qui se répète.',
        examples: ['2, 4, 6, 8 : +2, donc 10', '2, 4, 8, 16 : × 2, donc 32', '5, 7, 6, 8, 7 : +2 puis −1, donc 9'],
        tip: 'Écris l’écart entre deux nombres voisins.',
    },
    PROB: {
        rule: 'Lis l’énoncé jusqu’au bout, repère la question, puis choisis l’opération : ajouter, enlever, multiplier ou partager.',
        examples: ['3 pommes + 2 pommes = 5 pommes', '12 bonbons pour 3 : 12 ÷ 3 = 4', 'J’ai 20 € et j’achète un objet à 7 € : 20 − 7 = 13 €'],
        tip: 'Certaines données ne servent pas : garde seulement celles utiles.',
    },
};
