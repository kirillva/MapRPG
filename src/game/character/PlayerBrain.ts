/**
 * Контроллер ГГ: источник решения — игрок (направления d-pad).
 * update возвращает true, если персонаж сделал действие за кадр —
 * только тогда мир делает ход остальными («все ждут игрока»).
 */
import { PLAYER_STEP_INTERVAL, stepVector } from "../player";
import type { Character } from "./Character";
import type { CharacterWorld } from "./CharacterWorld";

export class PlayerBrain {
  private dirs: ReadonlySet<string> = new Set();
  private cooldown = 0;

  setDirections(dirs: ReadonlySet<string>): void {
    this.dirs = dirs;
  }

  /** Один шаг за кулдаун; true — если шаг состоялся. */
  update(world: CharacterWorld, character: Character, dtSeconds: number): boolean {
    if (this.dirs.size === 0) {
      this.cooldown = 0;
      return false;
    }
    this.cooldown -= dtSeconds;
    if (this.cooldown > 0) return false;
    this.cooldown = PLAYER_STEP_INTERVAL;
    const { dcol, drow } = stepVector(this.dirs);
    if (dcol === 0 && drow === 0) return false;
    return world.tryStep(character, dcol, drow);
  }
}
