/**
 * Мирное блуждание: раз в 7–27 ответов мира случайный шаг или ожидание.
 * Seeded-ГСЧ — поведение детерминировано.
 */
import { mulberry32 } from "../../../map/generate";
import type { BrainContext } from "../../turns/brain";
import type { Action } from "../../turns/action";
import { AIBrain } from "./AIBrain";

export class WanderBrain extends AIBrain {
  private turns: number;
  private readonly rnd: () => number;

  constructor(seed: number) {
    super();
    this.rnd = mulberry32(seed);
    this.turns = Math.floor(this.rnd() * 20);
  }

  override decide(_ctx: BrainContext): Action | null {
    this.turns -= 1;
    if (this.turns > 0) return null;
    this.turns = 7 + Math.floor(this.rnd() * 20);
    const dcol = Math.floor(this.rnd() * 3) - 1;
    const drow = Math.floor(this.rnd() * 3) - 1;
    if (dcol === 0 && drow === 0) return { kind: "wait" };
    return { kind: "step", dcol, drow };
  }
}
