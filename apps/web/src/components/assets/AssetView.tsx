import type { OptionsKind, QuestionAsset } from '@ludoskul/shared/catalog';
import { AngleView, ClockFace, CoinsView, CubesStack, EmojiView, FractionView, GridBoard, NumberLine, PatternRow, RectView, SymmetryView, TriangleView } from './figures.js';
import { Shape2D, Shape3D } from './shapes.js';

/** Rendu SVG de chaque variante de `QuestionAsset` (données structurées, jamais de HTML brut). */
export function AssetView({ asset }: { asset: QuestionAsset }) {
    switch (asset.type) {
        case 'clock':
            return <ClockFace h={asset.h} m={asset.m} />;
        case 'shape2d':
            return <Shape2D id={asset.id} rotation={asset.rotation} maxHeight={190} />;
        case 'shape3d':
            return <Shape3D id={asset.id} maxHeight={190} />;
        case 'fraction':
            return <FractionView parts={asset.parts} filled={asset.filled} style={asset.style} />;
        case 'pattern':
            return <PatternRow items={asset.items} />;
        case 'grid':
            return <GridBoard cols={asset.cols} rows={asset.rows} marks={asset.marks} filled={asset.filled} />;
        case 'rect':
            return <RectView w={asset.w} h={asset.h} unit={asset.unit} />;
        case 'triangle':
            return <TriangleView a={asset.a} b={asset.b} c={asset.c} unit={asset.unit} />;
        case 'cubes':
            return <CubesStack heights={asset.heights} />;
        case 'angle':
            return <AngleView degrees={asset.degrees} />;
        case 'coins':
            return <CoinsView values={asset.values} />;
        case 'symmetry':
            return <SymmetryView figure={asset.figure} showAxis={asset.showAxis} />;
        case 'emoji':
            return <EmojiView value={asset.value} />;
        case 'numberline':
            return <NumberLine min={asset.min} max={asset.max} marks={asset.marks} />;
        default:
            return null;
    }
}

/** Contenu d'une carte réponse selon `optionsKind` (formes, solides, emoji ou texte). */
export function OptionContent({ kind = 'text', value }: { kind?: OptionsKind; value: string }) {
    switch (kind) {
        case 'shape2d':
            return (
                <span className="block w-20 sm:w-24">
                    <Shape2D id={value} decorative maxHeight={96} />
                </span>
            );
        case 'shape3d':
            return (
                <span className="block w-20 sm:w-24">
                    <Shape3D id={value} decorative maxHeight={96} />
                </span>
            );
        case 'emoji':
            return <span className="text-5xl leading-none sm:text-6xl">{value}</span>;
        default: {
            const size = value.length > 22 ? 'text-lg sm:text-xl' : value.length > 12 ? 'text-xl sm:text-2xl' : value.length > 6 ? 'text-2xl sm:text-3xl' : '';
            return <span className={`break-words leading-tight ${size}`}>{value}</span>;
        }
    }
}
