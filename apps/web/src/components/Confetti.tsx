import { useEffect, useRef } from 'react';
import { motionReduced, usePrefs } from '../stores/prefsStore.js';

const COLORS = ['#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6'];

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vr: number;
    size: number;
    color: string;
    shape: 0 | 1;
}

/**
 * Confettis maison sur <canvas> (aucune bibliothèque). Se déclenchent à chaque changement de `burst`
 * (>0) ; nettoyage automatique ; jamais affichés si les animations sont réduites (04, 10-§1).
 */
export function Confetti({ burst, count = 50 }: { burst: number; count?: number }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const reduced = usePrefs((s) => s.reducedMotion);

    useEffect(() => {
        const canvas = ref.current;
        if (!burst || !canvas || motionReduced(reduced)) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = window.innerWidth;
        const h = window.innerHeight;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        ctx.scale(dpr, dpr);
        const n = Math.min(count, 150);
        const parts: Particle[] = Array.from({ length: n }, (_, i) => ({
            x: w / 2 + (Math.random() - 0.5) * w * 0.3,
            y: h * 0.35,
            vx: (Math.random() - 0.5) * 9,
            vy: -6 - Math.random() * 8,
            rot: Math.random() * Math.PI,
            vr: (Math.random() - 0.5) * 0.3,
            size: 6 + Math.random() * 7,
            color: COLORS[i % COLORS.length] ?? '#f97316',
            shape: i % 3 === 0 ? 1 : 0,
        }));
        const start = performance.now();
        let raf = 0;
        const frame = (t: number) => {
            const elapsed = t - start;
            ctx.clearRect(0, 0, w, h);
            const alpha = Math.max(0, 1 - elapsed / 1800);
            for (const p of parts) {
                p.vy += 0.28;
                p.vx *= 0.99;
                p.x += p.vx;
                p.y += p.vy;
                p.rot += p.vr;
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.color;
                if (p.shape === 1) {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
                }
                ctx.restore();
            }
            if (elapsed < 1800) raf = requestAnimationFrame(frame);
            else ctx.clearRect(0, 0, w, h);
        };
        raf = requestAnimationFrame(frame);
        return () => {
            cancelAnimationFrame(raf);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        };
    }, [burst, count, reduced]);

    return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 h-full w-full" />;
}
