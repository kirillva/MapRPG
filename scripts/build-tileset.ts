/**
 * Сборка атласа тайлов public/tileset.png из SVG-земли (правило проекта:
 * графика через SVG, см. AGENTS.md).
 *
 * Раскладка (8 колонок × 4 строки, cell = row * 8 + col, cell = ID тайла):
 * - cell 0..15  — поверхность земли: трава 0..11, земля 12..14, тропа 15
 *                 (SVG из assets/tiles/, растеризуются resvg в 32×32);
 * - cell 16..18 — зарезервировано под воду/песок/камень (арт вернётся
 *                 со слоями как SVG; ячейки пока пустые);
 * - cell 19..31 — пустые резервы.
 *
 * Запуск: npm run build-tileset
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { PNG } from "pngjs";

const TILE_SIZE = 32;
const ATLAS_COLS = 8;
const ATLAS_ROWS = 4;

const SVG_DIR = resolve(process.cwd(), "assets", "tiles");
const OUT_PATH = resolve(process.cwd(), "public", "tileset.png");

/** Количество ячеек земли = трава 0..11 + земля 12..14 + тропа 15. */
const GROUND_CELLS = 16;

/** Растеризует SVG-тайл земли в чистый RGBA-буфер 32×32. */
function rasterSvgToTile(svgPath: string): Uint8Array {
  const svg = readFileSync(svgPath, "utf8");
  const png = PNG.sync.read(
    new Resvg(svg, { fitTo: { mode: "width", value: TILE_SIZE } }).render().asPng(),
  );
  const tile = new Uint8Array(TILE_SIZE * TILE_SIZE * 4);
  tile.set(png.data.subarray(0, TILE_SIZE * TILE_SIZE * 4));
  return tile;
}

const atlas = new PNG({ width: ATLAS_COLS * TILE_SIZE, height: ATLAS_ROWS * TILE_SIZE });
atlas.data.fill(0);

function paste(tile: Uint8Array, cell: number): void {
  const row = Math.floor(cell / ATLAS_COLS);
  const col = cell % ATLAS_COLS;
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const from = (y * TILE_SIZE + x) * 4;
      const to = ((row * TILE_SIZE + y) * atlas.width + col * TILE_SIZE + x) * 4;
      atlas.data[to] = tile[from];
      atlas.data[to + 1] = tile[from + 1];
      atlas.data[to + 2] = tile[from + 2];
      atlas.data[to + 3] = tile[from + 3];
    }
  }
}

for (let cell = 0; cell < GROUND_CELLS; cell++) {
  const svgPath = join(SVG_DIR, `ground-${cell}.svg`);
  if (!existsSync(svgPath)) {
    throw new Error(`Нет SVG-тайла земли: ${svgPath} (npx tsx scripts/make-svg-tiles.ts)`);
  }
  paste(rasterSvgToTile(svgPath), cell);
  console.log(`ячейка ${cell}: ground-${cell}.svg → ${TILE_SIZE}px`);
}

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, PNG.sync.write(atlas));
console.log(`атлас: ${atlas.width}×${atlas.height} → ${OUT_PATH}`);

// Мировая бесшовная текстура-деталь земли (64×64, NEAREST, repeat).
const DETAIL_SVG = join(SVG_DIR, "ground-detail.svg");
const DETAIL_OUT = resolve(process.cwd(), "public", "ground-detail.png");
if (!existsSync(DETAIL_SVG)) {
  throw new Error(`Нет SVG-текстуры детали: ${DETAIL_SVG} (npx tsx scripts/make-svg-tiles.ts)`);
}
const detailPng = PNG.sync.read(
  new Resvg(readFileSync(DETAIL_SVG, "utf8"), { fitTo: { mode: "width", value: 512 } }).render().asPng(),
);
writeFileSync(DETAIL_OUT, PNG.sync.write(detailPng));
console.log(`деталь земли: ground-detail.svg → ${detailPng.width}×${detailPng.height} → ${DETAIL_OUT}`);
