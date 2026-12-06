/**
 * Параметры персонажа: типы форм, палитры, случайная сборка.
 * Чистый модуль без зависимостей — общий для скриптов и рантайма игры.
 */

import type { HeadwearItem, OutfitItem, ShieldItem, WeaponItem } from "./items/types";

export type TorsoShape = "broad" | "standard" | "narrow";
export type HeadShape = "round" | "oval" | "square";
export type Gender = "male" | "female";
/** Причёска (если волосы есть). */
export type HairStyle = "short" | "long" | "bob" | "bun";
export type Outfit = OutfitItem;
/** side — вид слева (ближняя рука левая); right — отдельный рендер справа. */
export type View = "front" | "back" | "side" | "right";

export interface CharacterParams {
  /** Форма торса. */
  torso: TorsoShape;
  /** Форма головы. */
  head: HeadShape;
  gender: Gender;
  /** Что надето на торс. */
  outfit: Outfit;
  /** Тон кожи. */
  skin: string;
  /** Цвет волос; null — голова без волос. */
  hairColor: string | null;
  /** Причёска. */
  hairStyle: HairStyle;
  /** Головной убор. */
  headwear: HeadwearItem;
  /** Оружие в правой руке. */
  weapon: WeaponItem;
  /** Щит в левой руке. */
  shield: ShieldItem;
}

/**
 * Контур всех частей (контракт стиля AGENTS.md): тёплый тёмно-коричневый,
 * не чёрный — на приглушённой палитре чистый чёрный даёт «яркую» обводку.
 */
export const OUTLINE = "#2b211a";

/**
 * Единая толщина ВСЕХ обводок и линий (viewBox 64×64).
 * Правило AGENTS.md: никаких других толщин; мелкие детали (пряжки, боссы,
 * навершия, кольца кольчуги) — залитые формы без обводки.
 */
export const LINE = 1;

/** Приглушённые палитры для случайной сборки. */
export const SKIN_TONES = ["#e8b48c", "#d9a06f", "#c08552", "#96603c", "#f2d0a4"];
export const HAIR_TONES = ["#7a5230", "#2e2a26", "#a5793a", "#6e6e6e", "#8a4a2a", "#5f4a2a"];
export const OUTFIT_TONES: Record<Outfit, readonly string[]> = {
  none: [],
  armor: ["#9aa0a6", "#848b94", "#a8a29a"],
  robe: ["#4a5a8c", "#5d4a7c", "#3f6472", "#6a4a6a"],
  tunic: ["#8a9a5a", "#9a7a4a", "#7a8a6a", "#a08050"],
  chainmail: ["#8d949c", "#7b828a", "#9a9a92"],
};
export const ACCENT_TONES = ["#6a4a2a", "#4a4a52", "#7c8cc0", "#5d8a45", "#8a3a3a", "#3f6472"];

export const TORSO_SHAPES: readonly TorsoShape[] = ["broad", "standard", "narrow"];
export const HEAD_SHAPES: readonly HeadShape[] = ["round", "oval", "square"];
export const OUTFITS: readonly Outfit[] = ["none", "armor", "robe", "tunic", "chainmail"];
export const HAIR_STYLES: readonly HairStyle[] = ["short", "long", "bob", "bun"];

/** Случайные параметры из seeded-ГСЧ. */
export function randomCharacterParams(rnd: () => number): CharacterParams {
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
  const outfit = pick(OUTFITS);
  const gender: Gender = rnd() < 0.5 ? "male" : "female";
  return {
    torso: pick(TORSO_SHAPES),
    head: pick(HEAD_SHAPES),
    gender,
    outfit,
    skin: pick(SKIN_TONES),
    hairColor: rnd() < 0.75 ? pick(HAIR_TONES) : null,
    hairStyle: gender === "male" ? "short" : pick(["long", "long", "bob", "bun", "short"]),
    headwear: rnd() < 0.4 ? "none" : pick(["hood", "hat", "helm"] as const),
    weapon: rnd() < 0.4 ? "none" : pick(["sword", "bow", "staff", "spear", "axe"] as const),
    shield: rnd() < 0.3 ? "shield" : "none",
  };
}
