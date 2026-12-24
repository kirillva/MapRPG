import { TILES_PER_CHUNK_SIDE } from "../config";
import type { TileChunk } from "../tiles/chunk";
import { DIRT_TILE_IDS, PATH_TILE_ID, grassTileId } from "../tiles/palette";
import { groundKindAt } from "./groundField";
import { fmix32 } from "./noise";

/**
 * Генерация карт (семантика поверхности).
 *
 * Каждый чанк детерминированно выводится из (сид мира, row, col):
 * тип поверхности считается непрерывным полем в МИРОВЫХ координатах
 * (src/map/groundField.ts), поэтому чанк независим и пересобираем по
 * координате. Визуальный цвет считается тем же полем в chunkMesh —
 * гладкие переходы без «клеточности».
 *
 * ID тайлов — смысл поверхности: трава (0), земля (12), тропа (15);
 * приоритет: тропа → земля → трава.
 *
 * Модуль не зависит от Babylon и от Node — только чистые вычисления.
 */

/**
 * mulberry32 — быстрый seeded PRNG, возвращает числа в [0, 1).
 * Детерминирован: один и тот же сид даёт одну и ту же последовательность.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Производный сид чанка из сида мира и координат.
 * Коллизии практически исключены (fmix32 — биекция, координаты разнесены
 * разными константами), но не гарантированы формально — для генератора
 * карт этого достаточно.
 */
export function chunkSeed(worldSeed: number, row: number, col: number): number {
  let h = fmix32(worldSeed >>> 0);
  h = fmix32(h ^ Math.imul(row, 0x9e3779b9) ^ 0x1b873593);
  h = fmix32(h ^ Math.imul(col, 0x85ebca6b) ^ 0xcc9e2d51);
  return h;
}

/** Семантические ID поверхности: трава/земля/тропа (варианты — позже). */
const GRASS_ID = grassTileId(0, 0);
const DIRT_ID = DIRT_TILE_IDS[0];

/**
 * Случайный чанк 100×100 (сид мира, row, col): поля поверхности в мировых
 * координатах. Детерминирован: повторный вызов с теми же аргументами даёт
 * тот же чанк; чанк независим от соседей.
 */
export function generateChunk(worldSeed: number, row: number, col: number): TileChunk {
  const count = TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE;
  const tiles = new Uint8Array(count);
  const baseX = col * TILES_PER_CHUNK_SIDE;
  const baseZ = row * TILES_PER_CHUNK_SIDE;

  let i = 0;
  for (let tileRow = 0; tileRow < TILES_PER_CHUNK_SIDE; tileRow++) {
    for (let tileCol = 0; tileCol < TILES_PER_CHUNK_SIDE; tileCol++) {
      const kind = groundKindAt(worldSeed, baseX + tileCol, baseZ + tileRow);
      tiles[i++] = kind === "path" ? PATH_TILE_ID : kind === "dirt" ? DIRT_ID : GRASS_ID;
    }
  }
  return { width: TILES_PER_CHUNK_SIDE, height: TILES_PER_CHUNK_SIDE, tiles };
}
