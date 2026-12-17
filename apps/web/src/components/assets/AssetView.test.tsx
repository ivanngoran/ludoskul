import { afterEach, describe, expect, it } from 'vitest';
import { ALL_CODES, EXERCISES, generateQuestions, hasGenerator, SHAPE_2D_IDS as SHARED_2D, SHAPE_3D_IDS as SHARED_3D, SYMMETRY_FIGURE_IDS, type QuestionAsset } from '@ludoskul/shared';
import { render } from '../../test/render.js';
import { AssetView, OptionContent } from './AssetView.js';
import { SHAPE_2D_IDS, SHAPE_3D_IDS, clockLabel, coinLabel, frNumber, shape2dLabel, symmetryFigureLabel } from './helpers.js';

const ALL: Array<[QuestionAsset, RegExp]> = [
    [{ type: 'clock', h: 3, m: 15 }, /^Horloge : la petite aiguille est entre le 3 et le 4/],
    [{ type: 'shape2d', id: 'hexagone', rotation: 30 }, /^Forme à 6 côtés$/],
    [{ type: 'shape3d', id: 'cylindre' }, /^Solide en perspective/],
    [{ type: 'fraction', parts: 4, filled: 3, style: 'pie' }, /4 parts égales, 3 coloriées/],
    [{ type: 'fraction', parts: 5, filled: 2, style: 'bar' }, /^Barre.*5 parts égales, 2 coloriées/],
    [{ type: 'pattern', items: ['🔴', '🔵', '🔴', '?'] }, /suite/i],
    [{ type: 'grid', cols: 5, rows: 4, marks: [{ col: 2, row: 3, label: '⭐' }], filled: [{ col: 1, row: 1 }] }, /quadrillage.*⭐ en B3/i],
    [{ type: 'rect', w: 6, h: 4, unit: 'cm' }, /6.*4.*cm/],
    [{ type: 'triangle', a: 3, b: 4, c: 5, unit: 'cm' }, /triangle/i],
    [{ type: 'cubes', heights: [[1, 2], [3, 0]] }, /cube/i],
    [{ type: 'angle', degrees: 90 }, /angle/i],
    [{ type: 'coins', values: [200, 50, 5] }, /pièce|billet/i],
    [{ type: 'symmetry', figure: 'coeur', showAxis: 'vertical' }, /^Figure : un cœur, avec un axe vertical/],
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
    }, 60_000);
    it('ids exportés par @ludoskul/shared : tous dessinés, jamais le repli « ? »', () => {
        expect([...SHAPE_3D_IDS].sort()).toEqual([...SHARED_3D].sort());
        expect([...SHAPE_2D_IDS].sort()).toEqual([...SHARED_2D].sort());
        const check = (asset: QuestionAsset) => {
            const { container, unmount } = render(<AssetView asset={asset} />);
            const svg = container.querySelector('svg');
            expect(svg, JSON.stringify(asset)).not.toBeNull();
            expect(container.querySelector('[data-fallback]'), JSON.stringify(asset)).toBeNull();
            expect(svg?.querySelector('path, polygon, circle, ellipse, rect, text')).not.toBeNull();
            unmount();
        };
        for (const id of SHARED_2D) check({ type: 'shape2d', id });
        for (const id of SHARED_3D) check({ type: 'shape3d', id });
        for (const figure of SYMMETRY_FIGURE_IDS) {
            check({ type: 'symmetry', figure, showAxis: null });
            expect(symmetryFigureLabel(figure)).toMatch(/^Figure : (un|une) /);
        }
        for (const letter of ['A', 'H', 'N', 'S', 'Z']) check({ type: 'symmetry', figure: letter, showAxis: null });
        for (const id of [...SHARED_2D, ...SHARED_3D]) {
            for (const kind of ['shape2d', 'shape3d'] as const) {
                if ((kind === 'shape2d') !== (SHARED_2D as readonly string[]).includes(id)) continue;
                const { container, unmount } = render(<OptionContent kind={kind} value={id} />);
                expect(container.querySelector('[data-fallback]'), id).toBeNull();
                unmount();
            }
        }
    });

    it('figures de symétrie : tracés symétriques par rapport à l’axe vertical, sauf le triangle quelconque', () => {
        const mirrored = (figure: string) => {
            const { container, unmount } = render(<AssetView asset={{ type: 'symmetry', figure, showAxis: null }} />);
            const polygon = container.querySelector('polygon');
            const pts = (polygon?.getAttribute('points') ?? '')
                .trim()
                .split(/\s+/)
                .map((p) => p.split(',').map(Number) as [number, number]);
            unmount();
            expect(pts.length).toBeGreaterThanOrEqual(3);
            return pts.every(([x, y]) => pts.some(([x2, y2]) => Math.abs(x2 - (120 - x)) < 0.3 && Math.abs(y2 - y) < 0.3));
        };
        for (const f of ['triangle_isocele', 'triangle_equilateral', 'fleche', 'maison', 'croix', 'etoile', 'pentagone', 'hexagone', 'octogone', 'decagone', 'losange']) {
            expect(mirrored(f), f).toBe(true);
        }
        expect(mirrored('triangle_quelconque')).toBe(false);
        expect(mirrored('parallelogramme')).toBe(false);
        // Cœur (tracé courbe) : chaque point de contrôle a son symétrique.
        const { container } = render(<AssetView asset={{ type: 'symmetry', figure: 'coeur', showAxis: null }} />);
        const nums = (container.querySelector('path')?.getAttribute('d') ?? '').match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
        const pts: Array<[number, number]> = [];
        for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i] as number, nums[i + 1] as number]);
        expect(pts.every(([x, y]) => pts.some(([x2, y2]) => Math.abs(x2 - (120 - x)) < 0.01 && y2 === y))).toBe(true);
    });

    it('quadrillage : colonne 1 = A à gauche, ligne 1 EN BAS (repère x ; y)', () => {
        const { container } = render(<AssetView asset={{ type: 'grid', cols: 4, rows: 3, marks: [{ col: 1, row: 3, label: '⭐' }], filled: [{ col: 1, row: 1 }] }} />);
        const cells = [...container.querySelectorAll('rect')];
        const green = cells.filter((c) => c.getAttribute('fill') === '#86efac');
        expect(green).toHaveLength(1);
        const minX = Math.min(...cells.map((c) => Number(c.getAttribute('x'))));
        const maxY = Math.max(...cells.map((c) => Number(c.getAttribute('y'))));
        // Case A1 coloriée : colonne la plus à gauche, ligne la plus basse.
        expect(Number(green[0]?.getAttribute('x'))).toBe(minX);
        expect(Number(green[0]?.getAttribute('y'))).toBe(maxY);
        const texts = [...container.querySelectorAll('text')];
        const star = texts.find((t) => t.textContent === '⭐');
        const one = texts.find((t) => t.textContent === '1');
        const three = texts.find((t) => t.textContent === '3');
        const a = texts.find((t) => t.textContent === 'A');
        const d = texts.find((t) => t.textContent === 'D');
        // Étoile en A3 : tout en haut à gauche ; la ligne 3 est au-dessus de la ligne 1 ; A à gauche de D.
        expect(Number(star?.getAttribute('y'))).toBeLessThan(Number(green[0]?.getAttribute('y')));
        expect(Number(three?.getAttribute('y'))).toBeLessThan(Number(one?.getAttribute('y')));
        expect(Number(a?.getAttribute('x'))).toBeLessThan(Number(d?.getAttribute('x')));
        expect(container.querySelector('svg')?.getAttribute('aria-label')).toMatch(/⭐ en A3/);
    });

    it('chaque code de ALL_CODES × niveaux 1, 5, 10, 15 : assets et optionsKind rendus sans erreur ni repli', () => {
        let assets = 0;
        const kinds = new Set<string>();
        for (const code of ALL_CODES) {
            for (const level of [1, 5, 10, 15]) {
                for (const seed of ['a', 'b']) {
                    for (const q of generateQuestions(code, level, `align-${code}-${level}-${seed}`)) {
                        const where = `${code} niv ${level} : ${q.prompt}`;
                        if (q.asset) {
                            const { container, unmount } = render(<AssetView asset={q.asset} />);
                            const svg = container.querySelector('svg');
                            expect(svg, where).not.toBeNull();
                            expect(svg?.getAttribute('aria-label'), where).toBeTruthy();
                            expect(container.querySelector('[data-fallback]'), where).toBeNull();
                            unmount();
                            assets += 1;
                        }
                        kinds.add(q.optionsKind ?? 'text');
                        for (const o of q.options) {
                            const { container, unmount } = render(<OptionContent kind={q.optionsKind} value={o} />);
                            expect(container.querySelector('[data-fallback]'), `${where} / ${o}`).toBeNull();
                            if (q.optionsKind === 'shape2d' || q.optionsKind === 'shape3d') expect(container.querySelector('svg'), where).not.toBeNull();
                            else expect(container.textContent, where).toBe(o);
                            unmount();
                        }
                    }
                }
            }
        }
        expect(assets).toBeGreaterThan(100);
        expect(kinds).toEqual(new Set(['text', 'shape2d', 'shape3d', 'emoji']));
    }, 60_000);
});
