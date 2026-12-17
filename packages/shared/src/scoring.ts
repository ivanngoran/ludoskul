import { LIVES_PER_LEVEL, MAX_LEVEL, QUESTIONS_PER_LEVEL, timeLimitForLevel } from './constants/timeLimits.js';

/**
 * Formules opposables 07 (§3 score, §5 XP/niveau). Ne jamais arrondir différemment,
 * ne jamais ajouter de multiplicateur caché. Même code front (affichage) et serveur (fait foi).
 */

export interface ArcadeAnswerInput {
    level: number;
    streakBefore: number;
    timeLeftMs: number;
    correct: boolean;
}

export function arcadeQuestionPoints(input: ArcadeAnswerInput): number {
    if (!input.correct) return 0;
    const base = 100;
    const mult = 1 + (input.level - 1) * 0.1;
    const totalMs = timeLimitForLevel(input.level) * 1000;
    const bonusVitesse = Math.round((50 * Math.min(totalMs, Math.max(0, input.timeLeftMs))) / totalMs);
    const bonusSerie = Math.min(input.streakBefore, 5) * 5;
    return Math.round(base * mult + bonusVitesse + bonusSerie);
}

export function arcadeLevelBonus(level: number, livesLeft: number): number {
    return 100 + level * 20 + livesLeft * 50;
}

/** 07-§3 : 1000 si 15/15 réussis avec 100 % de précision (45/45). */
export const ARCADE_PERFECT_BONUS = 1000;
export const ARCADE_TOTAL_QUESTIONS = MAX_LEVEL * QUESTIONS_PER_LEVEL;

export function arcadePerfectBonus(correct: number, total: number): number {
    return total === ARCADE_TOTAL_QUESTIONS && correct === ARCADE_TOTAL_QUESTIONS ? ARCADE_PERFECT_BONUS : 0;
}

export function trainingQuestionPoints(level: number, timeLeftMs: number): number {
    const base = 100;
    const mult = 1 + (level - 1) * 0.1;
    const totalMs = timeLimitForLevel(level) * 1000;
    const bonusVitesse = Math.round((50 * Math.min(totalMs, Math.max(0, timeLeftMs))) / totalMs);
    return Math.round((base * mult + bonusVitesse) / 5);
}

/** Réponse « ⚡ Rapide ! » : correcte en moins de 50 % du temps du niveau (07-§2). */
export function isFastAnswer(level: number, timeMs: number, correct: boolean): boolean {
    return correct && timeMs < (timeLimitForLevel(level) * 1000) / 2;
}

export function xpFromArcadeScore(score: number): number {
    return Math.floor(Math.max(0, score) / 10);
}

/** 07-§5 : plafond XP training par jour UTC et par exercice. */
export const TRAINING_XP_DAILY_CAP = 200;

export function xpFromTrainingScore(score: number): number {
    return Math.min(Math.floor(Math.max(0, score) / 50), TRAINING_XP_DAILY_CAP);
}

/** XP training réellement crédité, en tenant compte de l'XP déjà gagné aujourd'hui sur cet exercice. */
export function trainingXpWithCap(score: number, alreadyTodayXp: number): number {
    return Math.max(0, Math.min(xpFromTrainingScore(score), TRAINING_XP_DAILY_CAP - Math.max(0, alreadyTodayXp)));
}

export function playerLevel(xpTotal: number): number {
    return Math.floor(Math.sqrt(Math.max(0, xpTotal) / 100)) + 1;
}

/** XP total requis pour atteindre le niveau joueur `level` (inverse de playerLevel). */
export function xpForPlayerLevel(level: number): number {
    const l = Math.max(1, Math.floor(level));
    return (l - 1) * (l - 1) * 100;
}

/** Réponse arcade telle que stockée par le serveur (temps effectif retenu, en ms). */
export interface ArcadeAnswerRecord {
    level: number;
    /** Tentative du niveau (0 = première ; +1 après chaque échec, 07-§4 « Réessayer le niveau »). */
    attempt?: number;
    questionIndex: number;
    correct: boolean;
    timeMs: number;
}

export interface ArcadeRunState {
    /** Score de la partie (questions + bonus niveaux + bonus parfait si 45/45). */
    score: number;
    /** Points de chaque réponse, dans l'ordre (niveau, index). */
    points: number[];
    levelBonuses: Array<{ level: number; bonus: number; livesLeft: number }>;
    perfectBonus: number;
    correct: number;
    total: number;
    /** Nombre de niveaux réussis (0-15). */
    levelsCleared: number;
    /** Niveau à jouer (ou dernier niveau joué si la partie est terminée). */
    level: number;
    /** Vies restantes sur le niveau courant. */
    lives: number;
    /** Index (0-2) de la prochaine question du niveau courant. */
    nextIndex: number;
    streak: number;
    maxStreak: number;
    /** Nombre de réponses ⚡ (correctes en moins de 50 % du temps). */
    fast: number;
    /** Tentative en cours sur le niveau courant (0 = première). */
    attempt: number;
    /** La dernière réponse a fait perdre le niveau (0 vie) : on réessaie le même niveau, vies remises à 3. */
    levelFailed: boolean;
    /** Nombre total d'échecs de niveau dans la partie. */
    failures: number;
    /** Tentative ayant permis de réussir chaque niveau (index = niveau - 1), -1 si pas encore réussi. */
    clearedAtAttempt: number[];
    /** 15 niveaux réussis : partie à clôturer par `complete`. */
    finished: boolean;
}

/**
 * Recalcule entièrement une partie arcade depuis ses réponses (09-§4 couche 2 : recalcul serveur).
 * Règles 07 : 3 questions/niveau, 3 vies/niveau (reset à chaque niveau), série transverse aux niveaux,
 * incorrect/timeout = 0 pt + série à 0 + 1 vie en moins, bonus niveau si réussi, bonus parfait si 45/45.
 * Les réponses doivent former une séquence de jeu valide ; sinon une erreur est levée.
 */
export function scoreArcadeRun(answers: readonly ArcadeAnswerRecord[], startLevel = 1): ArcadeRunState {
    const sorted = [...answers].sort((a, b) => a.level - b.level || (a.attempt ?? 0) - (b.attempt ?? 0) || a.questionIndex - b.questionIndex);
    let level = startLevel;
    let attempt = 0;
    let lives = LIVES_PER_LEVEL;
    let nextIndex = 0;
    let levelFailed = false;
    let failures = 0;
    const clearedAtAttempt: number[] = Array.from({ length: MAX_LEVEL }, () => -1);
    let streak = 0;
    let maxStreak = 0;
    let fast = 0;
    let correct = 0;
    let score = 0;
    let levelsCleared = 0;
    let finished = false;
    const points: number[] = [];
    const levelBonuses: ArcadeRunState['levelBonuses'] = [];
    for (const a of sorted) {
        if (finished) throw new Error('Réponse après la fin de partie');
        if (a.level !== level || (a.attempt ?? 0) !== attempt || a.questionIndex !== nextIndex) throw new Error('Réponse hors séquence');
        levelFailed = false;
        const limitMs = timeLimitForLevel(level) * 1000;
        let pts = 0;
        if (a.correct) {
            pts = arcadeQuestionPoints({ level, streakBefore: streak, timeLeftMs: limitMs - a.timeMs, correct: true });
            streak += 1;
            maxStreak = Math.max(maxStreak, streak);
            correct += 1;
            if (isFastAnswer(level, a.timeMs, true)) fast += 1;
        } else {
            streak = 0;
            lives -= 1;
        }
        points.push(pts);
        score += pts;
        nextIndex += 1;
        if (lives <= 0) {
            // 07-§4 : niveau échoué → même niveau, nouvelle tentative (nouveau seed), vies remises, score conservé.
            levelFailed = true;
            failures += 1;
            attempt += 1;
            lives = LIVES_PER_LEVEL;
            nextIndex = 0;
            streak = 0;
            continue;
        }
        if (nextIndex >= QUESTIONS_PER_LEVEL) {
            const bonus = arcadeLevelBonus(level, lives);
            levelBonuses.push({ level, bonus, livesLeft: lives });
            score += bonus;
            levelsCleared += 1;
            clearedAtAttempt[level - 1] = attempt;
            if (level >= MAX_LEVEL) {
                finished = true;
            } else {
                level += 1;
                attempt = 0;
                lives = LIVES_PER_LEVEL;
                nextIndex = 0;
            }
        }
    }
    const total = sorted.length;
    const perfectBonus = finished ? arcadePerfectBonus(correct, total) : 0;
    score += perfectBonus;
    return {
        score,
        points,
        levelBonuses,
        perfectBonus,
        correct,
        total,
        levelsCleared,
        level,
        lives,
        nextIndex,
        streak,
        maxStreak,
        fast,
        attempt,
        levelFailed,
        failures,
        clearedAtAttempt,
        finished,
    };
}

/** Précision en % arrondie au dixième (07-§6). */
export function accuracyPercent(correct: number, total: number): number {
    if (total <= 0) return 0;
    return Math.round((correct / total) * 1000) / 10;
}
