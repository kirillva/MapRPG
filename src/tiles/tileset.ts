/**
 * Раскладка атласа тайлов public/tileset.png.
 *
 * Атлас: 8 колонок × 4 строки ячеек TILE_SIZE×TILE_SIZE (32×32 px),
 * ячейка тайла = его ID в палитре (cell = id):
 * - cell 0..15  — поверхность земли (трава 0..11, земля 12..14, тропа 15;
 *   SVG из assets/tiles/, scripts/make-svg-tiles.ts);
 * - cell 16..18 — зарезервировано под воду/песок/камень (арт вернётся
 *   со слоями как SVG; ячейки пока пустые);
 * - cell 19..31 — пустые резервы.
 */

export const TILESET_URL = "tileset.png";

/** Размер ячейки атласа в пикселях. */
export const TILESET_TILE_SIZE = 32;

/** Ячеек в строке атласа. */
export const TILESET_COLS = 8;

/** Строк в атласе: земля 0..15 занимает первые две строки. */
export const TILESET_ROWS = 4;

/**
 * Ячейка атласа для типа тайла: cell = ID типа (см. раскладку выше).
 * Функция оставлена как точка документирования соответствия.
 */
export function tilesetCell(typeId: number): number {
  return typeId;
}

/** UV-прямоугольник ячейки атласа.
 *  Babylon загружает картинку с перевёрнутым V (v=0 — низ файла), поэтому
 *  строки атласа мапятся сверху вниз в инвертированном диапазоне.
 *  Границы сдвинуты на полутекселя внутрь ячейки: без inset'а NEAREST-
 *  сэмплинг на кромках квада ловит пиксели соседней ячейки — это линии
 *  (шов) между тайлами при рендере. */
export interface CellRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export function tilesetCellRect(cell: number): CellRect {
  const col = cell % TILESET_COLS;
  const row = Math.floor(cell / TILESET_COLS);
  const du = 0.5 / (TILESET_COLS * TILESET_TILE_SIZE);
  const dv = 0.5 / (TILESET_ROWS * TILESET_TILE_SIZE);
  return {
    u0: col / TILESET_COLS + du,
    v0: 1 - (row + 1) / TILESET_ROWS + dv,
    u1: (col + 1) / TILESET_COLS - du,
    v1: 1 - row / TILESET_ROWS - dv,
  };
}
