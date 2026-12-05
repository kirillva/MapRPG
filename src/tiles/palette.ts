/**
 * Палитра типов тайлов.
 *
 * ID тайла — явное число (не индекс в списке):
 * - 0..12  — поверхность земли: SVG-варианты зелёной земли (cell = id);
 * - 16..18 — вода / песок / камень: зарезервированные ID, вернутся со
 *   слоями (объекты/оверхлеи); текстур в атласе пока нет — модельные
 *   исходники удалены, будут нарисованы как SVG;
 * - 13..15 — пустые резервы атласа.
 *
 * Модуль намеренно не зависит от Babylon — его может использовать
 * и генератор карт / скрипты (Node).
 */

export interface TileType {
  readonly id: number;
  readonly name: string;
  /** Плоский цвет #RRGGBB — tint-подложка и отладка. */
  readonly color: string;
  /** Ячейка атласа public/tileset.png. */
  readonly cell: number;
}

/** Оттенки земли: основа + тёмный/светлый тона крапинок (для SVG-генератора). */
export interface GroundShade {
  readonly base: string;
  readonly dark: string;
  readonly light: string;
}

export const GROUND_VARIANTS: readonly GroundShade[] = [
  { base: "#6a994e", dark: "#5d8a45", light: "#7aa85c" },
  { base: "#5d8a45", dark: "#527a3c", light: "#6d9a52" },
  { base: "#7aa85c", dark: "#6a994e", light: "#8bb86c" },
  { base: "#639149", dark: "#567f3e", light: "#74a257" },
  { base: "#6a994e", dark: "#5d8a45", light: "#7aa85c" },
  { base: "#5d8a45", dark: "#527a3c", light: "#6d9a52" },
  { base: "#7aa85c", dark: "#6a994e", light: "#8bb86c" },
  { base: "#639149", dark: "#567f3e", light: "#74a257" },
  { base: "#6a994e", dark: "#5d8a45", light: "#7aa85c" },
  { base: "#5d8a45", dark: "#527a3c", light: "#6d9a52" },
  { base: "#7aa85c", dark: "#6a994e", light: "#8bb86c" },
  { base: "#639149", dark: "#567f3e", light: "#74a257" },
  { base: "#6a994e", dark: "#5d8a45", light: "#7aa85c" },
];

/** Количество вариантов поверхности земли (ID 0..12). */
export const GROUND_TILE_COUNT = GROUND_VARIANTS.length;

export const TILE_TYPES: readonly TileType[] = [
  ...GROUND_VARIANTS.map((shade, id) => ({
    id,
    name: `ground-${id}`,
    color: shade.base,
    cell: id,
  })),
  { id: 16, name: "water", color: "#3d7ea6", cell: 16 },
  { id: 17, name: "sand", color: "#e5c97e", cell: 17 },
  { id: 18, name: "rock", color: "#8d8d86", cell: 18 },
];

const TILE_BY_ID = new Map<number, TileType>(TILE_TYPES.map((type) => [type.id, type]));

/** Тип тайла по ID; бросает RangeError для неизвестного ID. */
export function getTileType(id: number): TileType {
  const type = TILE_BY_ID.get(id);
  if (!type) {
    throw new RangeError(`Неизвестный ID тайла: ${id}`);
  }
  return type;
}

/** Является ли значение допустимым ID тайла (есть в палитре). */
export function isTileId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && TILE_BY_ID.has(value);
}