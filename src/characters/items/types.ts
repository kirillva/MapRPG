/**
 * Типы предметов экипировки: kind, id, характеристики и палитра из CSV,
 * слои рендера. Единый контракт визуалов — базовый класс ItemBase.
 */

export type ItemKind = "outfit" | "headwear" | "weapon";

/** id элементов (значения параметров персонажа). */
export type OutfitItem = "none" | "armor" | "robe" | "tunic" | "chainmail";
export type HeadwearItem = "none" | "hood" | "hat" | "helm";
export type WeaponItem = "none" | "swordShield" | "bow" | "staff";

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
 * Слой, нарисованный элементом для вида; z — место в порядке сборки:
 * behind-body (за торсом) → torso → body (поверх торса) → behind-head →
 * head → front (над головой/перед всем).
 */
export interface ItemLayer {
  z: "behind-body" | "body" | "behind-head" | "front";
  svg: string;
}
