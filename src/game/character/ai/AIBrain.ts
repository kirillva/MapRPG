/**
 * Базовый класс ИИ-логики персонажа: за один ход мира решает максимум
 * один шаг (без ввода игрока). Наследники: WanderBrain и будущие
 * chase/flee/patrol.
 */
import type { Character } from "../Character";
import type { CharacterWorld } from "../CharacterWorld";

export abstract class AIBrain {
  abstract takeTurn(world: CharacterWorld, character: Character): void;
}
