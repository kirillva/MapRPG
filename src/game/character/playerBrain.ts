/**
 * Контроллер ГГ: источник решения — игрок (направления d-pad).
 * update возвращает действие за кадр (шаг с кулдауном) либо null;
 * применяет его TurnSystem — тот же канал, что и у ИИ.
 */
import { PLAYER_STEP_INTERVAL, stepVector } from "../player";
import type { Action } from "../turns/action";

export class PlayerBrain {
  private dirs: ReadonlySet<string> = new Set();
  private cooldown = 0;
  /** Буфер коротких нажатий: tap внутри кадра не должен теряться. */
  private tapBuffer = new Set<string>();

  setDirections(dirs: ReadonlySet<string>): void {
    this.dirs = dirs;
  }

  /** Короткое нажатие (keydown+keyup внутри одного кадра): буферизуем шаг. */
  noteTap(direction: string): void {
    this.tapBuffer.add(direction);
  }

  /** Текущий набор направлений (для упреждения камеры). */
  get directions(): ReadonlySet<string> {
    return this.dirs;
  }

  /** Шаг с кулдауном как Action; tap-буфер используется, пока dir не зажаты. */
  update(dtSeconds: number): Action | null {
    if (this.dirs.size === 0 && this.tapBuffer.size === 0) {
      this.cooldown = 0;
      return null;
    }
    this.cooldown -= dtSeconds;
    if (this.cooldown > 0) return null;
    // сохраняем остаток (перебор dt) — средний интервал шагов ровный,
    // без «плавающей» каденции из-за округления до кадров
    this.cooldown = Math.max(0, this.cooldown + PLAYER_STEP_INTERVAL);
    const active = this.dirs.size > 0 ? this.dirs : this.tapBuffer;
    const { dcol, drow } = stepVector(active);
    this.tapBuffer.clear();
    if (dcol === 0 && drow === 0) return null;
    return { kind: "step", dcol, drow };
  }
}
