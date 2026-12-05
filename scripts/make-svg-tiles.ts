/**
 * Генератор SVG-тайлов поверхности земли (правило проекта: графика через SVG).
 *
 * Тайл = viewBox 32×32: плоский цвет-основа + детерминированные крапинки/
 * кустики (mulberry32 по сиду варианта) в светлых/тёмных тонах той же гаммы.
 * Варианты = параметры (оттенок основы, паттерн, сид).
 *
 * Запуск: npx tsx scripts/make-svg-tiles.ts
 * Исходники: assets/tiles/ (SVG — единственный формат).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { GROUND_VARIANTS } from "../src/tiles/palette";

const OUT_SRC = resolve(process.cwd(), "assets", "tiles");
/** Размер отрисовки SVG в браузере (viewBox 32×32). */
const DISPLAY_SIZE = 128;
const TILE = 32;

interface TileVariant {
  name: string;
  base: string;
  dark: string;
  light: string;
  seed: number;
  /** количество крапинок; 0 — только кустики */
  speckles: number;
  /** количество кустика-клякс */
  tufts: number;
}

/** Параметры паттерна на вариант (seeds различают рисунки крапинок/кустов). */
const PATTERNS: ReadonlyArray<{ seed: number; speckles: number; tufts: number }> = [
  { seed: 11, speckles: 14, tufts: 3 },
  { seed: 22, speckles: 10, tufts: 5 },
  { seed: 33, speckles: 18, tufts: 2 },
  { seed: 44, speckles: 8, tufts: 6 },
  { seed: 55, speckles: 6, tufts: 4 },
  { seed: 66, speckles: 20, tufts: 1 },
  { seed: 77, speckles: 12, tufts: 5 },
  { seed: 88, speckles: 16, tufts: 3 },
  { seed: 99, speckles: 9, tufts: 6 },
  { seed: 110, speckles: 13, tufts: 4 },
  { seed: 121, speckles: 7, tufts: 6 },
  { seed: 132, speckles: 15, tufts: 2 },
  { seed: 143, speckles: 11, tufts: 5 },
];

/** Оттенки — из палитры (единый источник для палитры, генератора и атласа). */
const GREENS: TileVariant[] = GROUND_VARIANTS.map((shade, index) => ({
  name: `ground-${index}`,
  ...shade,
  ...PATTERNS[index],
}));

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildTileSvg(variant: TileVariant): string {
  const rnd = mulberry32(variant.seed);
  const parts: string[] = [`<rect width="${TILE}" height="${TILE}" fill="${variant.base}"/>`];

  for (let i = 0; i < variant.speckles; i++) {
    const x = Math.floor(rnd() * (TILE - 2));
    const y = Math.floor(rnd() * (TILE - 2));
    const color = rnd() < 0.5 ? variant.dark : variant.light;
    parts.push(`<rect x="${x}" y="${y}" width="2" height="2" fill="${color}"/>`);
  }
  for (let i = 0; i < variant.tufts; i++) {
    const x = 2 + Math.floor(rnd() * (TILE - 8));
    const y = 2 + Math.floor(rnd() * (TILE - 6));
    // кустик: три штриха
    parts.push(
      `<path d="M ${x} ${y + 3} v -3 M ${x + 2} ${y + 3} v -4 M ${x + 4} ${y + 3} v -3" stroke="${variant.dark}" stroke-width="1.5"/>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TILE} ${TILE}" width="${DISPLAY_SIZE}" height="${DISPLAY_SIZE}">
  ${parts.join("\n  ")}
</svg>
`;
}

mkdirSync(OUT_SRC, { recursive: true });

for (const variant of GREENS) {
  const svg = buildTileSvg(variant);
  writeFileSync(resolve(OUT_SRC, `${variant.name}.svg`), svg);
  console.log(`${variant.name}.svg (игровой тайл 32px собирает build-tileset.ts)`);
}