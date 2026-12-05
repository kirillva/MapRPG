/**
 * Схема файла карты map.db (SQLite).
 *
 * - meta      — метаданные: версия схемы, сид генерации;
 * - chunks    — тайлы чанков: BLOB 10 000 байт (row-major Uint8, col ↔ X, row ↔ Z);
 * - objects   — игровые объекты (пусто на текущем этапе):kind + мировые координаты
 *               + привязка к чанку для пространственных запросов.
 *
 * Схема общая: её создают и генератор (node:sqlite), и приложение читает (sql.js).
 */
export const MAP_DB_SCHEMA_VERSION = 1;

export const MAP_DB_SCHEMA = `
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE chunks (
  row INTEGER NOT NULL,
  col INTEGER NOT NULL,
  tiles BLOB NOT NULL,
  PRIMARY KEY (row, col)
);

CREATE TABLE objects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind INTEGER NOT NULL,
  chunk_row INTEGER NOT NULL,
  chunk_col INTEGER NOT NULL,
  x REAL NOT NULL,
  z REAL NOT NULL
);

CREATE INDEX idx_objects_chunk ON objects (chunk_row, chunk_col);
`;