import { TILES_PER_CHUNK_SIDE } from "../config";
import { isTileId } from "./palette";

/**
 * Формат файла чанка `public/chunks/chunk_<row>_<col>.json`:
 *
 * ```json
 * {
 *   "version": 1,
 *   "width": 100,
 *   "height": 100,
 *   "tiles": [0, 3, 1, ...]
 * }
 * ```
 *
 * - `tiles` — плоский массив ID тайлов (см. palette.ts), row-major:
 *   `tiles[row * width + col]`;
 * - координаты внутри чанка: col ↔ ось мира X, row ↔ ось мира Z;
 * - чанк (col, row) сетки занимает X ∈ [col·CHUNK_SIZE, (col+1)·CHUNK_SIZE],
 *   Z ∈ [row·CHUNK_SIZE, (row+1)·CHUNK_SIZE] (см. config.ts).
 *
 * Модуль не зависит от Babylon — используется и приложением, и генератором.
 */

export const CHUNK_DATA_VERSION = 1;

/** Разобранный и проверенный чанк. */
export interface TileChunk {
  readonly width: number;
  readonly height: number;
  /** ID тайлов, row-major: tiles[row * width + col]. */
  readonly tiles: Uint8Array;
}

/** Данные чанка в сериализуемом (JSON) виде. */
export interface ChunkDataJson {
  version: number;
  width: number;
  height: number;
  tiles: number[];
}

/** Ошибка разбора/валидации данных чанка. */
export class ChunkDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChunkDataError";
  }
}

/** Имя файла чанка сетки (row, col). */
export function chunkFileName(row: number, col: number): string {
  return `chunk_${row}_${col}.json`;
}

/** Сериализует чанк в JSON-представление формата файла. */
export function chunkToJson(chunk: TileChunk): ChunkDataJson {
  return {
    version: CHUNK_DATA_VERSION,
    width: chunk.width,
    height: chunk.height,
    tiles: Array.from(chunk.tiles),
  };
}

/**
 * Разбирает и валидирует данные чанка из JSON.
 * Бросает ChunkDataError, если данные не соответствуют формату.
 * `fileName` добавляется в сообщения об ошибках (для логов).
 */
export function parseChunkJson(data: unknown, fileName?: string): TileChunk {
  const where = fileName ? ` (файл ${fileName})` : "";

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new ChunkDataError(`Данные чанка должны быть объектом${where}`);
  }
  const record = data as Record<string, unknown>;

  if (record.version !== CHUNK_DATA_VERSION) {
    throw new ChunkDataError(`Неподдерживаемая версия данных: ${String(record.version)}${where}`);
  }

  const size = TILES_PER_CHUNK_SIDE;
  if (record.width !== size || record.height !== size) {
    throw new ChunkDataError(
      `Размер чанка должен быть ${size}×${size}, получено ${String(record.width)}×${String(record.height)}${where}`,
    );
  }

  if (!Array.isArray(record.tiles)) {
    throw new ChunkDataError(`Поле "tiles" должно быть массивом${where}`);
  }
  const expectedCount = size * size;
  if (record.tiles.length !== expectedCount) {
    throw new ChunkDataError(
      `Поле "tiles" должно содержать ${expectedCount} элементов, получено ${record.tiles.length}${where}`,
    );
  }

  const tiles = new Uint8Array(expectedCount);
  for (let i = 0; i < expectedCount; i++) {
    const value = record.tiles[i];
    if (!isTileId(value)) {
      throw new ChunkDataError(`Недопустимый ID тайла на позиции ${i}: ${String(value)}${where}`);
    }
    tiles[i] = value;
  }

  return { width: size, height: size, tiles };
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