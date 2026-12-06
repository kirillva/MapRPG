/**
 * TurnSystem: единая точка применения действий. Каденция: действие ГГ →
 * каждый живой ИИ отвечает одним своим действием (decide → resolve).
 * Шаг и атака — равноправные Action; смерть снимает персонажа с мира.
 */
import type { Character } from "../character/Character";
import type { CharacterWorld } from "../character/CharacterWorld";
import { attackCells, FACING_BY_POSE } from "../combat/attackPattern";
import type { AttackPattern } from "../combat/attackPattern";
import type { Action } from "./action";
import type { Brain, BrainContext } from "./brain";

export interface TurnSystemHooks {
  /** Персонаж погиб: снять с мира/спрятать меш — на стороне main. */
  onDeath?: (character: Character) => void;
}

export class TurnSystem {
  constructor(
    private readonly world: CharacterWorld,
    private readonly characters: readonly Character[],
    private readonly brains: ReadonlyMap<Character, Brain>,
    private readonly attackPatternFor: (character: Character) => AttackPattern | undefined,
    private readonly hooks: TurnSystemHooks = {},
  ) {}

  /** Действие ГГ: применить, затем ответы ИИ (по одному на каждого). */
  playerActed(action: Action, actor: Character): void {
    this.resolve(actor, action);
    for (const character of this.characters) {
      if (character === actor || !character.alive) continue;
      const brain = this.brains.get(character);
      const response = brain?.decide(this.contextFor(character, actor));
      if (response) this.resolve(character, response);
    }
  }

  /** Применить действие к миру. */
  resolve(actor: Character, action: Action): void {
    switch (action.kind) {
      case "step":
        this.world.tryStep(actor, action.dcol, action.drow);
        break;
      case "attack": {
        const facing = FACING_BY_POSE[actor.pose];
        // центр футпринта (col..col+2), а не угловой anchor
        const cells = attackCells(action.pattern, actor.col + 1, actor.row + 1, facing);
        for (const target of this.characters) {
          if (!target.alive) continue;
          const hit = cells.some((c) => c.col === target.col && c.row === target.row);
          if (!hit) continue;
          target.takeDamage(action.pattern.damage);
          if (!target.alive) {
            this.world.remove(target);
            this.hooks.onDeath?.(target);
          }
        }
        break;
      }
      case "wait":
        break;
    }
  }

  private contextFor(self: Character, target: Character): BrainContext {
    return { self, target, world: this.world, attackPatternFor: this.attackPatternFor };
  }
}
