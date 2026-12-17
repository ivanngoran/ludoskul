import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ExerciseCode } from '@ludoskul/shared/catalog';
import { getAccessToken } from '../lib/api/client.js';
import type { RankingEntry, RankingMe, RankingResponse } from '../lib/api/types.js';
import { wsBase } from '../lib/env.js';
import { toast } from '../stores/toastStore.js';

interface UpdatePayload {
    exerciseCode: string;
    top: RankingEntry[];
    me: RankingMe | null;
    at?: string;
}

/**
 * Classement en direct (08-§6) : namespace `/ranking`, auth {token}, `ranking:subscribe`.
 * socket.io-client est chargé à la demande (hors bundle initial). Renvoie `live` : sinon la page
 * bascule sur le polling 15 s (même rendu).
 */
export function useRankingSocket(code: ExerciseCode, enabled: boolean): { live: boolean } {
    const qc = useQueryClient();
    const [live, setLive] = useState(false);

    useEffect(() => {
        const token = getAccessToken();
        if (!enabled || !token) {
            setLive(false);
            return;
        }
        let cancelled = false;
        let cleanup: (() => void) | undefined;
        import('socket.io-client')
            .then(({ io }) => {
                if (cancelled) return;
                const socket = io(`${wsBase()}/ranking`, {
                    auth: { token },
                    transports: ['websocket'],
                    withCredentials: true,
                    reconnectionAttempts: 5,
                });
                socket.on('connect', () => {
                    setLive(true);
                    socket.emit('ranking:subscribe', { exerciseCode: code });
                });
                socket.on('disconnect', () => setLive(false));
                socket.on('connect_error', () => setLive(false));
                socket.on('ranking:update', (p: UpdatePayload) => {
                    if (p.exerciseCode !== code) return;
                    qc.setQueryData<RankingResponse>(['ranking', code, 'week'], (old) => ({
                        exerciseCode: code,
                        weekStart: old?.weekStart,
                        nextCursor: old?.nextCursor ?? null,
                        entries: p.top,
                        me: p.me,
                    }));
                });
                socket.on('ranking:you-moved', (p: { exerciseCode: string; oldRank: number; newRank: number }) => {
                    if (p.exerciseCode !== code) return;
                    if (p.newRank < p.oldRank) toast(`Bravo ! Tu passes de la ${p.oldRank}e à la ${p.newRank}e place 🚀`, 'success');
                    void qc.invalidateQueries({ queryKey: ['ranking-me', code] });
                });
                socket.on('session:celebrated', (p: { pseudo: string; rank: number }) => {
                    toast(`🎉 ${p.pseudo} entre dans le top 10 (${p.rank}e) !`, 'info');
                });
                cleanup = () => {
                    socket.emit('ranking:unsubscribe', { exerciseCode: code });
                    socket.removeAllListeners();
                    socket.disconnect();
                };
            })
            .catch(() => setLive(false));
        return () => {
            cancelled = true;
            cleanup?.();
            setLive(false);
        };
    }, [code, enabled, qc]);

    return { live };
}
