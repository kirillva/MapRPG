import { describe, expect, it } from "vitest";
import { Character } from "../character/Character";
import { CharacterWorld } from "../character/CharacterWorld";
import { buildCatalog } from "../../characters/items";
import type { CharacterParams } from "../../characters/params";
import type { AttackPattern } from "../combat/attackPattern";
import { TurnSystem } from "./TurnSystem";
import type { Action } from "./action";
import type { Brain, BrainContext } from "./brain";

const params: CharacterParams = {
  torso: "standard",
  head: "round",
  gender: "male",
  outfit: "none",
  skin: "#e8b48c",
  hairColor: "#7a5230",
  hairStyle: "short",
  headwear: "none",
  weapon: "none",
  shield: "none",
};

const catalog = buildCatalog("");

/** Паттерн 5×5: одна клетка прямо перед краем футпринта (dy=2). */
const POINT_BLANKET: AttackPattern = {
  size: 5,
  damage: 5,
  rows: ["....", "....", "....", "....", "..#.."],
};

class SpyBrain implements Brain {
  decideCalls = 0;
  next: Action | null = null;
  lastCtx: BrainContext | null = null;
  decide(ctx: BrainContext): Action | null {
    this.decideCalls += 1;
    this.lastCtx = ctx;
    return this.next;
  }
}

describe("TurnSystem", () => {
  it("действие ГГ применяется, ИИ отвечает один раз", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog);
    const ai = new Character("ai", 14, 10, params, catalog);
    world.add(hero);
    world.add(ai);

    const brain = new SpyBrain();
    brain.next = { kind: "step", dcol: 0, drow: 1 };
    const system = new TurnSystem(world, [hero, ai], new Map([[ai, brain]]), () => undefined);

    system.playerActed({ kind: "step", dcol: 1, drow: 0 }, hero);

    expect(hero.col).toBe(11);
    expect(brain.decideCalls).toBe(1);
    expect(brain.lastCtx?.target).toBe(hero);
    expect(ai.row).toBe(11);
  });

  it("атака бьёт по клеткам паттерна и убивает", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog);
    // центр ГГ (11,11); front-клетка паттерна (dy=2) = (11,9)
    const target = new Character("target", 11, 9, params, catalog);
    world.add(hero);
    world.add(target);

    let deaths = 0;
    const system = new TurnSystem(
      world,
      [hero, target],
      new Map(),
      () => POINT_BLANKET,
      { onDeath: () => (deaths += 1) },
    );

    // front: клетка (10,11) — ровно под паттерном; hp 20, урон 5 → жив
    system.playerActed({ kind: "attack", pattern: POINT_BLANKET }, hero);
    expect(target.stats.hp).toBe(15);
    expect(deaths).toBe(0);

    // добиваем
    target.takeDamage(5);
    target.takeDamage(5);
    // теперь hp 5 → следующий удар убивает
    system.playerActed({ kind: "attack", pattern: POINT_BLANKET }, hero);
    expect(target.alive).toBe(false);
    expect(deaths).toBe(1);
    // мёртвый снят с мира: клетка свободна
    expect(world.canStand(target.col, target.row)).toBe(true);
  });

  it("wait ничего не меняет", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 5, 5, params, catalog);
    world.add(hero);
    const system = new TurnSystem(world, [hero], new Map(), () => undefined);
    system.playerActed({ kind: "wait" }, hero);
    expect(hero.col).toBe(5);
    expect(hero.row).toBe(5);
  });
});
