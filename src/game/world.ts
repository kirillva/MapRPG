/**
 * Мир: ТОНКИЙ оркестратор над сценами. Владеет правилами и текущей сценой
 * (одной карта); act() маршрутизирует действия игрока в сцену.
 * Мир ≠ сцена ≠ карта: точки роста — другие сцены/регионы (setScene),
 * глобальный ростер сущностей и события. Сцена при этом — только одна карта.
 */
import type { GameRules } from "./rules";
import type { Action } from "./turns/action";
import type { Character } from "./character/character";
import type { BattleScene } from "./scene";

export class GameWorld {
  constructor(
    readonly rules: GameRules,
    private scene: BattleScene,
  ) {}

  get currentScene(): BattleScene {
    return this.scene;
  }

  /** Сменить текущую сцену (регионы/другие карты — будущее). */
  setScene(scene: BattleScene): void {
    this.scene = scene;
  }

  /** Действие игрока в текущей сцене. */
  act(action: Action, actor: Character): void {
    this.scene.playerActed(action, actor);
  }
}