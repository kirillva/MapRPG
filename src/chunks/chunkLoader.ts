import { getMapDb, type MapDb } from "../map/mapDb";
import type { TileChunk } from "../tiles/chunk";

/** Асинхронная загрузка чанка по координатам сетки. */
export type ChunkLoader = (row: number, col: number) => Promise<TileChunk>;

/**
 * Загрузчик из SQLite: БД открывается один раз (sql.js WASM),
 * дальше каждый чанк — синхронный SQL-запрос по первичному ключу.
 * `getDb` подставляется в тестах.
 */
export function createDbChunkLoader(getDb: () => Promise<MapDb> = getMapDb): ChunkLoader {
  return async (row: number, col: number): Promise<TileChunk> => {
    const db = await getDb();
    const chunk = db.getChunk(row, col);
    if (!chunk) {
      throw new Error(`Чанк (${row}, ${col}) отсутствует в map.db`);
    }
    return chunk;
  };
}