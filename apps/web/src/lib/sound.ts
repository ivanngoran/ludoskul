import { usePrefs } from '../stores/prefsStore.js';

/** Petits sons synthétisés WebAudio (04 « Sonorité »), désactivables, aucun fichier audio. */
type Wave = 'sine' | 'square' | 'triangle';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
    if (!usePrefs.getState().soundOn) return null;
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
        ctx ??= new Ctor();
        if (ctx.state === 'suspended') void ctx.resume();
        return ctx;
    } catch {
        return null;
    }
}

function tone(freq: number, durationMs: number, wave: Wave = 'sine', delayMs = 0, gain = 0.12): void {
    const ac = audio();
    if (!ac) return;
    const t0 = ac.currentTime + delayMs / 1000;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durationMs / 1000);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + durationMs / 1000 + 0.02);
}

export const sounds = {
    /** « pop » doux : 800 Hz, 100 ms, sinus. */
    correct: () => tone(800, 100, 'sine'),
    /** « buzz » grave : 200 Hz, 200 ms, carré (volume bas). */
    wrong: () => {
        tone(200, 200, 'square', 0, 0.05);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(50);
    },
    /** Fanfare courte : 3 notes montantes. */
    levelUp: () => [523, 659, 784].forEach((f, i) => tone(f, 160, 'triangle', i * 150)),
    /** « tada » : 5 notes. */
    tada: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i === 4 ? 400 : 150, 'triangle', i * 140)),
    tap: () => tone(1000, 30, 'sine', 0, 0.05),
};
