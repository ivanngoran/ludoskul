import { lazy, rows, type Band, type Item } from '../bank.js';

/** MATTER — états de l’eau, matériaux, aimants, électricité, énergie, lumière, son, mélanges. */

/** Questions « Lequel de ces… » : chaque bonne réponse contre la liste opposée. */
function pick(
    band: Band,
    family: string,
    prompt: string,
    answers: readonly string[],
    wrong: readonly string[],
    why: (answer: string) => string,
    emoji?: string,
): Item[] {
    return answers.map((answer, i) => {
        const item: Item = {
            band,
            family,
            prompt,
            answer,
            distractors: wrong.map((_, j) => wrong[(i + j) % wrong.length] ?? '').filter(Boolean),
            explanation: why(answer),
        };
        if (emoji) item.emoji = emoji;
        return item;
    });
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const FLOAT = ['un bouchon en liège', 'une balle de ping-pong', 'un ballon gonflé', 'une feuille d’arbre'];
const SINK = ['une pierre', 'une clé en métal', 'une bille en verre', 'une pièce de monnaie'];
const MAGNETIC = ['un clou en fer', 'un trombone en acier', 'une vis en fer'];
const NOT_MAGNETIC = ['une gomme', 'un crayon en bois', 'une feuille de papier', 'un verre', 'une cuillère en plastique'];
const ELECTRIC = ['une lampe', 'un réfrigérateur', 'une télévision'];
const NOT_ELECTRIC = ['un livre', 'une cuillère', 'un ballon', 'une chaise'];
const CONDUCTORS = ['le cuivre', 'le fer', 'l’aluminium'];
const INSULATORS = ['le plastique', 'le caoutchouc', 'le verre', 'le bois sec'];
const RENEWABLE = ['le Soleil', 'le vent', 'l’eau des rivières'];
const FOSSIL = ['le pétrole', 'le charbon', 'le gaz naturel'];
const CHEMICAL = ['le bois qui brûle', 'le fer qui rouille', 'le vinaigre qui mousse sur du bicarbonate'];
const PHYSICAL = ['la glace qui fond', 'l’eau qui bout', 'le sucre qui se dissout', 'le verre qui se brise'];

function generated(): Item[] {
    return [
        ...pick(1, 'flotte', 'Lequel de ces objets flotte sur l’eau ?', FLOAT, SINK, () => 'À volume égal, cet objet est plus léger que l’eau : il flotte.'),
        ...pick(1, 'flotte', 'Lequel de ces objets coule dans l’eau ?', SINK, FLOAT, () => 'À volume égal, cet objet est plus lourd que l’eau : il coule.'),
        ...pick(1, 'aimant', 'Lequel de ces objets est attiré par un aimant ?', MAGNETIC, NOT_MAGNETIC, (a) => `${cap(a)} contient du fer : l’aimant l’attire.`, '🧲'),
        ...pick(2, 'aimant', 'Lequel de ces objets un aimant n’attire-t-il pas ?', NOT_MAGNETIC, MAGNETIC, () => 'Un aimant attire surtout les objets en fer ou en acier.', '🧲'),
        ...pick(1, 'electricite', 'Lequel de ces objets a besoin d’électricité pour fonctionner ?', ELECTRIC, NOT_ELECTRIC, (a) => `Il faut de l’électricité pour faire fonctionner ${a}.`, '💡'),
        ...pick(2, 'conducteur', 'Lequel de ces matériaux conduit bien l’électricité ?', CONDUCTORS, INSULATORS, () => 'Les métaux sont de bons conducteurs : on en fait les fils électriques.'),
        ...pick(2, 'conducteur', 'Lequel de ces matériaux est un isolant électrique ?', INSULATORS, CONDUCTORS, () => 'Un isolant ne laisse pas passer le courant : il protège des chocs électriques.'),
        ...pick(2, 'energie', 'Laquelle de ces sources d’énergie est renouvelable ?', RENEWABLE, FOSSIL, () => 'Soleil, vent et eau ne s’épuisent pas : ce sont des énergies renouvelables.'),
        ...pick(3, 'energie', 'Laquelle de ces sources d’énergie n’est pas renouvelable ?', FOSSIL, RENEWABLE, () => 'Pétrole, charbon et gaz sont des énergies fossiles : leurs réserves s’épuisent.'),
        ...pick(4, 'transformation', 'Lequel de ces changements est une transformation chimique ?', CHEMICAL, PHYSICAL, () => 'Une transformation chimique crée de nouvelles substances : cendres, rouille…'),
        ...pick(4, 'transformation', 'Lequel de ces changements ne crée pas de nouvelle substance ?', PHYSICAL, CHEMICAL, () => 'Fondre, bouillir, se dissoudre ou se briser : la substance reste la même.'),
    ];
}

const BAND_1 = rows(1, 'matiere', [
    ['L’eau qui gèle devient…', 'de la glace', 'de la vapeur|du sable|du lait', 'En dessous de 0 °C, l’eau devient solide.', '🧊'],
    ['La glace qui fond devient…', 'de l’eau liquide', 'du sable|du bois|du sel', 'Quand il fait plus chaud, la glace fond.', '🧊'],
    ['Quand l’eau bout, elle se transforme en…', 'vapeur d’eau', 'glace|sel|sable', 'L’eau bout à 100 °C et devient un gaz : la vapeur.'],
    ['Où met-on l’eau pour faire des glaçons ?', 'au congélateur', 'au four|au soleil|dans la baignoire', 'Le congélateur est plus froid que 0 °C.', '🧊'],
    ['Que se passe-t-il quand on laisse un glaçon au soleil ?', 'il fond', 'il grossit|il devient du sable|il gèle encore plus', 'La chaleur fait fondre la glace.', '🧊'],
    ['Dans un glaçon, l’eau est…', 'solide', 'liquide|gazeuse|en poudre', 'La glace est de l’eau à l’état solide.', '🧊'],
    ['Que devient une flaque d’eau au soleil ?', 'elle s’évapore', 'elle gèle|elle devient du sel|elle grandit', 'L’eau se change en vapeur invisible qui part dans l’air.'],
    ['Où le linge mouillé sèche-t-il le plus vite ?', 'au soleil et au vent', 'dans un placard fermé|dans le congélateur|dans un sac', 'La chaleur et le vent font s’évaporer l’eau plus vite.'],
    ['Que devient le sucre mélangé dans de l’eau ?', 'il se dissout', 'il flotte toujours|il devient du sable|il explose', 'Le sucre est toujours là : l’eau devient sucrée.'],
    ['Quel matériau est transparent ?', 'le verre', 'le bois|la brique|le carton', 'On voit à travers une vitre en verre.'],
    ['De quoi une vitre est-elle faite ?', 'de verre', 'de bois|de papier|de tissu', 'Le verre laisse passer la lumière.', '🪟'],
    ['En quoi une casserole est-elle souvent faite ?', 'en métal', 'en papier|en carton|en laine', 'Le métal supporte la chaleur du feu.', '🍳'],
    ['Quel matériau vient des arbres ?', 'le bois', 'le verre|le fer|le plastique', 'On coupe les arbres pour avoir du bois.', '🌳'],
    ['D’où vient la laine ?', 'du mouton', 'du pétrole|des arbres|du sable', 'La laine est le poil du mouton, tondu chaque année.', '🐑'],
    ['Que faut-il pour qu’une lampe de poche s’allume ?', 'une pile', 'de l’eau|du sable|du sel', 'La pile fournit l’électricité.', '🔋'],
    ['Quel instrument fait un son quand on tape dessus ?', 'le tambour', 'la flûte|la trompette|l’harmonica', 'La peau du tambour vibre et fait du son.', '🥁'],
    ['Qu’est-ce qui se forme derrière un objet éclairé ?', 'une ombre', 'un arc-en-ciel|un miroir|un trou', 'L’objet arrête la lumière : derrière, c’est l’ombre.'],
    ['Que voit-on parfois quand le Soleil brille pendant qu’il pleut ?', 'un arc-en-ciel', 'une éclipse|des étoiles|de la neige', 'Les gouttes de pluie séparent la lumière en couleurs.', '🌈'],
    ['Dans quoi peut-on voir son reflet ?', 'un miroir', 'un mur en brique|un tapis|une éponge', 'Le miroir renvoie la lumière.'],
    ['Qu’est-ce qui gonfle un ballon de baudruche ?', 'de l’air', 'de l’eau|du sable|de la lumière', 'L’air prend de la place même si on ne le voit pas.', '🎈'],
    ['Le vent, c’est…', 'de l’air qui bouge', 'de l’eau qui tombe|de la lumière|de la fumée', 'Le vent est de l’air en mouvement.', '💨'],
    ['Que fait-on des déchets pour les transformer en nouveaux objets ?', 'on les recycle', 'on les jette dans la rivière|on les cache|on les laisse dans la rue', 'Le recyclage économise les matières premières.', '♻️'],
    ['Avec quoi mesure-t-on la température ?', 'un thermomètre', 'une règle|une balance|une montre', 'Le thermomètre indique s’il fait chaud ou froid.', '🌡️'],
    ['Avec quoi mesure-t-on la masse d’un objet ?', 'une balance', 'un thermomètre|une règle|une montre', 'La balance indique combien un objet pèse.', '⚖️'],
    ['Avec quoi mesure-t-on une longueur ?', 'une règle', 'une balance|un thermomètre|un chronomètre', 'La règle est graduée en centimètres.', '📏'],
    ['Avec quoi mesure-t-on la durée d’une course ?', 'un chronomètre', 'une règle|une balance|un thermomètre', 'Le chronomètre mesure le temps qui passe.', '⏱️'],
    ['Qu’est-ce qui est dangereux à toucher dans la cuisine ?', 'une plaque de cuisson chaude', 'une cuillère froide|une serviette|une pomme', 'Une plaque peut rester brûlante après la cuisson.'],
    ['Que devient un morceau de chocolat chauffé ?', 'il fond', 'il gèle|il devient du métal|il devient dur comme une pierre', 'La chaleur fait passer le chocolat de solide à liquide.', '🍫'],
]);

const BAND_2 = rows(2, 'etat', [
    ['Quels sont les trois états de l’eau ?', 'solide, liquide, gazeux', 'chaud, froid, tiède|dur, mou, liquide|glace, neige, pluie', 'Glace, eau liquide et vapeur d’eau.'],
    ['La vapeur d’eau est…', 'un gaz', 'un solide|un liquide|un métal', 'La vapeur d’eau est invisible.'],
    ['À quelle température l’eau pure gèle-t-elle ?', '0 °C', '10 °C|100 °C|-50 °C', 'En dessous de 0 °C, l’eau devient de la glace.', '🌡️'],
    ['À quelle température l’eau pure bout-elle, au niveau de la mer ?', '100 °C', '0 °C|50 °C|200 °C', 'À 100 °C, l’eau bout et se transforme en vapeur.', '🌡️'],
    ['Comment appelle-t-on le passage de l’état solide à l’état liquide ?', 'la fusion', 'la solidification|la vaporisation|la condensation', 'Le glaçon qui fond subit une fusion.'],
    ['Comment appelle-t-on le passage de l’état liquide à l’état solide ?', 'la solidification', 'la fusion|la vaporisation|la condensation', 'L’eau qui gèle se solidifie.'],
    ['Comment appelle-t-on le passage de l’état liquide à l’état gazeux ?', 'la vaporisation', 'la fusion|la solidification|la condensation', 'L’ébullition et l’évaporation sont deux sortes de vaporisation.'],
    ['Comment appelle-t-on la formation de gouttes d’eau sur une vitre froide ?', 'la condensation', 'la fusion|la solidification|l’ébullition', 'La vapeur d’eau de l’air redevient liquide au contact du froid.'],
    ['D’où tombe la pluie ?', 'des nuages', 'des étoiles|du Soleil|des montagnes', 'Les gouttes des nuages grossissent puis tombent.', '🌧️'],
    ['De quoi les nuages sont-ils faits ?', 'de minuscules gouttes d’eau ou de glace', 'de fumée|de coton|de poussière seulement', 'Les nuages sont faits d’eau, comme la pluie.', '☁️'],
    ['Que fait le Soleil dans le cycle de l’eau ?', 'il fait évaporer l’eau des mers', 'il fabrique la pluie directement|il gèle les rivières|il salit l’eau', 'Évaporation, nuages, pluie, rivières, mer : c’est le cycle de l’eau.', '☀️'],
    ['Pour qu’une ampoule s’allume, le circuit doit être…', 'fermé', 'ouvert|coupé|vide', 'Le courant ne circule que dans une boucle fermée.', '💡'],
    ['À quoi sert un interrupteur ?', 'à ouvrir ou fermer le circuit', 'à produire de l’électricité|à stocker l’électricité|à chauffer les fils', 'Interrupteur fermé, la lampe s’allume.', '💡'],
    ['Pourquoi les fils électriques sont-ils entourés de plastique ?', 'le plastique est isolant et protège', 'pour la couleur seulement|pour qu’ils chauffent|pour attirer les aimants', 'Le plastique empêche le courant de passer dans nos doigts.'],
    ['Pourquoi ne faut-il pas toucher une prise avec les mains mouillées ?', 'l’eau conduit l’électricité', 'l’eau éteint la prise|l’eau rend la prise froide|l’eau fait briller la prise', 'Électricité et eau ensemble : danger d’électrocution.'],
    ['Lequel de ces liquides ne se mélange pas à l’eau ?', 'l’huile', 'le sirop|le jus de citron|le lait', 'L’huile reste au-dessus de l’eau.'],
    ['Comment séparer du sable et de l’eau ?', 'en filtrant', 'en secouant|en ajoutant du sucre|en soufflant', 'Le filtre retient le sable et laisse passer l’eau.'],
    ['Comment récupérer le sel de l’eau de mer ?', 'en faisant évaporer l’eau', 'en filtrant|en ajoutant du sucre|en secouant', 'C’est ainsi que l’on produit le sel dans les marais salants.'],
    ['Combien de couleurs compte-t-on d’habitude dans l’arc-en-ciel ?', '7', '3|5|12', 'Rouge, orange, jaune, vert, bleu, indigo, violet.', '🌈'],
    ['De quoi le feu a-t-il besoin pour brûler ?', 'd’un combustible, d’air et de chaleur', 'd’eau et de sable|de froid et d’eau|de glace', 'Si l’un des trois manque, le feu s’éteint.', '🔥'],
    ['Comment s’appelle l’énergie qui vient de la lumière du Soleil ?', 'l’énergie solaire', 'l’énergie éolienne|l’énergie hydraulique|l’énergie nucléaire', 'Les panneaux solaires transforment la lumière en électricité.', '☀️'],
    ['Qu’est-ce qui fait tourner une éolienne ?', 'le vent', 'le Soleil|l’eau|le charbon', 'L’éolienne transforme la force du vent en électricité.', '💨'],
    ['Grâce à quoi un barrage produit-il de l’électricité ?', 'à l’eau qui tombe', 'au vent|au Soleil|au charbon', 'L’eau fait tourner des turbines : c’est l’énergie hydraulique.'],
    ['Comment se déplace la lumière ?', 'en ligne droite', 'en zigzag|en rond|en spirale', 'C’est pourquoi on ne voit pas derrière un mur.'],
    ['Un objet opaque…', 'ne laisse pas passer la lumière', 'laisse passer toute la lumière|brille tout seul|est toujours noir', 'Un carton est opaque, une vitre est transparente.'],
    ['Laquelle de ces sources de lumière est naturelle ?', 'le Soleil', 'une lampe de poche|un écran|un phare de voiture', 'Les sources fabriquées par l’homme sont artificielles.', '☀️'],
    ['Comment un son est-il produit ?', 'par une vibration', 'par une lumière|par une odeur|par une couleur', 'Pose la main sur ta gorge en parlant : elle vibre.'],
    ['Avec quoi fabrique-t-on le plastique ?', 'avec du pétrole', 'avec du bois|avec de la laine|avec du coton', 'La plupart des plastiques sont fabriqués à partir du pétrole.'],
    ['Avec quoi fabrique-t-on le verre ?', 'avec du sable chauffé', 'avec du papier|avec du bois|avec de la laine', 'Le sable fond à très haute température pour donner du verre.'],
    ['D’où vient le coton ?', 'd’une plante', 'd’un mouton|du pétrole|d’une roche', 'Le coton est une fibre qui entoure les graines du cotonnier.'],
    ['Pourquoi trie-t-on les déchets ?', 'pour pouvoir les recycler', 'pour qu’ils pèsent moins|pour les cacher|pour les brûler tous', 'Bien triés, papier, verre et métal peuvent être recyclés.', '♻️'],
]);

const BAND_3 = rows(3, 'physique', [
    ['L’air a-t-il une masse ?', 'oui, l’air a une masse', 'non, l’air ne pèse rien|seulement quand il fait chaud|seulement la nuit', 'Un ballon gonflé pèse un peu plus que dégonflé.'],
    ['Pourquoi pose-t-on un couvercle sur une poêle qui prend feu ?', 'pour priver le feu d’air', 'pour garder la chaleur|pour faire de la fumée|pour que le feu grandisse', 'Sans air, le feu s’éteint. Ne jamais y jeter d’eau !'],
    ['Quand on approche un objet d’une lampe, son ombre…', 'grandit', 'rapetisse|disparaît|change de couleur', 'Plus l’objet est près de la lampe, plus il cache de lumière.'],
    ['Dans quoi le son ne peut-il pas se propager ?', 'le vide', 'l’air|l’eau|le bois', 'Dans l’espace, il n’y a pas d’air : aucun son ne passe.'],
    ['Qu’est-ce qui va le plus vite ?', 'la lumière', 'le son|une voiture de course|un avion', 'La lumière va près d’un million de fois plus vite que le son.'],
    ['Pourquoi voit-on l’éclair avant d’entendre le tonnerre ?', 'la lumière va plus vite que le son', 'le son va plus vite que la lumière|l’éclair est plus près|le tonnerre est en retard exprès', 'Le tonnerre et l’éclair naissent en même temps.', '⚡'],
    ['Quand un glaçon fond, sa masse…', 'reste la même', 'augmente|diminue de moitié|devient nulle', 'La matière change d’état mais ne disparaît pas.', '🧊'],
    ['Quand l’eau gèle, son volume…', 'augmente', 'diminue|reste exactement le même|devient nul', 'Une bouteille pleine d’eau peut éclater au congélateur.', '🧊'],
    ['Pourquoi la glace flotte-t-elle sur l’eau ?', 'elle est moins dense que l’eau liquide', 'elle est plus lourde que l’eau|elle contient de l’air chaud|elle est salée', 'Un même volume de glace pèse moins que d’eau liquide.', '🧊'],
    ['Au niveau de la mer, pendant que l’eau pure bout, sa température…', 'reste à 100 °C', 'monte sans arrêt|baisse|monte jusqu’à 200 °C', 'Pendant un changement d’état, la température ne change pas.'],
    ['Pendant que la glace fond, sa température…', 'reste à 0 °C', 'monte vite|descend|reste à 100 °C', 'La chaleur sert à faire fondre la glace.'],
    ['Comment appelle-t-on un mélange où l’on voit les différents constituants ?', 'un mélange hétérogène', 'un mélange homogène|un corps pur|une solution', 'Eau et sable forment un mélange hétérogène.'],
    ['L’eau bien salée, où le sel est dissous, est un mélange…', 'homogène', 'hétérogène|solide|gazeux', 'On ne voit plus le sel : le mélange est homogène.'],
    ['Le sucre qui « disparaît » dans le thé…', 'se dissout', 'disparaît pour toujours|s’évapore|fond comme la glace', 'Le sucre est toujours là : le thé est sucré.'],
    ['Comment appelle-t-on l’eau que l’on peut boire sans danger ?', 'l’eau potable', 'l’eau usée|l’eau de mer|l’eau stagnante', 'L’eau potable est contrôlée et traitée.', '💧'],
    ['Que fait une station d’épuration ?', 'elle nettoie les eaux usées', 'elle fabrique de l’eau salée|elle produit du pétrole|elle chauffe les rivières', 'L’eau nettoyée peut retourner dans la rivière.'],
    ['Pourquoi l’eau de mer est-elle salée ?', 'elle contient des sels minéraux dissous', 'elle contient du sucre|elle contient du sable seulement|les poissons la salent', 'Les rivières apportent à la mer des sels arrachés aux roches.', '🌊'],
    ['Dans un circuit, la pile joue le rôle…', 'd’un générateur', 'd’un récepteur|d’un interrupteur|d’un isolant', 'Le générateur fournit le courant.', '🔋'],
    ['Dans un circuit, la lampe est…', 'un récepteur', 'un générateur|un interrupteur|un isolant', 'Le récepteur utilise le courant.', '💡'],
    ['Que se passe-t-il si un fil relie directement les deux bornes d’une pile ?', 'un court-circuit', 'la lampe brille plus fort|rien du tout|la pile se recharge', 'Un court-circuit peut faire chauffer les fils : c’est dangereux.'],
    ['Quel danger présente un câble électrique tombé au sol ?', 'l’électrocution', 'la noyade|une piqûre|un rhume', 'On ne s’approche jamais d’un câble tombé et on prévient un adulte.', '⚡'],
    ['Quelle énergie est stockée dans une pile ?', 'de l’énergie chimique', 'de l’énergie solaire|de l’énergie du vent|de l’énergie des marées', 'Des réactions chimiques dans la pile produisent le courant.', '🔋'],
    ['En quoi la dynamo d’un vélo transforme-t-elle le mouvement ?', 'en électricité', 'en eau|en vent|en essence', 'La roue fait tourner la dynamo qui allume la lampe.', '🚲'],
    ['Le charbon, le pétrole et le gaz naturel sont des énergies…', 'fossiles', 'renouvelables|solaires|éoliennes', 'Elles viennent d’êtres vivants enfouis il y a des millions d’années.'],
    ['Quel gaz la combustion du pétrole et du charbon rejette-t-elle ?', 'du dioxyde de carbone', 'du dioxygène pur|de l’hélium|de l’ozone', 'Ce gaz renforce l’effet de serre.'],
    ['Quel gaz contribue le plus au réchauffement climatique causé par l’homme ?', 'le dioxyde de carbone', 'le dioxygène|l’azote|l’hélium', 'On l’appelle aussi CO₂.'],
    ['Quelle couleur obtient-on en réunissant toutes les couleurs de la lumière ?', 'le blanc', 'le noir|le marron|le gris foncé', 'La lumière du Soleil est un mélange de toutes les couleurs.'],
    ['En quoi un prisme décompose-t-il la lumière blanche ?', 'en couleurs de l’arc-en-ciel', 'en chaleur|en son|en électricité', 'Comme les gouttes de pluie dans l’arc-en-ciel.', '🌈'],
    ['Pourquoi voit-on un objet qui ne produit pas de lumière ?', 'il renvoie la lumière vers nos yeux', 'nos yeux envoient de la lumière|il fait du bruit|il est chaud', 'Sans lumière, on ne voit rien, même les yeux grands ouverts.'],
    ['Que fait un miroir avec la lumière ?', 'il la réfléchit', 'il l’absorbe toute|il la fabrique|il la transforme en son', 'Le miroir renvoie la lumière : on voit son reflet.'],
    ['Pourquoi un gros bateau en acier flotte-t-il ?', 'sa coque creuse déplace beaucoup d’eau', 'l’acier est plus léger que l’eau|la mer le porte toujours|il avance vite', 'Une bille d’acier coule, mais une coque creuse flotte.', '🚢'],
    ['Dans quelle eau flotte-t-on le plus facilement ?', 'l’eau très salée', 'l’eau douce|l’eau du robinet|l’eau gazeuse', 'Dans la mer Morte, très salée, on flotte sans effort.'],
    ['Que se passe-t-il quand on approche les pôles nord de deux aimants ?', 'ils se repoussent', 'ils s’attirent|ils fondent|ils s’allument', 'Deux pôles identiques se repoussent.', '🧲'],
    ['Que se passe-t-il quand on approche le pôle nord d’un aimant du pôle sud d’un autre ?', 'ils s’attirent', 'ils se repoussent|ils fondent|ils s’allument', 'Deux pôles différents s’attirent.', '🧲'],
    ['Pourquoi un pull en laine tient-il chaud ?', 'la laine retient la chaleur du corps', 'la laine fabrique de la chaleur|la laine attire le Soleil|la laine est humide', 'Un pull ne produit pas de chaleur : il l’empêche de partir.'],
    ['Quel matériau conduit le mieux la chaleur ?', 'le métal', 'le bois|le plastique|la laine', 'Une cuillère en métal chauffe vite dans une soupe.'],
    ['Pourquoi les poignées de casserole sont-elles souvent en bois ou en plastique ?', 'ces matériaux conduisent mal la chaleur', 'ces matériaux conduisent bien la chaleur|ces matériaux sont plus lourds|ces matériaux attirent les aimants', 'On peut saisir la poignée sans se brûler.'],
    ['Quelle est l’unité de mesure de la masse ?', 'le kilogramme', 'le mètre|le litre|le degré', 'On mesure la masse en grammes et en kilogrammes.', '⚖️'],
    ['Quelle est l’unité de mesure du volume d’un liquide ?', 'le litre', 'le kilogramme|le mètre|la seconde', 'Une bouteille d’eau contient souvent 1,5 litre.'],
    ['Combien pèse environ un litre d’eau ?', '1 kg', '10 kg|100 g|10 g', 'Un litre d’eau a une masse d’environ un kilogramme.', '💧'],
]);

const BAND_4 = rows(4, 'chimie', [
    ['Quel métal est liquide à température ambiante ?', 'le mercure', 'le fer|l’or|le cuivre', 'Le mercure est toxique : on ne l’utilise presque plus dans les thermomètres.'],
    ['Quelle est la formule chimique de l’eau ?', 'H₂O', 'CO₂|O₂|NaCl', 'Une molécule d’eau : deux atomes d’hydrogène et un d’oxygène.', '💧'],
    ['CO₂ est la formule…', 'du dioxyde de carbone', 'du dioxygène|de l’eau|du sel', 'Un atome de carbone et deux atomes d’oxygène.'],
    ['Toute la matière est faite de minuscules particules appelées…', 'des atomes', 'des cellules|des pixels|des microbes', 'Les atomes s’assemblent en molécules.'],
    ['Qui a créé le tableau périodique des éléments, en 1869 ?', 'Dmitri Mendeleïev', 'Antoine Lavoisier|Isaac Newton|Louis Pasteur', 'Il a classé les éléments chimiques selon leurs propriétés.'],
    ['Quel chimiste français est associé à l’idée « rien ne se perd, rien ne se crée, tout se transforme » ?', 'Antoine Lavoisier', 'Louis Pasteur|Isaac Newton|Galilée', 'Lavoisier a montré que la masse se conserve dans une réaction.'],
    ['En haute montagne, l’eau bout à…', 'moins de 100 °C', 'plus de 100 °C|exactement 100 °C|0 °C', 'La pression de l’air est plus faible en altitude.'],
    ['Comment appelle-t-on l’énergie liée au mouvement ?', 'l’énergie cinétique', 'l’énergie thermique|l’énergie lumineuse|l’énergie nucléaire', 'Plus un objet va vite, plus son énergie cinétique est grande.'],
    ['Quelle est l’unité de l’énergie ?', 'le joule', 'le mètre|le litre|le gramme', 'L’unité porte le nom du physicien James Joule.'],
    ['Quelle est l’unité de la puissance électrique ?', 'le watt', 'le volt|le mètre|le litre', 'Une lampe de 10 watts consomme moins qu’une de 60 watts.', '💡'],
    ['Quelle est l’unité de la tension électrique ?', 'le volt', 'le watt|le kilogramme|le degré', 'Une pile ronde classique fournit 1,5 volt.', '🔋'],
    ['Quelle est l’unité de l’intensité du courant électrique ?', 'l’ampère', 'le volt|le watt|le litre', 'L’intensité se mesure avec un ampèremètre.'],
    ['Dans un circuit en série, si une lampe grille…', 'les autres s’éteignent', 'les autres brillent plus|rien ne change|la pile se recharge', 'En série, il n’y a qu’une boucle : le courant est coupé.'],
    ['Dans un circuit en dérivation, si une lampe grille…', 'les autres restent allumées', 'toutes s’éteignent|la pile explose|les fils fondent', 'Chaque lampe a sa propre boucle, comme dans une maison.'],
    ['À partir de quoi une centrale nucléaire produit-elle de l’électricité ?', 'de l’uranium', 'du vent|du Soleil|de l’eau de pluie', 'La fission de l’uranium dégage beaucoup de chaleur.'],
    ['Quel gaz de l’air est nécessaire à la combustion ?', 'le dioxygène', 'l’azote|l’hélium|le dioxyde de carbone', 'Sans dioxygène, rien ne brûle.', '🔥'],
    ['Quel gaz invisible et mortel peut produire un chauffage mal réglé ?', 'le monoxyde de carbone', 'le dioxygène|la vapeur d’eau|l’hélium', 'Il faut aérer et faire vérifier les appareils de chauffage.'],
    ['Qu’est-ce que la rouille ?', 'du fer qui a réagi avec l’eau et l’air', 'de la peinture|de la poussière|du sable mouillé', 'La rouille est une transformation chimique du fer.'],
    ['Le pH d’une solution acide est…', 'inférieur à 7', 'égal à 7|supérieur à 7|toujours égal à 14', 'pH 7 : neutre ; moins de 7 : acide ; plus de 7 : basique.'],
    ['Le jus de citron est une solution…', 'acide', 'basique|neutre|métallique', 'Son pH est d’environ 2.', '🍋'],
    ['Quel est le pH de l’eau pure ?', '7', '0|3|14', 'L’eau pure est neutre.', '💧'],
    ['Quelle est environ la vitesse du son dans l’air ?', '340 mètres par seconde', '3 mètres par seconde|300 000 km par seconde|34 000 km par seconde', 'Le son parcourt environ 1 km en 3 secondes.'],
    ['Si le tonnerre arrive 3 secondes après l’éclair, l’orage est à environ…', '1 km', '100 km|10 m|30 km', 'Le son parcourt environ 1 km en 3 secondes.', '⚡'],
    ['Comment appelle-t-on la séparation d’un mélange par chauffage puis refroidissement des vapeurs ?', 'la distillation', 'la filtration|la décantation|la dissolution', 'La distillation permet d’obtenir de l’eau très pure.'],
    ['Laisser reposer un mélange pour que le solide tombe au fond s’appelle…', 'la décantation', 'la filtration|la distillation|la dissolution', 'Une eau boueuse s’éclaircit en décantant.'],
    ['Quelle énergie renouvelable vient de la chaleur du sous-sol ?', 'la géothermie', 'le charbon|le pétrole|le gaz naturel', 'L’eau chaude du sous-sol peut chauffer des maisons.'],
    ['Quelle énergie utilise la force des marées ?', 'l’énergie marémotrice', 'l’énergie éolienne|l’énergie fossile|la géothermie', 'L’usine de la Rance, en Bretagne, utilise les marées depuis 1966.', '🌊'],
    ['À partir de quoi produit-on du biogaz ?', 'de déchets végétaux et animaux', 'de sable|de métal|de verre', 'Les déchets qui pourrissent sans air dégagent un gaz qui brûle.'],
    ['Lequel de ces déchets est biodégradable ?', 'une épluchure de banane', 'une bouteille en plastique|une canette en aluminium|un sac en plastique', 'Les épluchures se décomposent vite : on peut les composter.'],
    ['Combien de temps environ une bouteille en plastique met-elle à se dégrader dans la nature ?', 'plusieurs centaines d’années', 'quelques jours|quelques semaines|un an', 'D’où l’importance de ne rien jeter dans la nature.'],
    ['Combien de fois peut-on recycler le verre ?', 'presque à l’infini', 'une seule fois|jamais|deux fois au maximum', 'Le verre fondu peut redevenir une bouteille encore et encore.'],
    ['Quelle est la masse de 1 m³ d’eau ?', 'environ 1 tonne', 'environ 1 kg|environ 10 kg|environ 100 tonnes', '1 m³ = 1 000 litres, et un litre d’eau pèse environ 1 kg.'],
    ['Lequel de ces métaux n’est pas attiré par un aimant ?', 'l’aluminium', 'le fer|le nickel|le cobalt', 'C’est pourquoi on trie les canettes en aluminium autrement que l’acier.', '🧲'],
    ['L’air chaud a tendance à…', 'monter', 'descendre|rester au sol|geler', 'C’est l’air chaud qui fait monter une montgolfière.'],
    ['Quel instrument mesure la pression de l’air ?', 'le baromètre', 'le thermomètre|l’anémomètre|le pluviomètre', 'Quand la pression baisse, le mauvais temps arrive souvent.'],
    ['Quel instrument mesure la vitesse du vent ?', 'l’anémomètre', 'le baromètre|le thermomètre|le pluviomètre', 'Ses petites coupelles tournent avec le vent.', '💨'],
    ['Quel instrument mesure la quantité de pluie tombée ?', 'le pluviomètre', 'le baromètre|l’anémomètre|le thermomètre', 'On lit la hauteur d’eau en millimètres.', '🌧️'],
    ['Quel phénomène produit le sel dans les marais salants ?', 'l’évaporation de l’eau de mer', 'la fusion du sel|la filtration du sable|la congélation de l’eau', 'Le Soleil et le vent évaporent l’eau, le sel reste.'],
]);

export const matterItems = lazy((): Item[] => [...generated(), ...BAND_1, ...BAND_2, ...BAND_3, ...BAND_4]);
