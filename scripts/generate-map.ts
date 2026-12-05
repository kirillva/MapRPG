/**
 * Генератор карты: создаёт public/map.db (SQLite).
 *
 * Запуск:
 *   npm run generate                  — сид из MAP_SEED (src/config.ts)
 *   npm run generate -- --seed=42     — свой сид
 *
 * Существующий map.db перезаписывается.
 */
import { existsSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { MAP_SEED } from "../src/config";
import { writeMapDb } from "../src/map/mapDbWrite";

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
const outPath = resolve(process.cwd(), "public", "map.db");

if (existsSync(outPath)) {
  rmSync(outPath);
}

const started = Date.now();
writeMapDb(outPath, seed);
const elapsedMs = Date.now() - started;

console.log(`Сид ${seed}: карта записана в ${outPath} за ${elapsedMs} мс`);