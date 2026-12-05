import { TILES_PER_CHUNK_SIDE } from "../config";
import type { TileChunk } from "../tiles/chunk";
import { GROUND_TILE_COUNT } from "../tiles/palette";

/**
 * Генерация случайных карт.
 *
 * Каждый чанк детерминированно выводится из тройки (сид мира, row, col):
 * координата → производный сид → mulberry32 → последовательность ID тайлов.
 * Это позволяет перегенерировать любой чанк независимо от остальных
 * (порядок обхода сетки не важен).
 *
 * Алгоритм максимально простой: чистый случайный вариант земли (ID 0..12)
 * на каждую позицию. Сглаживание/биомы/вода — бэклог на потом.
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

/** Финальный перемешивающий хеш murmur3 (bijection на int32). */
function fmix32(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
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

/**
 * Случайный чанк 100×100 для данных (сид мира, row, col).
 * Детерминирован: повторный вызов с теми же аргументами даёт тот же чанк.
 */
export function generateChunk(worldSeed: number, row: number, col: number): TileChunk {
  const rng = mulberry32(chunkSeed(worldSeed, row, col));
  const count = TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE;
  const tiles = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    tiles[i] = Math.floor(rng() * GROUND_TILE_COUNT);
  }
  return { width: TILES_PER_CHUNK_SIDE, height: TILES_PER_CHUNK_SIDE, tiles };
}