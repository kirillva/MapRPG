/**
 * Генератор карт: создаёт 100 файлов чанков в public/chunks/.
 *
 * Запуск:
 *   npm run generate                  — сид из MAP_SEED (src/config.ts)
 *   npm run generate -- --seed=42     — свой сид
 *
 * Файлы chunk_<row>_<col>.json перегенерируются полностью: старые
 * chunk_*.json в выходной папке удаляются.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { CHUNK_COLUMNS, CHUNK_ROWS, MAP_SEED } from "../src/config";
import { generateChunk } from "../src/map/generate";
import { chunkFileName, chunkToJson } from "../src/tiles/chunk";

const CHUNK_FILE_PATTERN = /^chunk_\d+_\d+\.json$/;
const SEED_PREFIX = "--seed=";

function parseSeed(argv: string[]): number {
  const arg = argv.find((a) => a.startsWith(SEED_PREFIX));
  if (arg === undefined) {
    return MAP_SEED;
  }
  const raw = arg.slice(SEED_PREFIX.length);
  const seed = Number(raw);
  if (!Number.isInteger(seed) || seed < 0) {
    console.error(`Некорректный сид: "${raw}" (нужно целое неотрицательное число)`);
    process.exit(1);
  }
  return seed;
}

const seed = parseSeed(process.argv);
const outDir = resolve(process.cwd(), "public", "chunks");

mkdirSync(outDir, { recursive: true });

// Удаляем старые файлы чанков — они принадлежат генератору.
let removed = 0;
for (const file of readdirSync(outDir)) {
  if (CHUNK_FILE_PATTERN.test(file)) {
    rmSync(join(outDir, file));
    removed++;
  }
}

const started = Date.now();
let written = 0;
for (let row = 0; row < CHUNK_ROWS; row++) {
  for (let col = 0; col < CHUNK_COLUMNS; col++) {
    const chunk = generateChunk(seed, row, col);
    writeFileSync(join(outDir, chunkFileName(row, col)), JSON.stringify(chunkToJson(chunk)));
    written++;
  }
}
const elapsedMs = Date.now() - started;

console.log(
  `Сид ${seed}: сгенерировано ${written} чанков (удалено старых: ${removed}) за ${elapsedMs} мс → ${outDir}`,
);