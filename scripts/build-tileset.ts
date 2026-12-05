/**
 * Сборка атласа тайлов public/tileset.png из сгенерированных текстур.
 *
 * Каждая исходная текстура (512×512) даунскейлится бокс-фильтром до
 * ровно 32×32 и упаковывается в атлас 8 ячеек по горизонтали (256×32):
 * ячейка типа = её ID в палитре; ячейки 5..7 зарезервированы под варианты.
 *
 * Запуск: npm run build-tileset
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { PNG } from "pngjs";

const TILE_SIZE = 32;
const ATLAS_COLS = 8;
const ATLAS_ROWS = 2;

/**
 * Ячейки атласа: строка 0 — базовые текстуры типов (по ID палитры),
 * строка 1 — варианты тех же типов. col = ID типа, cell = row * COLS + col.
 */
const TILE_SOURCES: ReadonlyArray<{ file: string; cell: number }> = [
  { file: "grass.png", cell: 0 },
  { file: "forest.png", cell: 1 },
  { file: "water.png", cell: 2 },
  { file: "sand.png", cell: 3 },
  { file: "rock.png", cell: 4 },
  { file: "grass-b.png", cell: 8 },
  { file: "forest-b.png", cell: 9 },
  { file: "water-b.png", cell: 10 },
  { file: "sand-b.png", cell: 11 },
  { file: "rock-b.png", cell: 12 },
];

const SOURCE_DIR = resolve(process.cwd(), "assets", "tileset");
const OUT_PATH = resolve(process.cwd(), "public", "tileset.png");

/** Бокс-даунскейл: среднее значение каждого блока block×block пикселей. */
function boxDownscale(src: PNG, blockSize: number): Uint8Array {
  const out = new Uint8Array(TILE_SIZE * TILE_SIZE * 4);
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let dy = 0; dy < blockSize; dy++) {
        for (let dx = 0; dx < blockSize; dx++) {
          const sx = x * blockSize + dx;
          const sy = y * blockSize + dy;
          const i = (sy * src.width + sx) * 4;
          r += src.data[i];
          g += src.data[i + 1];
          b += src.data[i + 2];
          a += src.data[i + 3];
        }
      }
      const count = blockSize * blockSize;
      const o = (y * TILE_SIZE + x) * 4;
      out[o] = Math.round(r / count);
      out[o + 1] = Math.round(g / count);
      out[o + 2] = Math.round(b / count);
      out[o + 3] = Math.round(a / count);
    }
  }
  return out;
}

const atlas = new PNG({ width: ATLAS_COLS * TILE_SIZE, height: ATLAS_ROWS * TILE_SIZE });
atlas.data.fill(0);

for (const { file, cell } of TILE_SOURCES) {
  const path = join(SOURCE_DIR, file);
  if (!existsSync(path)) {
    throw new Error(`Нет исходной текстуры: ${path}`);
  }
  const source = PNG.sync.read(readFileSync(path));
  const blockSize = Math.floor(source.width / TILE_SIZE);
  if (source.width % TILE_SIZE !== 0 || source.height % TILE_SIZE !== 0) {
    throw new Error(`Размер ${file} (${source.width}×${source.height}) не кратен ${TILE_SIZE}`);
  }
  const tile = boxDownscale(source, blockSize);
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
  console.log(`ячейка ${cell} (${file}): ${source.width}→${TILE_SIZE}px, блок ${blockSize}px`);
}

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, PNG.sync.write(atlas));
console.log(`атлас: ${atlas.width}×${atlas.height} → ${OUT_PATH}`);