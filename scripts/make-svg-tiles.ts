/**
 * Генератор SVG-тайлов поверхности земли (правило проекта: графика через SVG).
 *
 * Тайл = viewBox 32×32: плоский цвет-основа + спокойные детерминированные
 * крапинки в тоне основы (mulberry32 по сиду варианта); у части вариантов
 * травы — редкие цветочки-акценты; у тропы — вытоптанные светлые штрихи.
 * Кустики на поверхности НЕ рисуются: трава-оверхлей — отдельный слой (TODO L1).
 *
 * Варианты: трава 0..11 (4 семьи × 3 текстуры), земля 12..14, тропа 15.
 *
 * Запуск: npx tsx scripts/make-svg-tiles.ts
 * Исходники: assets/tiles/ (SVG — единственный формат).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DIRT_SHADES,
  DIRT_TILE_IDS,
  GRASS_FAMILIES,
  GRASS_VARIANTS_PER_FAMILY,
  PATH_SHADE,
  PATH_TILE_ID,
  type GroundShade,
} from "../src/tiles/palette";

const OUT_SRC = resolve(process.cwd(), "assets", "tiles");
/** Размер отрисовки SVG в браузере (viewBox 32×32). */
const DISPLAY_SIZE = 128;
const TILE = 32;

interface TileVariant {
  name: string;
  shade: GroundShade;
  seed: number;
  /** количество спокойных крапинок */
  speckles: number;
  /** цветочки-акценты (редкие точки); 0 — без цветов */
  flowers: number;
  /** вытоптанные штрихи (тропа) */
  worn: number;
}

/** ID → (оттенок, сид, параметры): трава 0..11, земля 12..14, тропа 15. */
const VARIANTS: TileVariant[] = [
  ...GRASS_FAMILIES.flatMap((shade, family) =>
    Array.from({ length: GRASS_VARIANTS_PER_FAMILY }, (_, variant) => {
      const id = family * GRASS_VARIANTS_PER_FAMILY + variant;
      return {
        name: `ground-${id}`,
        shade,
        seed: 11 + id * 7,
        speckles: 7 + variant * 2,
        // цветы на 2 из 3 текстурных вариантов семьи
        flowers: shade.flower && variant > 0 ? 3 : 0,
        worn: 0,
      };
    }),
  ),
  ...DIRT_SHADES.map((shade, index) => ({
    name: `ground-${DIRT_TILE_IDS[index]}`,
    shade,
    seed: 200 + index * 13,
    speckles: 10,
    flowers: 0,
    worn: 0,
  })),
  {
    name: `ground-${PATH_TILE_ID}`,
    shade: PATH_SHADE,
    seed: 260,
    speckles: 8,
    flowers: 0,
    worn: 5,
  },
];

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
  const { base, dark, light } = variant.shade;
  const parts: string[] = [`<rect width="${TILE}" height="${TILE}" fill="${base}"/>`];

  for (let i = 0; i < variant.speckles; i++) {
    const x = Math.floor(rnd() * (TILE - 2));
    const y = Math.floor(rnd() * (TILE - 2));
    const color = rnd() < 0.5 ? dark : light;
    parts.push(`<rect x="${x}" y="${y}" width="2" height="2" fill="${color}"/>`);
  }
  // цветочки: редкие точки акцентного цвета
  for (let i = 0; i < variant.flowers; i++) {
    const x = 2 + Math.floor(rnd() * (TILE - 4));
    const y = 2 + Math.floor(rnd() * (TILE - 4));
    parts.push(`<rect x="${x}" y="${y}" width="2" height="2" fill="${variant.shade.flower}"/>`);
  }
  // тропа: вытоптанные светлые штрихи
  for (let i = 0; i < variant.worn; i++) {
    const x = 1 + Math.floor(rnd() * (TILE - 6));
    const y = 2 + Math.floor(rnd() * (TILE - 4));
    parts.push(`<rect x="${x}" y="${y}" width="5" height="1" fill="${light}"/>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TILE} ${TILE}" width="${DISPLAY_SIZE}" height="${DISPLAY_SIZE}">
  ${parts.join("\n  ")}
</svg>
`;
}

mkdirSync(OUT_SRC, { recursive: true });

for (const variant of VARIANTS) {
  const svg = buildTileSvg(variant);
  writeFileSync(resolve(OUT_SRC, `${variant.name}.svg`), svg);
  console.log(`${variant.name}.svg (игровой тайл 32px собирает build-tileset.ts)`);
}