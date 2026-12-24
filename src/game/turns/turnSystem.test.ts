import { describe, expect, it } from "vitest";
import { Character } from "../character/character";
import { CharacterWorld } from "../character/characterWorld";
import { buildCatalog } from "../../characters/items";
import type { CharacterParams } from "../../characters/params";
import { SWORD_PATTERN } from "../combat/attackPattern";
import type { AttackPattern } from "../combat/attackPattern";
import { TurnSystem } from "./turnSystem";
import { WorldState } from "../state";
import { DEFAULT_RULES } from "../rules";
import type { Action } from "./action";
import type { Brain, BrainContext } from "./brain";
import { WanderBrain } from "../character/ai/wanderBrain";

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

/** Паттерн 5×5: точка взгляда в центре маски, цифра силы 5 (урон × 1.5)
 *  через один шаг от неё — соседняя клетка за краем футпринта. */
const POINT_BLANKET: AttackPattern = {
  size: 5,
  damage: 5,
  rows: ["00000", "00000", "00@00", "00500", "00000"],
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

describe("WanderBrain", () => {
  const aiParams: CharacterParams = {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "none",
    skin: "#e8b48c",
    hairColor: "#7a5230",
    hairStyle: "short",
    headwear: "none",
    weapon: "sword",
    shield: "none",
  };

  it("бьёт врага в радиусе, если оружие умеет атаковать", () => {
    const world = new CharacterWorld();
    const ai = new Character("ai", 10, 10, aiParams, catalog, "red");
    const enemy = new Character("enemy", 12, 12, aiParams, catalog, "blue");
    world.add(ai);
    world.add(enemy);
    const brain = new WanderBrain(12345);
    const ctx: BrainContext = {
      self: ai,
      target: enemy,
      world,
      attackPatternFor: () => POINT_BLANKET,
      allCharacters: () => world.all(),
    };

    const action = brain.decide(ctx);
    expect(action).not.toBeNull();
    expect(action!.kind).toBe("attack");
  });

  it("не бьёт своего", () => {
    const world = new CharacterWorld();
    const ai1 = new Character("ai1", 10, 10, aiParams, catalog, "green");
    const ai2 = new Character("ai2", 12, 12, aiParams, catalog, "green");
    world.add(ai1);
    world.add(ai2);
    const brain = new WanderBrain(12345);
    const ctx: BrainContext = {
      self: ai1,
      target: ai2,
      world,
      attackPatternFor: () => POINT_BLANKET,
      allCharacters: () => world.all(),
    };

    // каждый ход — шаг, но не attack (свой — faction та же)
    const action = brain.decide(ctx);
    expect(action.kind).toBe("step");
  });

  it("действует каждый ход: никогда не пропускает и не ждёт", () => {
    const world = new CharacterWorld();
    const ai = new Character("ai", 10, 10, aiParams, catalog, "red");
    world.add(ai);
    const brain = new WanderBrain(12345);
    const ctx: BrainContext = {
      self: ai,
      target: ai,
      world,
      attackPatternFor: () => undefined,
      allCharacters: () => world.all(),
    };
    for (let turn = 0; turn < 30; turn++) {
      const action = brain.decide(ctx);
      expect(action).not.toBeNull();
      expect(action.kind).toBe("step");
    }
  });
});

describe("TurnSystem", () => {
  it("действие ГГ применяется, ИИ отвечает один раз", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog, "blue");
    const ai = new Character("ai", 14, 10, params, catalog, "red");
    world.add(hero);
    world.add(ai);

    const brain = new SpyBrain();
    brain.next = { kind: "step", dcol: 0, drow: 1 };
    const state = new WorldState();
    const system = new TurnSystem(world, [hero, ai], new Map([[ai, brain]]), () => undefined, state);

    system.playerActed({ kind: "step", dcol: 1, drow: 0 }, hero);

    expect(hero.col).toBe(11);
    expect(brain.decideCalls).toBe(1);
    expect(brain.lastCtx?.target).toBe(hero);
    expect(ai.row).toBe(11);
    // тик = действие игрока; состояние анимации
    expect(state.tick).toBe(1);
    expect(hero.anim).toBe("walk");
  });

  it("атака бьёт по клеткам паттерна и убивает", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog, "blue");
    // центр ГГ (11,11); front-паттерн бьёт в (11,9) — клетка перед краем
    // футпринта; зоны 3×3 при этом пересекаются на 2 ряда (учёт владельцев)
    const target = new Character("target", 11, 9, params, catalog, "red");
    world.add(hero);
    world.add(target);

    let deaths = 0;
    const state = new WorldState();
    const system = new TurnSystem(
      world,
      [hero, target],
      new Map(),
      () => POINT_BLANKET,
      state,
      DEFAULT_RULES,
      { onDeath: () => (deaths += 1) },
    );

    // front: клетка перед футпринтом; hp 20, урон 5×1.5 = 7.5 → жив
    system.playerActed({ kind: "attack", pattern: POINT_BLANKET }, hero);
    expect(target.stats.hp).toBe(12.5);
    expect(deaths).toBe(0);
    // подсветка атаки живёт в тиках: видна на текущем, гаснет на следующем
    expect(state.activeEffects().length).toBe(1);
    expect(hero.anim).toBe("attack");

    system.playerActed({ kind: "wait" }, hero);
    expect(state.tick).toBe(2);
    expect(state.activeEffects().length).toBe(0);
    expect(hero.anim).toBe("idle");

    // добиваем: hp 12.5 - 5 - 5 = 2.5 → следующий удар (7.5) убивает
    target.takeDamage(5);
    target.takeDamage(5);
    system.playerActed({ kind: "attack", pattern: POINT_BLANKET }, hero);
    expect(target.alive).toBe(false);
    expect(deaths).toBe(1);
    // мёртвый снят с мира: эксклюзивные клетки его зоны свободны, а
    // общие с зоной ГГ остаются занятыми (учёт владельцев не стёр их)
    expect(world.isOccupied(13, 9)).toBe(false);
    expect(world.isOccupied(11, 10)).toBe(true);
  });

  it("попадание по футпринту: цель, чья зона задета паттерном, получает урон", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog, "blue");
    // POINT_BLANKET при front бьёт клетку (11,10)+(0,-1) = (11,9); цель стоит
    // так, что её зона 3×3 (9..11 × 7..9) накрывает эту клетку, а якорь — нет
    const target = new Character("target", 9, 7, params, catalog, "red");
    world.add(hero);
    world.add(target);

    const system = new TurnSystem(world, [hero, target], new Map(), () => undefined, new WorldState());
    system.playerActed({ kind: "attack", pattern: POINT_BLANKET }, hero);

    expect(target.stats.hp).toBe(12.5); // 20 - 7.5
    expect(hero.stats.hp).toBe(20); // сам себя не бьёт
  });

  it("цель ловит одно попадание — сильнейшую задётую клетку, не сумму", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog, "blue");
    // меч: точка взгляда (11,10), ряды 9/8 (цифра 3 → 3.9) и 7 (цифра 2 → 3.6);
    // цель (10,6): зона 10..12 × 6..8 накрывает ряды 7 и 8 → урон 3.9
    const target = new Character("target", 10, 6, params, catalog, "red");
    world.add(hero);
    world.add(target);

    const system = new TurnSystem(world, [hero, target], new Map(), () => undefined, new WorldState());
    system.playerActed({ kind: "attack", pattern: SWORD_PATTERN }, hero);

    expect(target.stats.hp).toBeCloseTo(20 - 3.9, 5);
  });

  it("заблокированный шаг: позиция та же, взгляд повёрнут в сторону попытки", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog, "blue");
    hero.pose = "back";
    // чужая зона накрывает front-шаг ГГ: new zone ГГ (8..10) ∩ zone npc (10..12)
    const npc = new Character("npc", 10, 11, params, catalog, "red");
    world.add(hero);
    world.add(npc);

    const system = new TurnSystem(world, [hero], new Map(), () => undefined, new WorldState());
    system.playerActed({ kind: "step", dcol: 0, drow: -1 }, hero);

    expect(hero.row).toBe(10); // шаг заблокирован
    expect(hero.pose).toBe("front"); // но взгляд повернулся
  });

  it("wait ничего не меняет", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 5, 5, params, catalog, "blue");
    world.add(hero);
    const system = new TurnSystem(world, [hero], new Map(), () => undefined, new WorldState());
    system.playerActed({ kind: "wait" }, hero);
    expect(hero.col).toBe(5);
    expect(hero.row).toBe(5);
  });

  it("FF off: blue не бьёт союзную green", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog, "blue");
    const ally = new Character("ally", 11, 9, params, catalog, "green");
    world.add(hero);
    world.add(ally);

    const system = new TurnSystem(world, [hero, ally], new Map(), () => undefined, new WorldState());
    system.playerActed({ kind: "attack", pattern: POINT_BLANKET }, hero);

    expect(ally.stats.hp).toBe(20); // союзник неуязвим при FF off
  });

  it("FF on: blue бьёт союзную green", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog, "blue");
    const ally = new Character("ally", 11, 9, params, catalog, "green");
    world.add(hero);
    world.add(ally);

    const system = new TurnSystem(
      world,
      [hero, ally],
      new Map(),
      () => undefined,
      new WorldState(),
      { friendlyFire: true },
    );
    system.playerActed({ kind: "attack", pattern: POINT_BLANKET }, hero);

    expect(ally.stats.hp).toBe(12.5); // 20 - 7.5
  });
});
