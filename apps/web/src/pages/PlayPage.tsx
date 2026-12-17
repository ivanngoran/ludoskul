import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ALL_CODES, hasLocalGenerator, MAX_LEVEL, type ExerciseCode, type SessionMode } from '@ludoskul/shared/catalog';
import { Mascot } from '../components/Mascot.js';
import { LocalBackend, ServerBackend, type GameBackend } from '../game/backend.js';
import { createGameStore } from '../game/gameStore.js';
import { GameView } from '../game/GameView.js';
import { messageFor } from '../lib/errors.js';
import { useAuth } from '../stores/authStore.js';
import { isOnline } from '../stores/netStore.js';
import { useSync } from '../stores/syncStore.js';

function isCode(v: string | undefined): v is ExerciseCode {
    return !!v && (ALL_CODES as readonly string[]).includes(v);
}

function Blocked({ text, code }: { text: string; code?: string }) {
    return (
        <main className="mx-auto flex min-h-[80vh] max-w-lg flex-col items-center justify-center gap-4 p-6 text-center">
            <Mascot mood="think" size={130} />
            <p className="text-2xl font-black">{text}</p>
            <div className="flex flex-wrap justify-center gap-2">
                {code ? (
                    <Link to={`/play/${code}/training`} className="min-h-[56px] rounded-2xl border-2 border-primary bg-primary px-5 py-3 text-lg font-extrabold text-primary-ink">
                        🛠️ Jouer en Entraînement
                    </Link>
                ) : null}
                <Link to="/play" className="min-h-[56px] rounded-2xl border-2 border-border bg-surface px-5 py-3 text-lg font-extrabold">
                    Retour aux jeux
                </Link>
            </div>
        </main>
    );
}

function makeBackend(forceOffline: boolean, local: boolean): GameBackend {
    if (forceOffline || local || !isOnline()) {
        return new LocalBackend((r) =>
            useSync.getState().queueAnswer({ ...r, at: new Date().toISOString() }),
        );
    }
    return new ServerBackend();
}

/** /play/:code/:mode?level=N&goal=N — une partie (nouvelle instance à chaque relance). */
export default function PlayPage() {
    const { code, mode: modeParam } = useParams();
    const [params] = useSearchParams();
    const localGuest = useAuth((s) => Boolean(s.localGuest) && !s.user);
    const [run, setRun] = useState(0);
    const [forceOffline, setForceOffline] = useState(params.get('offline') === '1');

    const mode: SessionMode | null = modeParam === 'arcade' ? 'ARCADE' : modeParam === 'training' ? 'TRAINING' : null;
    const levelRaw = Number(params.get('level') ?? '1');
    const level = Number.isInteger(levelRaw) && levelRaw >= 1 && levelRaw <= MAX_LEVEL ? levelRaw : 1;
    const goal = Number(params.get('goal') ?? '0') || undefined;

    const store = useMemo(() => {
        if (!isCode(code) || !mode) return null;
        const backend = makeBackend(forceOffline, localGuest);
        if (backend.offline && (mode === 'ARCADE' || !hasLocalGenerator(code))) return null;
        return createGameStore({ code, mode, level, backend });
        // `run` force une nouvelle partie (Rejouer / Continuer).
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [code, mode, level, forceOffline, localGuest, run]);

    if (!isCode(code) || !mode) return <Blocked text="Ce jeu n’existe pas (encore) !" />;
    if (!store) {
        const offlineArcade = mode === 'ARCADE';
        return <Blocked text={offlineArcade ? messageFor('OFFLINE_ARCADE') : messageFor('NOT_PLAYABLE')} code={offlineArcade && hasLocalGenerator(code) ? code : undefined} />;
    }
    return (
        <GameView
            key={`${run}-${forceOffline}`}
            store={store}
            goalLevel={goal}
            onRestart={() => setRun((r) => r + 1)}
            onGoOffline={() => setForceOffline(true)}
        />
    );
}
