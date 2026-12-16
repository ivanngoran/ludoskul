import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnswerCard, Button, Hearts, ProgressBar, THEMES, TimerRing, contrastRatio, themeCssVars, themes, timerColor } from '../src/index.js';

describe('thèmes', () => {
    it.each(themes)('le thème %s respecte les contrastes WCAG AA', (name) => {
        const t = THEMES[name];
        expect(contrastRatio(t.ink, t.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(t.ink, t.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(t.ink, t.surface2)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(t.inkSoft, t.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(t.inkSoft, t.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(t.primaryInk, t.primary)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(t.accentInk, t.accent)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(t.successInk, t.success)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(t.dangerInk, t.danger)).toBeGreaterThanOrEqual(4.5);
        // Composants d'interface (bordures, anneau de focus) ≥ 3:1.
        expect(contrastRatio(t.border, t.surface)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(t.focus, t.bg)).toBeGreaterThanOrEqual(3);
    });

    it('expose les variables CSS', () => {
        expect(themeCssVars('espace')['--c-bg']).toBe('#0f0a2e');
        expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    });
});

describe('composants', () => {
    it('AnswerCard est hors tabulation et porte un nom accessible', () => {
        const html = renderToStaticMarkup(
            <AnswerCard ariaLabel="Réponse 70" onPress={() => undefined}>
                70
            </AnswerCard>,
        );
        expect(html).toContain('tabindex="-1"');
        expect(html).toContain('aria-label="Réponse 70"');
    });

    it('Button en jeu est hors tabulation', () => {
        expect(renderToStaticMarkup(<Button inGame>Continuer</Button>)).toContain('tabindex="-1"');
        expect(renderToStaticMarkup(<Button>Jouer</Button>)).not.toContain('tabindex');
    });

    it('TimerRing change de couleur en arcade, reste neutre en entraînement', () => {
        expect(timerColor(0.9, 'strict')).toBe('#16a34a');
        expect(timerColor(0.4, 'strict')).toBe('#f59e0b');
        expect(timerColor(0.1, 'strict')).toBe('#dc2626');
        expect(timerColor(0.1, 'indicative')).toBe('#64748b');
        expect(renderToStaticMarkup(<TimerRing progress={0.5} secondsLeft={4.2} />)).toContain('Temps restant : 5 secondes');
    });

    it('Hearts et ProgressBar sont accessibles', () => {
        expect(renderToStaticMarkup(<Hearts lives={2} />)).toContain('2 vies sur 3');
        const bar = renderToStaticMarkup(<ProgressBar value={50} max={100} label="XP" />);
        expect(bar).toContain('role="progressbar"');
        expect(bar).toContain('width:50%');
    });
});
