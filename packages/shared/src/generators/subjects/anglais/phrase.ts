import { lazy, rows, type Item } from '../bank.js';

/** EN_PHRASE — phrases utiles et grammaire : be, have, présent simple, do/does, questions, passé… */

/** [anglais, français] : phrases du quotidien et de la classe. */
const PHRASES_1: readonly (readonly [string, string])[] = [
    ['What’s your name?', 'Comment t’appelles-tu ?'],
    ['How old are you?', 'Quel âge as-tu ?'],
    ['How are you?', 'Comment vas-tu ?'],
    ['I’m fine, thank you.', 'Je vais bien, merci.'],
    ['My name is Tom.', 'Je m’appelle Tom.'],
    ['I am eight years old.', 'J’ai huit ans.'],
    ['See you tomorrow!', 'À demain !'],
    ['Sit down, please.', 'Assieds-toi, s’il te plaît.'],
    ['Stand up!', 'Lève-toi !'],
    ['Open your book.', 'Ouvre ton livre.'],
    ['Close the door.', 'Ferme la porte.'],
    ['Listen!', 'Écoute !'],
    ['I like apples.', 'J’aime les pommes.'],
    ['I don’t like milk.', 'Je n’aime pas le lait.'],
    ['I have a dog.', 'J’ai un chien.'],
    ['Where is the cat?', 'Où est le chat ?'],
    ['It is raining.', 'Il pleut.'],
    ['It is sunny.', 'Il y a du soleil.'],
    ['Happy birthday!', 'Joyeux anniversaire !'],
    ['Let’s play!', 'Jouons !'],
];

const PHRASES_2: readonly (readonly [string, string])[] = [
    ['I can swim.', 'Je sais nager.'],
    ['Where do you live?', 'Où habites-tu ?'],
    ['I live in Abidjan.', 'J’habite à Abidjan.'],
    ['What time is it?', 'Quelle heure est-il ?'],
    ['I am hungry.', 'J’ai faim.'],
    ['I am thirsty.', 'J’ai soif.'],
    ['Can I go to the toilet, please?', 'Est-ce que je peux aller aux toilettes, s’il vous plaît ?'],
    ['What is your favourite colour?', 'Quelle est ta couleur préférée ?'],
    ['I have got a brother.', 'J’ai un frère.'],
    ['It is cold today.', 'Il fait froid aujourd’hui.'],
    ['Do you like football?', 'Aimes-tu le football ?'],
    ['I don’t understand.', 'Je ne comprends pas.'],
    ['Can you repeat that, please?', 'Peux-tu répéter, s’il te plaît ?'],
    ['How do you spell it?', 'Comment ça s’écrit ?'],
];

function phraseItems(): Item[] {
    const out: Item[] = [];
    const sets = [
        [PHRASES_1, 1],
        [PHRASES_2, 2],
    ] as const;
    for (const [list, band] of sets) {
        list.forEach(([en, fr], i) => {
            const n = list.length;
            const at = (k: number): readonly [string, string] => list[(i + k) % n] ?? [en, fr];
            out.push({
                band,
                family: 'traduction',
                prompt: `Que veut dire « ${en} » ?`,
                answer: fr,
                distractors: [at(1)[1], at(3)[1], at(7)[1]],
                explanation: `« ${en} » se traduit par « ${fr} ».`,
            });
            out.push({
                band,
                family: 'traduction',
                prompt: `Comment dit-on « ${fr} » en anglais ?`,
                answer: en,
                distractors: [at(2)[0], at(5)[0], at(9)[0]],
                explanation: `« ${fr} » se dit « ${en} ».`,
            });
        });
    }
    return out;
}

const BE_HAVE = rows(2, 'be-have', [
    ['Complète : I ___ a pupil.', 'am', 'is|are|be', 'I am, you are, he/she/it is, we/they are.'],
    ['Complète : She ___ my sister.', 'is', 'am|are|be', 'Avec he, she ou it : is.'],
    ['Complète : They ___ happy.', 'are', 'is|am|be', 'Avec we, you, they : are.'],
    ['Complète : We ___ friends.', 'are', 'is|am|be', 'Avec we, you, they : are.'],
    ['Complète : He ___ ten years old.', 'is', 'am|are|has', 'En anglais, on « est » son âge : he is ten.'],
    ['Complète : It ___ a big cat.', 'is', 'am|are|be', 'Avec it : is.'],
    ['Complète : You ___ very kind.', 'are', 'is|am|be', 'Avec you : are.'],
    ['Complète : I ___ a dog.', 'have', 'has|is|am', 'I have, you have, he/she has.'],
    ['Complète : She ___ two cats.', 'has', 'have|is|are', 'Avec he, she, it : has.'],
    ['Complète : We ___ a new car.', 'have', 'has|is|are', 'Avec we, you, they : have.'],
    ['Complète : He ___ a red bike.', 'has', 'have|is|are', 'Avec he, she, it : has.'],
    ['Complète : My grandparents ___ a big garden.', 'have', 'has|is|am', 'My grandparents = they : have.'],
    ['Complète : The cat is ___ the table. (sous)', 'under', 'on|in|behind', 'Under = sous, on = sur, in = dans.', '🐈'],
    ['Complète : The book is ___ the bag. (dans)', 'in', 'on|under|behind', 'In = dans, on = sur, under = sous.', '📖'],
    ['Complète : The ball is ___ the bed. (sur)', 'on', 'in|under|behind', 'On = sur, in = dans, under = sous.', '⚽'],
    ['Complète : The dog is ___ the door. (derrière)', 'behind', 'in|on|under', 'Behind = derrière, in front of = devant.', '🐕'],
]);

const PRESENT = rows(3, 'present', [
    ['Complète : She ___ football. (jouer)', 'plays', 'play|playing|plaies', 'Au présent simple, on ajoute -s avec he, she, it.'],
    ['Complète : I ___ football every day. (jouer)', 'play', 'plays|playing|played', 'Avec I, pas de -s au présent simple.'],
    ['Complète : He ___ TV after school. (regarder)', 'watches', 'watch|watchs|watching', 'Après ch, sh, s, x, o : on ajoute -es.'],
    ['Complète : My brother ___ to school by bus. (aller)', 'goes', 'go|gos|going', 'Go devient goes avec he, she, it.'],
    ['Complète : Tom ___ pizza. (aimer)', 'likes', 'like|liking|likees', 'Tom = he : likes.'],
    ['Complète : They ___ rice every day. (manger)', 'eat', 'eats|eating|eaten', 'Avec they, pas de -s.'],
    ['Complète : The cat ___ a lot. (dormir)', 'sleeps', 'sleep|sleeping|slept', 'The cat = it : sleeps.'],
    ['Complète : ___ you like milk?', 'Do', 'Does|Is|Are', 'Do you… ? Does he/she… ?'],
    ['Complète : ___ she speak English?', 'Does', 'Do|Is|Are', 'Avec he, she, it : does.'],
    ['Complète : ___ they live here?', 'Do', 'Does|Is|Has', 'Avec they : do.'],
    ['Complète : He ___ like spiders.', 'doesn’t', 'don’t|isn’t|aren’t', 'Avec he, she, it : doesn’t + verbe sans -s.'],
    ['Complète : I ___ like rain.', 'don’t', 'doesn’t|isn’t|aren’t', 'Avec I, you, we, they : don’t.'],
    ['Complète : ___ is your name?', 'What', 'Where|When|Who', 'What = quoi, quel.'],
    ['Complète : ___ old are you?', 'How', 'What|Where|Who', 'How old… ? = quel âge… ?'],
    ['Complète : ___ is that man? — He is my uncle.', 'Who', 'Where|When|How', 'Who = qui.'],
    ['Complète : ___ is the cat? — It’s under the table.', 'Where', 'Who|When|Why', 'Where = où.'],
    ['Complète : ___ is your birthday? — It’s in May.', 'When', 'Who|Where|Why', 'When = quand.'],
    ['Complète : ___ are you crying? — Because I’m sad.', 'Why', 'Who|What|When', 'Why = pourquoi ; on répond avec because.'],
    ['Complète : ___ much is it? — Two pounds.', 'How', 'What|Who|Where', 'How much… ? = combien… ?'],
    ['Complète : ___ colour is your bag? — It’s blue.', 'What', 'Who|Where|How', 'What colour… ? = de quelle couleur… ?'],
    ['Quel est le pluriel de « child » ?', 'children', 'childs|childrens|childes', 'Child, children : un pluriel irrégulier.'],
    ['Quel est le pluriel de « man » ?', 'men', 'mans|mens|manes', 'Man, men ; woman, women.'],
    ['Quel est le pluriel de « woman » ?', 'women', 'womans|womens|womanes', 'Woman, women ; man, men.'],
    ['Quel est le pluriel de « mouse » ?', 'mice', 'mouses|mices|mouse', 'Mouse, mice : une souris, des souris.'],
    ['Quel est le pluriel de « foot » ?', 'feet', 'foots|feets|footes', 'Foot, feet ; tooth, teeth.'],
    ['Quel est le pluriel de « tooth » ?', 'teeth', 'tooths|teeths|toothes', 'Tooth, teeth ; foot, feet.'],
    ['Quel est le pluriel de « box » ?', 'boxes', 'boxs|boxies|boxen', 'Après x, s, ch, sh : -es.'],
    ['Quel est le pluriel de « baby » ?', 'babies', 'babys|babyes|babis', 'Consonne + y : y devient -ies.'],
    ['Quel est le pluriel de « knife » ?', 'knives', 'knifes|knifs|knive', 'Knife, knives ; leaf, leaves.'],
    ['Complète : Look! The baby ___ . (dormir)', 'is sleeping', 'sleeps|is sleep|sleeping', 'Pour une action en cours : be + verbe en -ing.'],
    ['Complète : They ___ in the garden now. (jouer)', 'are playing', 'plays|is playing|playing', 'Now : présent continu, be + -ing.'],
    ['Complète : I ___ a book right now. (lire)', 'am reading', 'reads|is reading|reading', 'I am + verbe en -ing.'],
    ['Complète : The pen is ___ the book and the pencil. (entre)', 'between', 'behind|under|on', 'Between = entre.', '✏️'],
    ['Complète : My shoes are ___ the bed. (sous)', 'under', 'on|in|between', 'Under = sous.', '👟'],
    ['Complète : Fish ___ swim.', 'can', 'can’t|cans|to can', 'Can = savoir, pouvoir. Pas de -s, jamais.'],
    ['Complète : Penguins are birds, but they ___ fly.', 'can’t', 'can|cans|to can', 'Can’t = ne peut pas, ne sait pas.', '🐧'],
    ['Complète : ___ a cat on the bed.', 'There is', 'There are|It are|They is', 'There is + un seul ; there are + plusieurs.'],
    ['Complète : ___ three books on the table.', 'There are', 'There is|It is|They is', 'There are + pluriel.'],
    ['Complète : This is Tom. ___ bike is red.', 'His', 'Her|Its|Their', 'His pour un garçon, her pour une fille.'],
    ['Complète : This is Anna. ___ bag is blue.', 'Her', 'His|Its|Their', 'Her pour une fille, his pour un garçon.'],
    ['Complète : I have a new bike. ___ colour is red.', 'Its', 'His|Her|Their', 'Pour une chose ou un animal : its.', '🚲'],
]);

const PAST_COMPARE = rows(4, 'passe', [
    ['Complète : Yesterday, I ___ to the zoo. (aller)', 'went', 'goed|go|goes', 'Go est irrégulier : go, went, gone.'],
    ['Complète : Last week, she ___ a lion. (voir)', 'saw', 'seed|see|sees', 'See est irrégulier : see, saw, seen.'],
    ['Complète : We ___ pizza yesterday. (manger)', 'ate', 'eated|eat|eats', 'Eat est irrégulier : eat, ate, eaten.'],
    ['Complète : He ___ football yesterday. (jouer)', 'played', 'plaid|plays|playing', 'Verbe régulier : on ajoute -ed.'],
    ['Complète : They ___ London last year. (visiter)', 'visited', 'visit|visits|visitted', 'Verbe régulier : visit, visited.'],
    ['Complète : I ___ a cat when I was little. (avoir)', 'had', 'haved|have|has', 'Have est irrégulier : have, had, had.'],
    ['Complète : She ___ a dress yesterday. (acheter)', 'bought', 'buyed|buys|buy', 'Buy est irrégulier : buy, bought, bought.'],
    ['Complète : Yesterday it ___ cold. (être)', 'was', 'were|is|be', 'Au passé : I/he/she/it was ; we/you/they were.'],
    ['Complète : We ___ at school yesterday. (être)', 'were', 'was|are|be', 'Au passé : we/you/they were.'],
    ['Complète : I ___ my homework last night. (faire)', 'did', 'doed|do|does', 'Do est irrégulier : do, did, done.'],
    ['Complète : She ___ a letter to her friend. (write, passé)', 'wrote', 'writed|writes|write', 'Write est irrégulier : write, wrote, written.'],
    ['Complète : ___ you watch TV yesterday?', 'Did', 'Do|Does|Were', 'Au passé, la question se fait avec did.'],
    ['Complète : I ___ go to school last Sunday.', 'didn’t', 'don’t|doesn’t|wasn’t', 'Au passé, la négation se fait avec didn’t + verbe.'],
    ['Complète : An elephant is ___ than a mouse. (gros)', 'bigger', 'more big|biggest|big', 'Adjectif court : -er + than. On double le g.', '🐘'],
    ['Complète : A cheetah is ___ than a turtle. (rapide)', 'faster', 'more fast|fastest|fast', 'Fast, faster, the fastest.'],
    ['Complète : My sister is ___ than me. (grand)', 'taller', 'more tall|tallest|tall', 'Tall, taller, the tallest.'],
    ['Complète : The blue whale is the ___ animal in the world. (gros)', 'biggest', 'bigger|most big|big', 'Le superlatif : the + -est.', '🐳'],
    ['Complète : This film is ___ than the book. (bon)', 'better', 'gooder|best|more good', 'Good, better, the best : irrégulier.'],
    ['Complète : This is the ___ day of my life! (bon)', 'best', 'better|goodest|most good', 'Good, better, the best.'],
    ['Complète : The weather is ___ today than yesterday. (mauvais)', 'worse', 'badder|worst|more bad', 'Bad, worse, the worst : irrégulier.'],
    ['Complète : This book is ___ than that one. (intéressant)', 'more interesting', 'interestinger|most interesting|interesting', 'Adjectif long : more + adjectif + than.'],
    ['Complète : I will ___ my grandmother tomorrow. (rendre visite à)', 'visit', 'visits|visited|visiting', 'Will + verbe sans -s ni -ed.'],
    ['Complète : Tomorrow it ___ rain.', 'will', 'did|was|does', 'Will exprime le futur.'],
    ['Complète : You ___ wear a helmet on a bike. It’s important!', 'must', 'mustn’t|did|was', 'Must = il faut, devoir.', '🚲'],
    ['Complète : You ___ run in the corridor. It’s dangerous!', 'mustn’t', 'must|can|will', 'Mustn’t = il ne faut pas, interdit.'],
    ['Que veut dire « I would like a glass of water » ?', 'Je voudrais un verre d’eau.', 'J’ai bu un verre d’eau.|Je n’aime pas l’eau.|Je vends des verres.', 'I would like = je voudrais, poli.', '💧'],
    ['Que veut dire « Could you help me, please? » ?', 'Pourrais-tu m’aider, s’il te plaît ?', 'Tu m’as aidé hier.|Je ne veux pas d’aide.|Aide-moi tout de suite !', 'Could you… ? est une demande polie.'],
    ['Complète : If it rains, I ___ stay at home.', 'will', 'did|was|am', 'If + présent, will + verbe.'],
    ['Que veut dire « I have never been to London » ?', 'Je ne suis jamais allé à Londres.', 'Je vais souvent à Londres.|J’habite à Londres.|Je n’aime pas Londres.', 'Never = jamais.'],
    ['Complète : She has ___ finished her homework.', 'already', 'yet|ago|since', 'Already = déjà.'],
    ['Complète : I haven’t finished my homework ___ .', 'yet', 'already|ago|since', 'Not… yet = pas encore.'],
    ['Complète : This cake ___ made by my mum yesterday.', 'was', 'were|did|has', 'Le passif au passé : was + participe passé.', '🍰'],
    ['Que veut dire « What’s the weather like? » ?', 'Quel temps fait-il ?', 'Quelle heure est-il ?|Quel jour sommes-nous ?|Qu’aimes-tu faire ?', 'On répond par exemple : It’s sunny.'],
    ['Que veut dire « I’m good at maths » ?', 'Je suis bon en maths.', 'Je déteste les maths.|Je fais mes devoirs de maths.|J’ai oublié mon cahier de maths.', 'Be good at = être bon en.'],
    ['Complète : She is interested ___ music.', 'in', 'on|at|of', 'Be interested in = s’intéresser à.'],
    ['Complète : I’m afraid ___ spiders.', 'of', 'in|on|at', 'Be afraid of = avoir peur de.', '🕷️'],
    ['Complète : He ___ playing tennis when it started to rain.', 'was', 'were|is|did', 'Le prétérit en be + -ing : une action en cours dans le passé.'],
    ['Complète : While they ___ dinner, the phone rang.', 'were having', 'was having|have|had having', 'They were + verbe en -ing.'],
    ['Complète : There isn’t ___ milk in the fridge.', 'any', 'some|a|many', 'Dans une phrase négative : any.', '🥛'],
    ['Complète : How ___ apples do you want?', 'many', 'much|any|lot', 'How many + nom que l’on compte.', '🍎'],
    ['Complète : How ___ water do you drink?', 'much', 'many|few|lot', 'How much + nom que l’on ne compte pas.', '💧'],
    ['Complète : I have lived here ___ 2020.', 'since', 'for|during|ago', 'Since + point de départ ; for + durée.'],
    ['Complète : I have lived here ___ three years.', 'for', 'since|ago|at', 'For + durée ; since + point de départ.'],
    ['Complète : I saw him two days ___ .', 'ago', 'since|for|before of', 'Ago = il y a : two days ago.'],
]);

export const enPhraseItems = lazy((): Item[] => [...phraseItems(), ...BE_HAVE, ...PRESENT, ...PAST_COMPARE]);
