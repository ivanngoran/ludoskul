import type { Page, Route } from '@playwright/test';
import { EXERCISES } from '@ludoskul/shared/catalog';
import type {
    AbandonResponse,
    AnswerTrainingResponse,
    CreateSessionResponse,
    ExerciseDetail,
    ExerciseListItem,
    QuestionsResponse,
    RankingResponse,
    StopResponse,
} from '../src/lib/api/types';

export interface MockState {
    answers: Array<Record<string, unknown>>;
    sessions: Array<Record<string, unknown>>;
    loggedIn: boolean;
}

const USER = { id: 'u-guest', pseudo: 'Hibou1234', guest: true, xp: 0, level: 1, avatarId: 'owl' };

function json(route: Route, status: number, body: unknown) {
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

/** Questions ADD déterministes : la bonne réponse est toujours la première option. */
function questions(level: number) {
    return [0, 1, 2].map((i) => ({
        index: i,
        hash: `hash-${level}-${i}`,
        prompt: `${level + i} + 2 = ?`,
        options: [String(level + i + 2), String(level + i + 3), String(level + i + 1), String(level + i + 4)],
        asset: null,
    }));
}

/** Catalogue serveur : tout est jouable (`available` ET `isActive`), comme l'API réelle avec les 44 générateurs. */
const EXERCISE_LIST: ExerciseListItem[] = EXERCISES.map((e) => ({
    code: e.code,
    name: e.name,
    description: e.description,
    subject: e.subject,
    category: e.category,
    icon: e.icon,
    color: e.color,
    order: e.order,
    isActive: true,
    available: true,
    bestScoreArcade: 0,
    maxLevelArcade: 0,
    trainingQuestions: 0,
}));

const NOW = '2026-12-16T10:00:00.000Z';

/** Simule l'API (contrat réel : schémas zod de `@ludoskul/shared`) ; renvoie l'état observé pour les assertions. */
export async function mockApi(page: Page, opts: { offline?: boolean } = {}): Promise<MockState> {
    const state: MockState = { answers: [], sessions: [], loggedIn: false };
    await page.route('**/health', (r) => (opts.offline ? r.abort('internetdisconnected') : json(r, 200, { ok: true })));
    await page.route('**/socket.io/**', (r) => r.abort());
    await page.route('**/api/**', async (route) => {
        if (opts.offline) return route.abort('internetdisconnected');
        const req = route.request();
        const url = new URL(req.url());
        const path = url.pathname;
        const method = req.method();
        if (req.headers()['x-ludoskul-csrf'] !== '1') return json(route, 403, { error: { code: 'FORBIDDEN', message: 'CSRF' } });

        if (path === '/api/auth/refresh') return state.loggedIn ? json(route, 200, { accessToken: 'tok', refreshExpiresAt: 'x' }) : json(route, 401, { error: { code: 'UNAUTHORIZED' } });
        if (path === '/api/auth/guest') {
            state.loggedIn = true;
            return json(route, 201, { user: USER, accessToken: 'tok', refreshExpiresAt: 'x' });
        }
        if (path === '/api/auth/me') return state.loggedIn ? json(route, 200, USER) : json(route, 401, { error: { code: 'UNAUTHORIZED' } });
        if (path === '/api/config/flags') return json(route, 200, { providers: { google: true, apple: true, email: true, phone: true, guest: true } });
        if (path === '/api/exercises') return json(route, 200, { exercises: EXERCISE_LIST });
        if (path === '/api/exercises/ADD') {
            const detail: ExerciseDetail = {
                code: 'ADD',
                name: 'Addition',
                description: 'Additionner des nombres.',
                subject: 'MATHS',
                category: 'CALCUL',
                icon: '➕',
                color: '#3b82f6',
                available: true,
                levels: 15,
                questionsPerLevel: 3,
                modes: ['TRAINING', 'ARCADE'],
                timeLimits: { '1-3': 10, '4-6': 8, '7-10': 6, '11-15': 5, training: 'indicatif' },
                timeLimitForLevel: 10,
                help: { rule: 'On ajoute les unités puis les dizaines.', examples: ['12 + 5 = 17'], tip: 'Compte sur tes doigts !' },
            };
            return json(route, 200, detail);
        }
        if (path === '/api/daily') return json(route, 200, { date: '2026-12-16', exerciseCode: 'ADD', level: 2, goal: 5, progress: 1, done: false, rewardXp: 20, streakDays: 3 });
        if (path === '/api/stats') return json(route, 200, { totals: { streakDays: 3 } });
        if (path === '/api/badges') return json(route, 200, { badges: [] });
        if (path === '/api/sessions/active') return json(route, 200, { sessions: [] });
        if (path === '/api/sessions' && method === 'POST') {
            const body = req.postDataJSON() as Record<string, unknown>;
            state.sessions.push(body);
            const level = Number(body.level ?? 1);
            const created: CreateSessionResponse = {
                id: 's1',
                sessionId: 's1',
                exerciseCode: 'ADD',
                mode: body.mode === 'ARCADE' ? 'ARCADE' : 'TRAINING',
                level,
                startLevel: level,
                blockIndex: 0,
                nextIndex: 0,
                score: 0,
                trainingScore: 0,
                streak: 0,
                lives: 3,
                correct: 0,
                total: 0,
                levelsCleared: 0,
                awaitingComplete: false,
                createdAt: NOW,
                timeLimit: 10,
                serverTime: NOW,
            };
            return json(route, 201, created);
        }
        const qm = /^\/api\/sessions\/s1\/questions$/.exec(path);
        if (qm) {
            const level = Number(url.searchParams.get('level') ?? 1);
            const batch: QuestionsResponse = {
                mode: 'TRAINING',
                level,
                blockIndex: Number(url.searchParams.get('block') ?? 0),
                timeLimit: 10,
                indicative: true,
                seed: 'e2e',
                lives: 3,
                nextIndex: 0,
                answered: [],
                questions: questions(level),
                serverTime: NOW,
            };
            return json(route, 200, batch);
        }
        if (path === '/api/sessions/s1/answers') {
            const body = req.postDataJSON() as Record<string, unknown>;
            state.answers.push(body);
            const level = Number(body.level);
            const index = Number(body.index);
            const correctAnswer = String(level + index + 2);
            const correct = body.chosen === correctAnswer;
            const good = state.answers.filter((a) => a.chosen === String(Number(a.level) + Number(a.index) + 2)).length;
            const blockIndex = Number(body.blockIndex ?? 0);
            const explanation = `${level + index} + 2 = ${correctAnswer}`;
            const res: AnswerTrainingResponse = {
                mode: 'TRAINING',
                correct,
                trainingPoints: correct ? 50 : 0,
                trainingScore: good * 50,
                streakLocal: correct ? 1 : 0,
                tip: explanation,
                level,
                index,
                correctAnswer,
                explanation,
                fast: false,
                blockIndex,
                blockCompleted: index === 2,
                blockAccuracy: null,
                nextBlockIndex: index === 2 ? blockIndex + 1 : blockIndex,
                badges: [],
            };
            return json(route, 200, res);
        }
        if (path === '/api/sessions/s1/stop') {
            const stop: StopResponse = { mode: 'TRAINING', questions: state.answers.length, correct: state.answers.length, accuracy: 100, trainingScore: 150, xpGained: 3, playerLevel: 1, badges: [] };
            return json(route, 200, stop);
        }
        if (path === '/api/sessions/s1/abandon') {
            const abandon: AbandonResponse = { mode: 'TRAINING', maxLevel: 1, saved: true, xpGained: 0, badges: [] };
            return json(route, 200, abandon);
        }
        if (path.startsWith('/api/ranking/')) {
            const ranking: RankingResponse = { exerciseCode: 'ADD', period: 'week', weekStart: '2026-12-14T00:00:00.000Z', entries: [], nextCursor: null, me: null };
            return json(route, 200, ranking);
        }
        return json(route, 404, { error: { code: 'NOT_FOUND', message: path } });
    });
    return state;
}
