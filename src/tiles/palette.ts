/**
 * Палитра типов тайлов.
 *
 * ID тайла — явное число (не индекс в списке):
 * - 0..11  — поверхность земли: трава (4 семьи оттенков × 3 текстурных
 *           варианта; ID = семья × 3 + вариант); cell = id;
 * - 12..14 — земля: коричневые пятна (варианты текстуры);
 * - 15     — тропа: вытоптанная светлее земли;
 * - 16..18 — вода / песок / камень: зарезервированные ID, вернутся со
 *   слоями (объекты/оверхлеи); ячейки атласа есть, арт — позже (SVG);
 * - 19..31 — пустые резервы атласа.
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

/** Оттенок: основа + тёмный/светлый тона крапинок; flower — акцент-цветок. */
export interface GroundShade {
  readonly base: string;
  readonly dark: string;
  readonly light: string;
  /** Цветочек-акцент (редкие точки в текстуре); undefined — без цветов. */
  readonly flower?: string;
}

/**
 * Семьи оттенков луга — насыщенная зелень как в референсе 11.webp:
 * от тёмно-лужной до желтовато-зелёной. Пятна семейств задаёт value-noise
 * (src/map/noise.ts), а не случайный выбор на тайл.
 */
export const GRASS_FAMILIES: readonly GroundShade[] = [
  { base: "#3f8c2e", dark: "#357826", light: "#4b9c37", flower: "#f2ecc8" },
  { base: "#55a03a", dark: "#4a8f32", light: "#61ae46", flower: "#e9c84a" },
  { base: "#6cb448", dark: "#5fa23c", light: "#79c054", flower: "#f2ecc8" },
  { base: "#8cc25a", dark: "#7db24c", light: "#99cc66" },
];

/** Текстурных вариантов на семью ID-семью: ID травы = семья × 3 + вариант. */
export const GRASS_VARIANTS_PER_FAMILY = 3;

/** Количество ID травы (0..11). */
export const GRASS_TILE_COUNT = GRASS_FAMILIES.length * GRASS_VARIANTS_PER_FAMILY;

/** ID травы по семье и варианту. */
export function grassTileId(family: number, variant: number): number {
  return family * GRASS_VARIANTS_PER_FAMILY + variant;
}

/** Семья оттенка для ID травы. */
export function grassFamily(id: number): number {
  return Math.floor(id / GRASS_VARIANTS_PER_FAMILY);
}

/** Коричневые пятна земли (ID 12..14). */
export const DIRT_SHADES: readonly GroundShade[] = [
  { base: "#8a6a42", dark: "#7a5c38", light: "#97764c" },
  { base: "#7d5f3a", dark: "#6e5231", light: "#8b6c45" },
  { base: "#93724a", dark: "#82633f", light: "#a07f56" },
];

/** Тропа: вытоптанная, светлее земли (ID 15). */
export const PATH_SHADE: GroundShade = {
  base: "#a08055",
  dark: "#8f7149",
  light: "#af8f63",
};

/** ID земляных пятен (12..14) и тропы (15). */
export const DIRT_TILE_IDS: readonly number[] = [12, 13, 14];
export const PATH_TILE_ID = 15;

/** Количество ID поверхности (трава + земля + тропа, 0..15). */
export const GROUND_TILE_COUNT = 16;

export const TILE_TYPES: readonly TileType[] = [
  ...GRASS_FAMILIES.flatMap((shade, family) =>
    Array.from({ length: GRASS_VARIANTS_PER_FAMILY }, (_, variant) => {
      const id = grassTileId(family, variant);
      return { id, name: `ground-${id}`, color: shade.base, cell: id };
    }),
  ),
  ...DIRT_SHADES.map((shade, index) => {
    const id = DIRT_TILE_IDS[index];
    return { id, name: `ground-${id}`, color: shade.base, cell: id };
  }),
  { id: PATH_TILE_ID, name: `ground-${PATH_TILE_ID}`, color: PATH_SHADE.base, cell: PATH_TILE_ID },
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