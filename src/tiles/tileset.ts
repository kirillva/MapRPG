/**
 * Раскладка атласа тайлов public/tileset.png.
 *
 * Атлас: 8 колонок × 2 строки ячеек TILE_SIZE×TILE_SIZE (32×32 px),
 * ячейка тайла = его ID в палитре (cell = id):
 * - cell 0..12  — поверхность земли (SVG-варианты, scripts/make-svg-tiles.ts);
 * - cell 13..15 — пустые резервы;
 * - legacy-типы 16..18 (вода/песок/камень) зарезервированы в палитре,
 *   но ячеек ещё нет: вернутся со слоями как SVG.
 */

export const TILESET_URL = "tileset.png";

/** Размер ячейки атласа в пикселях. */
export const TILESET_TILE_SIZE = 32;

/** Ячеек в строке атласа. */
export const TILESET_COLS = 8;

/** Строк в атласе: земля (0..12) занимает обе строки. */
export const TILESET_ROWS = 2;

/**
 * Ячейка атласа для типа тайла: cell = ID типа (см. раскладку выше).
 * Функция оставлена как точка документирования соответствия.
 */
export function tilesetCell(typeId: number): number {
  return typeId;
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
