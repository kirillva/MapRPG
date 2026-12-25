/**
 * Схема общего атласа частей персонажа (без Babylon и Node — общий модуль
 * для билд-скрипта и рантайм-резолвера).
 *
 * В атласе лежат НЕ персонажи, а переиспользуемые слои:
 * одежда/убор/оружие/щит по видам, торс, голова, волосы, кисть, основание.
 * Персонаж на лету собирается из ссылок на ячейки атласа, поэтому смена
 * экипировки — это пересчёт списка ячеек без растеризации.
 */
import type { HandSlot, ItemGrips } from "./items/types";
import type { HairStyle, HeadShape, TorsoShape, View } from "./params";

export const CHAR_ATLAS_URL = "character-atlas.png";
export const CHAR_ATLAS_MANIFEST_URL = "character-atlas.json";

/** Пикселей атласа на единицу viewBox (64×64 → 256×256 при 4): суперсэмпл
 * 2× к экрану + билинейная фильтрация дают гладкие края при анимациях. */
export const ATLAS_PX_PER_UNIT = 4;

export interface AtlasCell {
  /** Прямоугольник в пикселях атласа (левый-верхний угол файла). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Положение кропа в координатах viewBox 64×64. */
  vx: number;
  vy: number;
  /** Точка привязки (для оружия/кисти) в координатах viewBox. */
  anchor?: { x: number; y: number };
  /** Хваты предмета (канонические координаты viewBox до сдвига к телу). */
  grips?: ItemGrips;
}

export interface AtlasManifest {
  width: number;
  height: number;
  pxPerUnit: number;
  cells: Record<string, AtlasCell>;
}

export const hexKey = (hex: string): string => hex.replace("#", "").toLowerCase();

/** Виды, для которых пекутся ячейки (right — самостоятельный рендер). */
export const ATLAS_VIEWS: readonly View[] = ["front", "back", "side", "right"];
/** Одежда с собственными слоями (none ничего не рисует). */
export const ATLAS_OUTFITS = ["armor", "robe", "tunic", "chainmail"] as const;
/** Уборы с собственными слоями (none ничего не рисует). */
export const ATLAS_HEADWEAR = ["hood", "hat", "helm"] as const;
/** Оружие в правой руке (none — пусто). */
export const ATLAS_WEAPONS = ["sword", "bow", "staff", "spear", "axe"] as const;
/** Щит в левой руке (none — пусто). */
export const ATLAS_SHIELDS = ["shield"] as const;

/** Ключи ячеек атласа. */
export const spriteKey = {
  base: (torso: TorsoShape): string => `base|${torso}`,
  torso: (torso: TorsoShape, viewClass: "front" | "side", fill: string): string =>
    `torso|${torso}|${viewClass}|${hexKey(fill)}`,
  outfit: (id: string, torso: TorsoShape, view: View): string =>
    `outfit|${id}|${torso}|${view}`,
  headBase: (head: HeadShape, view: View, skin: string, covered: boolean): string =>
    `head|${head}|${view}|${hexKey(skin)}|${covered ? 1 : 0}`,
  hair: (
    style: HairStyle,
    color: string,
    head: HeadShape,
    view: View,
    hiddenBun: boolean,
  ): string => `hair|${style}|${hexKey(color)}|${head}|${view}|${hiddenBun ? 1 : 0}`,
  headwear: (part: "headwear" | "headwearBack", id: string, head: HeadShape, view: View): string =>
    `headwear|${part}|${id}|${head}|${view}`,
  weapon: (slot: "weaponLeft" | "weaponRight", id: string, view: View): string =>
    `weapon|${slot}|${id}|${view}`,
  hand: (skin: string): string => `hand|${hexKey(skin)}`,
} as const;

export type SpriteHandSlot = HandSlot;
