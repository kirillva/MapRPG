/**
 * Правила-константы игрового мира — ОТДЕЛЬНО от данных сторон (factions.ts)
 * и от сцены: правила внедряются в логику аргументом (GameRules), чтобы
 * режимы боя менялись без правки модулей.
 */
import { isEnemy, type FactionId } from "./factions";

export interface GameRules {
  /** Дружественный огонь: удар задевает союзников/нейтралов, а не только врагов. */
  friendlyFire: boolean;
}

export const DEFAULT_RULES: GameRules = { friendlyFire: false };

/**
 * Может ли атакующий повредить цель: врагов — всегда; союзников и
 * нейтралов — только при включённом friendly fire. Самопопадания
 * отсечены вызывающим кодом (атака не бьёт атакующего).
 */
export function canDamage(rules: GameRules, attacker: FactionId, target: FactionId): boolean {
  if (isEnemy(attacker, target)) return true;
  return rules.friendlyFire;
}