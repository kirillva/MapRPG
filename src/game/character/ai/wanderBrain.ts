/**
 * Блуждание + охота на чужих: каждый ответ мира ИИ что-то делает —
 * атакует врага в радиусе 3 клеток от центра (если оружие умеет бить)
 * или шагает в случайном из 8 направлений. Своя/чужая — по связям сторон
 * из реестра (factions.ts). Seeded-ГСЧ — поведение детерминировано.
 */
import { mulberry32 } from "../../../map/generate";
import { PLAYER_FOOTPRINT } from "../../player";
import { isEnemy } from "../../factions";
import type { BrainContext } from "../../turns/brain";
import type { Action } from "../../turns/action";
import { AIBrain } from "./aiBrain";

/** Радиус обнаружения врага в клетках от центра футпринта. */
const DETECT_RANGE = 3;

/** Восемь направлений шага (без ожидания — ИИ действует каждый ход). */
const STEP_DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

export class WanderBrain extends AIBrain {
  private readonly rnd: () => number;

  constructor(seed: number) {
    super();
    this.rnd = mulberry32(seed);
  }

  override decide(ctx: BrainContext): Action {
    // проверка врагов среди всех персонажей — если есть и оружие умеет бить, атака
    const pattern = ctx.attackPatternFor(ctx.self);
    if (pattern) {
      const enemy = this.findEnemy(ctx);
      if (enemy) return { kind: "attack", pattern };
    }

    // без врага — каждый ход шаг в случайном направлении
    const [dcol, drow] = STEP_DIRECTIONS[Math.floor(this.rnd() * STEP_DIRECTIONS.length)];
    return { kind: "step", dcol, drow };
  }

  /** Найти врага (связь enemy из реестра сторон) в радиусе DETECT_RANGE от центра. */
  private findEnemy(ctx: BrainContext): boolean {
    const self = ctx.self;
    const centerX = self.col + PLAYER_FOOTPRINT / 2;
    const centerZ = self.row + PLAYER_FOOTPRINT / 2;
    // перебрать всех персонажей, найти врага в радиусе (связи из реестра)
    for (const other of ctx.allCharacters()) {
      if (other === self || !other.alive) continue;
      if (!isEnemy(self.faction, other.faction)) continue; // свой/нейтрал
      const dx = Math.abs(other.col + PLAYER_FOOTPRINT / 2 - centerX);
      const dz = Math.abs(other.row + PLAYER_FOOTPRINT / 2 - centerZ);
      if (dx <= DETECT_RANGE && dz <= DETECT_RANGE) return true;
    }
    return false;
  }
}