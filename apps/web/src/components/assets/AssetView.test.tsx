import { afterEach, describe, expect, it } from 'vitest';
import { EXERCISES, generateQuestions, hasGenerator, type QuestionAsset } from '@ludoskul/shared';
import { render } from '../../test/render.js';
import { AssetView, OptionContent } from './AssetView.js';
import { SHAPE_2D_IDS, SHAPE_3D_IDS, clockLabel, coinLabel, frNumber, shape2dLabel } from './helpers.js';

const ALL: Array<[QuestionAsset, RegExp]> = [
    [{ type: 'clock', h: 3, m: 15 }, /^Horloge : la petite aiguille est entre le 3 et le 4/],
    [{ type: 'shape2d', id: 'hexagone', rotation: 30 }, /^Forme à 6 côtés$/],
    [{ type: 'shape3d', id: 'cylindre' }, /^Solide en perspective/],
    [{ type: 'fraction', parts: 4, filled: 3, style: 'pie' }, /4 parts égales, 3 coloriées/],
    [{ type: 'fraction', parts: 5, filled: 2, style: 'bar' }, /^Barre.*5 parts égales, 2 coloriées/],
    [{ type: 'pattern', items: ['🔴', '🔵', '🔴', '?'] }, /suite/i],
    [{ type: 'grid', cols: 5, rows: 4, marks: [{ col: 2, row: 3, label: '⭐' }], filled: [{ col: 0, row: 0 }] }, /quadrillage/i],
    [{ type: 'rect', w: 6, h: 4, unit: 'cm' }, /6.*4.*cm/],
    [{ type: 'triangle', a: 3, b: 4, c: 5, unit: 'cm' }, /triangle/i],
    [{ type: 'cubes', heights: [[1, 2], [3, 0]] }, /cube/i],
    [{ type: 'angle', degrees: 90 }, /angle/i],
    [{ type: 'coins', values: [200, 50, 5] }, /pièce|billet/i],
    [{ type: 'symmetry', figure: 'triangle', showAxis: 'vertical' }, /axe vertical/],
    [{ type: 'emoji', value: '🍎🍎🍎' }, /🍎/],
    [{ type: 'numberline', min: 0, max: 20, marks: [5, 12] }, /droite|graduée/i],
];

afterEach(() => {
    document.body.innerHTML = '';
});

describe('rendu SVG des assets', () => {
    it('couvre les 14 types de QuestionAsset', () => {
        expect(new Set(ALL.map(([a]) => a.type)).size).toBe(14);
    });

    it.each(ALL)('%o : SVG accessible (role=img, aria-label FR, <title>)', (asset, label) => {
        const { container } = render(<AssetView asset={asset} />);
        const svg = container.querySelector('svg');
        expect(svg).not.toBeNull();
        expect(svg?.getAttribute('role')).toBe('img');
        const aria = svg?.getAttribute('aria-label') ?? '';
        expect(aria).toMatch(label);
        expect(svg?.querySelector('title')?.textContent).toBe(aria);
        expect(container.innerHTML).not.toMatch(/<script|on\w+=/i);
    });

    it('formes 2D et 3D : toutes les formes connues, repli générique pour un id inconnu', () => {
        for (const id of SHAPE_2D_IDS) {
            const { container } = render(<AssetView asset={{ type: 'shape2d', id }} />);
            expect(container.querySelector('svg path, svg polygon, svg circle, svg ellipse, svg rect')).not.toBeNull();
        }
        for (const id of SHAPE_3D_IDS) {
            const { container } = render(<AssetView asset={{ type: 'shape3d', id }} />);
            expect(container.querySelector('svg')?.getAttribute('aria-label')).toBeTruthy();
        }
        const { container } = render(<AssetView asset={{ type: 'shape2d', id: 'dodecagramme' }} />);
        const svg = container.querySelector('svg');
        expect(svg?.getAttribute('aria-label')).toMatch(/forme/i);
        expect(svg?.textContent).toContain('?');
        // Le libellé ne doit pas souffler la réponse (nom de la forme).
        const hex = render(<AssetView asset={{ type: 'shape2d', id: 'hexagone' }} />);
        expect(hex.container.querySelector('svg')?.getAttribute('aria-label')).not.toMatch(/hexagone/i);
        const r3 = render(<AssetView asset={{ type: 'shape3d', id: 'tore' }} />);
        expect(r3.container.querySelector('svg')?.getAttribute('aria-label')).toMatch(/solide|forme/i);
    });

    it('type inconnu (contrat futur) : aucun plantage', () => {
        const unknown = { type: 'hologram' } as unknown as QuestionAsset;
        const { container } = render(<AssetView asset={unknown} />);
        expect(container.innerHTML).toBe('');
    });

    it('options : shape2d/shape3d décoratives (le libellé est porté par la carte), emoji et texte', () => {
        const a = render(<OptionContent kind="shape2d" value="carre" />);
        expect(a.container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
        const b = render(<OptionContent kind="shape3d" value="cube" />);
        expect(b.container.querySelector('svg')).not.toBeNull();
        const c = render(<OptionContent kind="emoji" value="🐘" />);
        expect(c.container.textContent).toBe('🐘');
        const d = render(<OptionContent value="<b>42</b>" />);
        expect(d.container.querySelector('b')).toBeNull();
        expect(d.container.textContent).toBe('<b>42</b>');
    });

    it('libellés FR : nombres, heures, monnaie, formes', () => {
        expect(frNumber(1234.5)).toMatch(/1\s?234,5/);
        // L'horloge décrit les aiguilles sans donner l'heure (c'est la réponse attendue).
        expect(clockLabel(9, 5)).toMatch(/entre le 9 et le 10.*sur le 1$/);
        expect(clockLabel(9, 5)).not.toMatch(/9 h/);
        expect(coinLabel(250)).toMatch(/2,50/);
        expect(shape2dLabel('parallelogramme')).toBe('Forme à 4 côtés');
        expect(shape2dLabel('cercle')).not.toMatch(/cercle/i);
    });

    it('rend sans erreur les assets de tous les générateurs (niveaux 1, 8, 15)', () => {
        let rendered = 0;
        for (const meta of EXERCISES.filter((e) => hasGenerator(e.code))) {
            for (const level of [1, 8, 15]) {
                for (const q of generateQuestions(meta.code, level, `seed-${meta.code}-${level}`)) {
                    if (q.asset) {
                        const { container, unmount } = render(<AssetView asset={q.asset} />);
                        expect(container.querySelector('svg')?.getAttribute('aria-label')).toBeTruthy();
                        unmount();
                        rendered += 1;
                    }
                    for (const o of q.options) {
                        const { unmount } = render(<OptionContent kind={q.optionsKind} value={o} />);
                        unmount();
                    }
                }
            }
        }
        expect(rendered).toBeGreaterThan(0);
    });
});
