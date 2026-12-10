import { TILES_PER_CHUNK_SIDE } from "../config";
import type { TileChunk } from "../tiles/chunk";
import {
  DIRT_TILE_IDS,
  GRASS_FAMILIES,
  GRASS_VARIANTS_PER_FAMILY,
  PATH_TILE_ID,
  grassTileId,
} from "../tiles/palette";
import { fmix32, valueNoise } from "./noise";

/**
 * Генерация карт.
 *
 * Каждый чанк детерминированно выводится из (сид мира, row, col):
 * поле тайлов — pointwise value-noise (src/map/noise.ts), вычисленное в
 * МИРОВЫХ координатах, поэтому чанк независим и пересобираем по координате.
 *
 * Поля:
 * - семья оттенка травы (низкая частота) — пятна луга, не шахматная доска;
 * - вариант текстуры (средняя частота) — сид крапинок внутри семьи;
 * - земля (порог low-mid частоты) — органические коричневые пятна;
 * - тропа (полоса ridged-шума вокруг 0.5) — извилистая вытоптанная лента;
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

/** Масштабы полей (в тайлах): чем больше, тем крупнее пятна. */
const REGION_SCALE = 26; // семьи оттенков травы
const TEX_SCALE = 3; // вариант текстуры
const DIRT_SCALE = 20; // земляные пятна (помельче: своп-регионы не топят луг)
const PATH_SCALE = 44; // тропа
/** Порог земли: value-noise концентрируется вокруг 0.5, порог отсекает пятна. */
const DIRT_THRESHOLD = 0.78;
/** Полуширина полосы тропы вокруг 0.5 ridged-шума: value-noise
 *  концентрируется у центра, поэтому полоса тонкая (~4-6% площади). */
const PATH_BAND = 0.015;

/**
 * Случайный чанк 100×100 (сид мира, row, col): поля value-noise в мировых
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
      const x = baseX + tileCol;
      const z = baseZ + tileRow;

      const region = valueNoise(worldSeed + 11, x / REGION_SCALE, z / REGION_SCALE);
      const family = Math.min(
        GRASS_FAMILIES.length - 1,
        Math.floor(region * GRASS_FAMILIES.length),
      );
      const tex = valueNoise(worldSeed + 23, x / TEX_SCALE, z / TEX_SCALE);
      const variant = Math.min(
        GRASS_VARIANTS_PER_FAMILY - 1,
        Math.floor(tex * GRASS_VARIANTS_PER_FAMILY),
      );

      const pathBand = Math.abs(valueNoise(worldSeed + 37, x / PATH_SCALE, z / PATH_SCALE) - 0.5);
      const dirt = valueNoise(worldSeed + 51, x / DIRT_SCALE, z / DIRT_SCALE);

      let id: number;
      if (pathBand < PATH_BAND) {
        id = PATH_TILE_ID;
      } else if (dirt > DIRT_THRESHOLD) {
        const dirtTex = valueNoise(worldSeed + 67, x / TEX_SCALE, z / TEX_SCALE);
        const dirtVariant = Math.min(
          DIRT_TILE_IDS.length - 1,
          Math.floor(dirtTex * DIRT_TILE_IDS.length),
        );
        id = DIRT_TILE_IDS[dirtVariant];
      } else {
        id = grassTileId(family, variant);
      }
      tiles[i++] = id;
    }
  }
  return { width: TILES_PER_CHUNK_SIDE, height: TILES_PER_CHUNK_SIDE, tiles };
}