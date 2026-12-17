import type { Page, Route } from '@playwright/test';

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

/** Simule l'API (contrats 08/08b) ; renvoie l'état observé pour les assertions. */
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
        if (path === '/api/exercises') return json(route, 200, { exercises: [] });
        if (path.startsWith('/api/exercises/')) return json(route, 200, { code: 'ADD', name: 'Addition', description: '', help: { rule: 'On ajoute les unités puis les dizaines.', examples: ['12 + 5 = 17'], tip: 'Compte sur tes doigts !' } });
        if (path === '/api/daily') return json(route, 200, { date: '2026-12-16', exerciseCode: 'ADD', level: 2, goal: 5, progress: 1, done: false, rewardXp: 20, streakDays: 3 });
        if (path === '/api/stats') return json(route, 200, { totals: { streakDays: 3 } });
        if (path === '/api/badges') return json(route, 200, { badges: [] });
        if (path === '/api/sessions/active') return json(route, 200, { sessions: [] });
        if (path === '/api/sessions' && method === 'POST') {
            const body = req.postDataJSON() as Record<string, unknown>;
            state.sessions.push(body);
            return json(route, 201, { sessionId: 's1', mode: body.mode, level: body.level ?? 1, startLevel: 1, blockIndex: 0 });
        }
        const qm = /^\/api\/sessions\/s1\/questions$/.exec(path);
        if (qm) {
            const level = Number(url.searchParams.get('level') ?? 1);
            return json(route, 200, { mode: 'TRAINING', level, timeLimit: 10, questions: questions(level), lives: 3 });
        }
        if (path === '/api/sessions/s1/answers') {
            const body = req.postDataJSON() as Record<string, unknown>;
            state.answers.push(body);
            const level = Number(body.level);
            const index = Number(body.index);
            const correctAnswer = String(level + index + 2);
            const correct = body.chosen === correctAnswer;
            return json(route, 200, { mode: 'TRAINING', correct, points: correct ? 50 : 0, trainingPoints: correct ? 50 : 0, streak: correct ? 1 : 0, correctAnswer, explanation: `${level + index} + 2 = ${correctAnswer}` });
        }
        if (path === '/api/sessions/s1/stop') return json(route, 200, { mode: 'TRAINING', questions: state.answers.length, accuracy: 100, trainingScore: 150, xpGained: 3, badges: [] });
        if (path === '/api/sessions/s1/abandon') return json(route, 200, { maxLevel: 1, saved: true });
        if (path.startsWith('/api/ranking/')) return json(route, 200, { exerciseCode: 'ADD', entries: [], me: null });
        return json(route, 404, { error: { code: 'NOT_FOUND', message: path } });
    });
    return state;
}
