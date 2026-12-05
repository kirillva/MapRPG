import initSqlJs, { type Database, type SqlJsStatic, type Statement } from "sql.js";
import { tileChunkFromTiles } from "../tiles/chunk";
import type { TileChunk } from "../tiles/chunk";

/**
 * Чтение map.db: SQLite скомпилирован в WASM (sql.js),
 * весь файл БД лежит в памяти WASM — запросы синхронные и быстрые.
 *
 * Источник WASM и БД инжектятся опциями: браузер отдаёт url ассетов
 * (см. wasmAsset.ts), тесты и бенчмарк — готовые байты.
 */

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

function loadSqlJs(wasmUrl?: string): Promise<SqlJsStatic> {
  sqlJsPromise ??= initSqlJs({ locateFile: () => wasmUrl ?? "sql-wasm.wasm" });
  return sqlJsPromise;
}

export interface OpenMapDbOptions {
  /** URL файла БД; по умолчанию map.db в корне сайта (public/). */
  url?: string;
  /** Готовые байты БД вместо fetch — для тестов и серверных сценариев. */
  bytes?: Uint8Array;
  /** Байты WASM sql.js — для тестов, где нет locateFile. */
  wasmBinary?: Uint8Array;
  /** URL WASM sql.js — для браузера (Vite-ассет). */
  wasmUrl?: string;
}

export interface MapDb {
  /** Чанк сетки или null, если его нет в БД. */
  getChunk(row: number, col: number): TileChunk | null;
  /** Значение из таблицы meta или null. */
  getMeta(key: string): string | null;
  close(): void;
}

export async function openMapDb(options: OpenMapDbOptions = {}): Promise<MapDb> {
  const SQL = options.wasmBinary
    ? await initSqlJs({ wasmBinary: options.wasmBinary.slice().buffer as ArrayBuffer })
    : await loadSqlJs(options.wasmUrl);

  let bytes: Uint8Array;
  if (options.bytes) {
    bytes = options.bytes;
  } else {
    const url = options.url ?? "map.db";
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} при загрузке ${url}`);
    }
    bytes = new Uint8Array(await response.arrayBuffer());
  }

  const database: Database = new SQL.Database(bytes);
  const chunkStatement: Statement = database.prepare(
    "SELECT tiles FROM chunks WHERE row = ? AND col = ?",
  );
  const metaStatement: Statement = database.prepare("SELECT value FROM meta WHERE key = ?");

  return {
    getChunk(row: number, col: number): TileChunk | null {
      chunkStatement.bind([row, col]);
      const stepped = chunkStatement.step();
      const rowValues = stepped ? chunkStatement.get() : undefined;
      if (!rowValues) {
        return null;
      }
      return tileChunkFromTiles(rowValues[0] as Uint8Array);
    },
    getMeta(key: string): string | null {
      metaStatement.bind([key]);
      const stepped = metaStatement.step();
      const rowValues = stepped ? metaStatement.get() : undefined;
      return rowValues ? String(rowValues[0]) : null;
    },
    close(): void {
      chunkStatement.free();
      metaStatement.free();
      database.close();
    },
  };
}

let sharedDb: Promise<MapDb> | null = null;

/**
 * Инициализирует общий экземпляр БД приложения с опциями запуска.
 * Вызывается один раз из main.ts.
 */
export function initMapDb(options: OpenMapDbOptions): Promise<MapDb> {
  sharedDb ??= openMapDb(options);
  return sharedDb;
}

/** Общий экземпляр БД приложения; бросает ошибку, если initMapDb не вызывался. */
export function getMapDb(): Promise<MapDb> {
  if (!sharedDb) {
    throw new Error("map.db не инициализирована: вызовите initMapDb() при старте");
  }
  return sharedDb;
}