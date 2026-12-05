import type { TileChunk } from "../tiles/chunk";
import { chunkFileName, parseChunkJson } from "../tiles/chunk";

/** Асинхронная загрузка чанка по координатам сетки. */
export type ChunkLoader = (row: number, col: number) => Promise<TileChunk>;

/**
 * Загрузчик, читающий файлы чанков из public/chunks
 * (Vite раздаёт public/ в корне сайта).
 */
export function createFetchChunkLoader(baseUrl = "chunks"): ChunkLoader {
  return async (row: number, col: number): Promise<TileChunk> => {
    const name = chunkFileName(row, col);
    const response = await fetch(`${baseUrl}/${name}`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} при загрузке ${name}`);
    }
    return parseChunkJson(await response.json(), name);
  };
}