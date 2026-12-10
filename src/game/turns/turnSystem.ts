/**
 * TurnSystem: единая точка применения действий. Каденция: действие ГГ →
 * каждый живой ИИ отвечает одним своим действием (decide → resolve).
 * Шаг и атака — равноправные Action; смерть снимает персонажа с мира.
 */
import type { Character } from "../character/character";
import type { CharacterWorld } from "../character/characterWorld";
import { PLAYER_FOOTPRINT, poseForStep } from "../player";
import { attackCells, FACING_BY_POSE } from "../combat/attackPattern";
import type { AttackPattern } from "../combat/attackPattern";
import type { WorldState } from "../state";
import { canDamage, DEFAULT_RULES, type GameRules } from "../rules";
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
    private readonly state: WorldState,
    private readonly rules: GameRules = DEFAULT_RULES,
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
    // тик = действие игрока; эффекты живут в тиках
    this.state.tick += 1;
    this.state.version += 1;
    this.state.prune();
  }

  /** Применить действие к миру. */
  resolve(actor: Character, action: Action): void {
    switch (action.kind) {
      case "step":
        actor.anim = "walk";
        // взгляд следует за направлением ПОПЫТКИ шага, даже если шаг
        // заблокирован непроходимой зоной: персонаж поворачивается, но стоит
        actor.pose = poseForStep(action.dcol, action.drow);
        this.world.tryStep(actor, action.dcol, action.drow);
        break;
      case "attack": {
        actor.anim = "attack";
        const facing = FACING_BY_POSE[actor.pose];
        // начало отсчёта — точка взгляда: центр футпринта + 1 шаг вперёд
        // (передний ряд тела); цифры маски считаются от неё
        const cells = attackCells(
          action.pattern,
          actor.col + 1 + facing.dcol,
          actor.row + 1 + facing.drow,
          facing,
        );
        this.state.pushAttackEffect(cells);
        for (const target of this.characters) {
          // сам атакующий не бьёт себя; мёртвых пропускаем
          if (target === actor || !target.alive) continue;
          // дружественный огонь — правило (rules): союзники/нейтралы
          // неуязвимы, пока friendly fire не включён
          if (!canDamage(this.rules, actor.faction, target.faction)) continue;
          // попадание — если ЛЮБАЯ клетка футпринта цели (3×3) задета
          // паттерном: персонаж занимает зону 3×3, а подсвечены клетки,
          // поэтому проверяем пересечение зоны с клетками, не якорь
          const hits = cells.filter(
            (c) =>
              c.col >= target.col &&
              c.col < target.col + PLAYER_FOOTPRINT &&
              c.row >= target.row &&
              c.row < target.row + PLAYER_FOOTPRINT,
          );
          if (hits.length === 0) continue;
          // одна цель — одно попадание: берём сильнейшую задётую клетку
          const damage = Math.max(...hits.map((c) => c.damage));
          target.takeDamage(damage);
          if (!target.alive) {
            this.world.remove(target);
            this.hooks.onDeath?.(target);
          }
        }
        break;
      }
      case "wait":
        actor.anim = "idle";
        break;
    }
  }

  private contextFor(self: Character, target: Character): BrainContext {
    return {
      self,
      target,
      world: this.world,
      attackPatternFor: this.attackPatternFor,
      allCharacters: () => this.world.all(),
    };
  }
}
