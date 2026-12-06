/**
 * Мозг персонажа: решает действия (не выполняет их сам). Выполнение —
 * TurnSystem.resolve; чистый decide тестируется без рендера.
 */
import type { Character } from "../character/Character";
import type { CharacterWorld } from "../character/CharacterWorld";
import type { AttackPattern } from "../combat/attackPattern";
import type { Action } from "./action";

export interface BrainContext {
  self: Character;
  /** Цель решения (для ИИ — ГГ). */
  target: Character;
  world: CharacterWorld;
  /** Паттерн атаки оружия персонажа, если оружие умеет атаковать. */
  attackPatternFor(character: Character): AttackPattern | undefined;
}

export interface Brain {
  /** Одно действие в ответ на действие игрока; null — пропустить ход. */
  decide(ctx: BrainContext): Action | null;
}
