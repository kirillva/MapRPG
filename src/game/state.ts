/**
 * WorldState — состояние мира в памяти, первоисточник истины.
 * Изменения — только через логику (TurnSystem/PlayerBrain); рендер только
 * читает. tick = действие игрока; подсветки (effects) живут в тиках, а не
 * в wall-clock — детерминировано и проверяемо без скриншотов.
 */

export interface Cell {
  col: number;
  row: number;
}

export interface AttackEffect {
  cells: Cell[];
  /** tick, на котором событие случилось */
  sinceTick: number;
  /** время жизни в тиках (действиях игрока) */
  ttlTicks: number;
}

/** Подсветка атаки видна до следующего действия игрока. */
export const ATTACK_EFFECT_TTL_TICKS = 1;

export class WorldState {
  tick = 0;
  effects: AttackEffect[] = [];
  /** Версия состояния: инкремент при любом изменении (тики, эффекты) —
   *  рендер перерисовывает оверлеи только по изменению версии. */
  version = 0;

  pushAttackEffect(cells: Cell[], ttlTicks = ATTACK_EFFECT_TTL_TICKS): void {
    this.effects.push({ cells, sinceTick: this.tick, ttlTicks });
    this.version += 1;
  }

  /**
   * Эффекты, видимые на текущем tick: событие тика N видно на N и N+ttl
   * (то есть гаснет на следующем действии игрока при ttl=1).
   */
  activeEffects(): AttackEffect[] {
    return this.effects.filter((e) => this.tick <= e.sinceTick + e.ttlTicks);
  }

  /** Убрать протухшие эффекты (после tick++). */
  prune(): void {
    const active = this.activeEffects();
    if (active.length !== this.effects.length) this.version += 1;
    this.effects = active;
  }
}
