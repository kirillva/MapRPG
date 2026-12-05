import { TILES_PER_CHUNK_SIDE } from "../config";
import { isTileId } from "./palette";

/**
 * Тайлмап чанка — ядро данных, независимое от хранилища:
 * ID тайлов row-major (tiles[row * width + col]), col ↔ ось мира X, row ↔ ось Z.
 *
 * Хранение — SQLite (public/map.db, таблица chunks, BLOB тайлов);
 * см. src/map/mapSchema.ts.
 */

/** Тайлы чанка 100×100. */
export interface TileChunk {
  readonly width: number;
  readonly height: number;
  /** ID тайлов, row-major: tiles[row * width + col]. */
  readonly tiles: Uint8Array;
}

/**
 * Собирает TileChunk из байтов БД, проверяя размер и допустимость ID.
 * Бросает RangeError при повреждённых данных.
 */
export function tileChunkFromTiles(tiles: Uint8Array): TileChunk {
  const expected = TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE;
  if (tiles.length !== expected) {
    throw new RangeError(`Ожидалось ${expected} тайлов, получено ${tiles.length}`);
  }
  for (let i = 0; i < expected; i++) {
    if (!isTileId(tiles[i])) {
      throw new RangeError(`Недопустимый ID тайла на позиции ${i}: ${tiles[i]}`);
    }
  }
  return { width: TILES_PER_CHUNK_SIDE, height: TILES_PER_CHUNK_SIDE, tiles };
}

/**
 * Тайл в локальных координатах чанка: col ∈ [0, width), row ∈ [0, height).
 * Бросает RangeError при выходе за границы.
 */
export function getTile(chunk: TileChunk, col: number, row: number): number {
  if (
    !Number.isInteger(col) ||
    col < 0 ||
    col >= chunk.width ||
    !Number.isInteger(row) ||
    row < 0 ||
    row >= chunk.height
  ) {
    throw new RangeError(`Координата тайла вне границ чанка: (${col}, ${row})`);
  }
  return chunk.tiles[row * chunk.width + col];
}