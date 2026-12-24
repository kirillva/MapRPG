/**
 * Типы предметов экипировки: kind, id, характеристики и палитра из CSV,
 * слои рендера. Единый контракт визуалов — базовый класс ItemBase.
 */

export type ItemKind = "outfit" | "headwear" | "weapon" | "shield";

/** id элементов (значения параметров персонажа). */
export type OutfitItem = "none" | "armor" | "robe" | "tunic" | "chainmail";
export type HeadwearItem = "none" | "hood" | "hat" | "helm";
/** Слот оружия (правая рука). */
export type WeaponItem = "none" | "sword" | "bow" | "staff" | "spear" | "axe";
/** Слот щита (левая рука). */
export type ShieldItem = "none" | "shield";

/** Характеристики элемента; колонки CSV. */
export interface ItemStats {
  armor: number;
  weight: number;
  price: number;
}

/** Палитра элемента: цвета настраиваются в items.csv. */
export interface ItemPalette {
  primary: string;
  secondary: string;
  accent: string;
}

/**
 * Именованная часть z-стека: элемент говорит, КАКУЮ кучу он рисует
 * (оружие/руки в левой-правой руке, одежда, убор), а порядок от переднего
 * плана к заднему задаёт композиция на каждый вид (VIEW_ORDER).
 */
export type ItemPart =
  | "weaponLeft"
  | "weaponRight"
  | "handLeft"
  | "handRight"
  | "outfit"
  | "headwearBack"
  | "headwear";

/** Слот кисти: левая/правая рука персонажа. */
export type HandSlot = "handLeft" | "handRight";

/** Точка хвата кистью в координатах SVG (viewBox 64×64). */
export interface GripPoint {
  x: number;
  y: number;
}

/** Какую руку предмет сам «держит» и в какой точке (например, обе у посоха). */
export type ItemGrips = Partial<Record<HandSlot, GripPoint>>;

export interface ItemLayer {
  part: ItemPart;
  svg: string;
  /**
   * Точки хвата кистями в координатах этого же слоя (до офсетов редактора).
   * Композиция ставит кисть в точку предмета, а не в фиксированный якорь тела.
   */
  grips?: ItemGrips;
}
