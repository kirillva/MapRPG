/**
 * Сцена = ОДНА карта: занятость (CharacterWorld) + каденция ходов
 * (TurnSystem) + состояние (WorldState). Сцена не знает про другие сцены
 * и про мир — миром владеет GameWorld.
 */
import type { CharacterWorld } from "./character/characterWorld";
import type { TurnSystem } from "./turns/turnSystem";
import type { WorldState } from "./state";
import type { Action } from "./turns/action";
import type { Character } from "./character/character";

export class BattleScene {
  constructor(
    readonly occupancy: CharacterWorld,
    readonly turns: TurnSystem,
    readonly state: WorldState,
  ) {}

  /** Действие игрока в этой сцене: применить + ответы ИИ. */
  playerActed(action: Action, actor: Character): void {
    this.turns.playerActed(action, actor);
  }
}