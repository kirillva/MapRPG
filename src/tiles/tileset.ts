/**
 * Раскладка атласа тайлов public/tileset.png.
 *
 * Атлас: горизонтальная полоса ячеек TILE_SIZE×TILE_SIZE (32×32 px),
 * ячейка типа = его ID в палитре; последние ячейки зарезервированы
 * под варианты текстур (будущая веха).
 */

export const TILESET_URL = "tileset.png";

/** Размер ячейки атласа в пикселях. */
export const TILESET_TILE_SIZE = 32;

/** Ячеек в строке атласа. */
export const TILESET_COLS = 8;

/** Строок в атласе: по одной на вариант текстур. */
export const TILESET_ROWS = 2;

/** Количество вариантов текстур на тип (строки атласа). */
export const TILESET_VARIANTS = TILESET_ROWS;

/**
 * Ячейка атласа для типа и варианта: строка = вариант, колонка = ID типа.
 * Зарезервированные колонки (после TILE_COUNT) — под будущие варианты/объекты.
 */
export function tilesetCell(typeId: number, variant: number): number {
  return variant * TILESET_COLS + typeId;
}

/**
 * Детерминированный вариант текстуры для тайла: хеш координат тайла.
 * Соседние одинаковые тайлы получают разные варианты — повторения
 * текстур на карте не видно.
 */
export function tileVariantAt(row: number, col: number): number {
  let h = (Math.imul(row + 1, 73856093) ^ Math.imul(col + 1, 19349663)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2545f491) >>> 0;
  return (h >>> 0) % TILESET_VARIANTS;
}

/** UV-прямоугольник ячейки атласа. */
export interface CellRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export function tilesetCellRect(cell: number): CellRect {
  const col = cell % TILESET_COLS;
  const row = Math.floor(cell / TILESET_COLS);
  return {
    u0: col / TILESET_COLS,
    v0: row / TILESET_ROWS,
    u1: (col + 1) / TILESET_COLS,
    v1: (row + 1) / TILESET_ROWS,
  };
}