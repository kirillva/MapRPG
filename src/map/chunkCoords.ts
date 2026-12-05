import { CHUNK_COLUMNS, CHUNK_ROWS, CHUNK_SIZE } from "../config";

/** Координаты чанка в сетке мира: col ↔ X, row ↔ Z. */
export interface ChunkCoords {
  readonly col: number;
  readonly row: number;
}

/**
 * Чанк, содержащий мировую точку (x, z).
 * Координаты зажимаются в сетку: точка на границе мира
 * относится к ближайшему существующему чанку.
 */
export function chunkAt(x: number, z: number): ChunkCoords {
  const col = Math.min(Math.max(Math.floor(x / CHUNK_SIZE), 0), CHUNK_COLUMNS - 1);
  const row = Math.min(Math.max(Math.floor(z / CHUNK_SIZE), 0), CHUNK_ROWS - 1);
  return { col, row };
}