import { useEffect, useState } from 'react';
import { speak, speechAvailable, stopSpeaking, type SpeechLang } from '../lib/speech.js';
import { useSync } from '../stores/syncStore.js';

export interface ReadAloudProps {
    text: string;
    lang?: SpeechLang;
    /** Nombre de lectures autorisées (arcade : 1 écoute + 1 réécoute ; défaut illimité). */
    maxPlays?: number;
    /** En jeu : pointeur uniquement. */
    inGame?: boolean;
    resetKey?: string | number;
    onPlay?: () => void;
}

/** Bouton 🔊 ≥ 56 px (04) : lecture de l'énoncé, jamais d'autoplay ; le chrono continue en arcade. */
export function ReadAloud({ text, lang = 'fr-FR', maxPlays = Infinity, inGame = false, resetKey, onPlay }: ReadAloudProps) {
    const [plays, setPlays] = useState(0);
    const [speaking, setSpeaking] = useState(false);

    useEffect(() => {
        setPlays(0);
        setSpeaking(false);
        return () => stopSpeaking();
    }, [resetKey]);

    if (!speechAvailable()) return null;
    const exhausted = plays >= maxPlays;
    const label = exhausted ? 'Lecture déjà utilisée' : lang === 'en-US' ? 'Lire l’énoncé (voix anglaise)' : 'Lire l’énoncé';
    return (
        <button
            type="button"
            tabIndex={inGame ? -1 : undefined}
            aria-label={label}
            title={label}
            disabled={exhausted}
            onMouseDown={inGame ? (e) => e.preventDefault() : undefined}
            onClick={(e) => {
                if (inGame && e.detail === 0) return;
                if (exhausted) return;
                setPlays((p) => p + 1);
                setSpeaking(true);
                // Compteur local de lectures (badge LISTENER), envoyé à la synchronisation.
                useSync.getState().countTts();
                onPlay?.();
                speak(text, lang, () => setSpeaking(false));
            }}
            className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-border bg-surface text-2xl shadow-pop touch-manipulation disabled:opacity-40 ${speaking ? 'ring-4 ring-accent' : ''}`}
        >
            <span aria-hidden="true">{speaking ? '🔈' : '🔊'}</span>
        </button>
    );
}
