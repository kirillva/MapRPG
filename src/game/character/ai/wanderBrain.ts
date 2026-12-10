/**
 * Блуждание + охота на чужих: раз в 7–27 ответов мира случайный шаг или
 * ожидание; если враг в радиусе 3 клеток от центра — атака (если оружие
 * умеет бить). Своя/чужая — по связям сторон из реестра (factions.ts).
 * Seeded-ГСЧ — поведение детерминировано.
 */
import { mulberry32 } from "../../../map/generate";
import { PLAYER_FOOTPRINT } from "../../player";
import { isEnemy } from "../../factions";
import type { BrainContext } from "../../turns/brain";
import type { Action } from "../../turns/action";
import { AIBrain } from "./aiBrain";

/** Радиус обнаружения врага в клетках от центра футпринта. */
const DETECT_RANGE = 3;

export class WanderBrain extends AIBrain {
  private turns: number;
  private readonly rnd: () => number;

  constructor(seed: number) {
    super();
    this.rnd = mulberry32(seed);
    this.turns = Math.floor(this.rnd() * 20);
  }

  override decide(ctx: BrainContext): Action | null {
    // проверка врагов среди всех персонажей — если есть и оружие умеет бить, атака
    const pattern = ctx.attackPatternFor(ctx.self);
    if (pattern) {
      const enemy = this.findEnemy(ctx);
      if (enemy) return { kind: "attack", pattern };
    }

    this.turns -= 1;
    if (this.turns > 0) return null;
    this.turns = 7 + Math.floor(this.rnd() * 20);
    const dcol = Math.floor(this.rnd() * 3) - 1;
    const drow = Math.floor(this.rnd() * 3) - 1;
    if (dcol === 0 && drow === 0) return { kind: "wait" };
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