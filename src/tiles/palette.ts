/**
 * Палитра типов тайлов.
 *
 * Тип тайла — это просто число (ID = индекс в TILE_TYPES).
 * Цвет задаётся плоским #RRGGBB и применяется при рендере (этап 5).
 *
 * Модуль намеренно не зависит от Babylon — его может использовать
 * и генератор карт (Node-скрипт этапа 4).
 */

export interface TileType {
  /** ID тайла (индекс в TILE_TYPES). */
  readonly id: number;
  readonly name: string;
  /** Плоский цвет в формате #RRGGBB. */
  readonly color: string;
}

export const TILE_TYPES: readonly TileType[] = [
  { id: 0, name: "grass", color: "#6a994e" },
  { id: 1, name: "forest", color: "#386641" },
  { id: 2, name: "water", color: "#3d7ea6" },
  { id: 3, name: "sand", color: "#e5c97e" },
  { id: 4, name: "rock", color: "#8d8d86" },
];

/** Количество типов тайлов — одновременно граница допустимых ID. */
export const TILE_COUNT = TILE_TYPES.length;

/** Тип тайла по ID; бросает RangeError для неизвестного ID. */
export function getTileType(id: number): TileType {
  const type = TILE_TYPES[id];
  if (!type) {
    throw new RangeError(`Неизвестный ID тайла: ${id}`);
  }
  return type;
}

/** Является ли значение допустимым ID тайла (целое в диапазоне [0, TILE_COUNT)). */
export function isTileId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < TILE_COUNT;
}