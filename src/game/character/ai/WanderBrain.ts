/**
 * Мирное блуждание: раз в 7–27 ходов (1–4 с при ходу 0.15 с) случайный
 * шаг или стоять на месте. Seeded-ГСЧ — поведение детерминировано.
 */
import { mulberry32 } from "../../../map/generate";
import type { Character } from "../Character";
import type { CharacterWorld } from "../CharacterWorld";
import { AIBrain } from "./AIBrain";

export class WanderBrain extends AIBrain {
  private turns: number;
  private readonly rnd: () => number;

  constructor(seed: number) {
    super();
    this.rnd = mulberry32(seed);
    this.turns = Math.floor(this.rnd() * 20);
  }

  override takeTurn(world: CharacterWorld, character: Character): void {
    this.turns -= 1;
    if (this.turns > 0) return;
    this.turns = 7 + Math.floor(this.rnd() * 20);
    const dcol = Math.floor(this.rnd() * 3) - 1;
    const drow = Math.floor(this.rnd() * 3) - 1;
    if (dcol !== 0 || drow !== 0) world.tryStep(character, dcol, drow);
  }
}
