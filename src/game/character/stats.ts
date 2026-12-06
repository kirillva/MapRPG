/**
 * Характеристики персонажа: база + броня из экипировки (catalog stats);
 * урон/лечение. HP-база пока константа — источник урона появится позже.
 */
import type { CatalogEntry } from "../../characters/items";
import type { CharacterParams } from "../../characters/params";

export interface CharacterStats {
  hp: number;
  maxHp: number;
  armor: number;
}

export const BASE_HP = 20;

/** Статы из экипировки персонажа (outfit/weapon/shield → stats.armor). */
export function computeStats(
  params: CharacterParams,
  catalog: Map<string, CatalogEntry>,
): CharacterStats {
  const armor =
    (catalog.get(params.outfit)?.stats.armor ?? 0) +
    (catalog.get(params.weapon)?.stats.armor ?? 0) +
    (catalog.get(params.shield)?.stats.armor ?? 0);
  return { hp: BASE_HP, maxHp: BASE_HP, armor };
}

/** Урон с учётом брони; возвращает false, если персонаж погиб. */
export function applyDamage(stats: CharacterStats, amount: number): boolean {
  stats.hp -= Math.max(1, amount - stats.armor);
  if (stats.hp <= 0) {
    stats.hp = 0;
    return false;
  }
  return true;
}

export function applyHeal(stats: CharacterStats, amount: number): void {
  stats.hp = Math.min(stats.maxHp, stats.hp + amount);
}
