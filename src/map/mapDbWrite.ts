import { DatabaseSync } from "node:sqlite";
import { CHUNK_COLUMNS, CHUNK_ROWS } from "../config";
import { generateChunk } from "./generate";
import { MAP_DB_SCHEMA, MAP_DB_SCHEMA_VERSION } from "./mapSchema";

/**
 * Записывает файл карты map.db (SQLite): схема, метаданные, чанки.
 * Node-сторона переезда: генератор и тесты. Приложение читает БД через sql.js.
 *
 * Файл должен быть новый (существующий удаляет вызывающая сторона).
 */
export function writeMapDb(path: string, seed: number): void {
  const db = new DatabaseSync(path);
  try {
    db.exec(MAP_DB_SCHEMA);

    const insertMeta = db.prepare("INSERT INTO meta (key, value) VALUES (?, ?)");
    insertMeta.run("schema_version", String(MAP_DB_SCHEMA_VERSION));
    insertMeta.run("seed", String(seed));

    const insertChunk = db.prepare("INSERT INTO chunks (row, col, tiles) VALUES (?, ?, ?)");
    // Все вставки одной транзакцией: без неё каждый INSERT = отдельный fsync
    db.exec("BEGIN");
    try {
      for (let row = 0; row < CHUNK_ROWS; row++) {
        for (let col = 0; col < CHUNK_COLUMNS; col++) {
          insertChunk.run(row, col, Buffer.from(generateChunk(seed, row, col).tiles));
        }
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  } finally {
    db.close();
  }
}