import { describe, expect, it } from "vitest";
import { Character } from "../character/character";
import { CharacterWorld } from "../character/characterWorld";
import { buildCatalog } from "../../characters/items";
import type { CharacterParams } from "../../characters/params";
import type { AttackPattern } from "../combat/attackPattern";
import { TurnSystem } from "./turnSystem";
import { WorldState } from "../state";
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

describe("TurnSystem", () => {
  it("действие ГГ применяется, ИИ отвечает один раз", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog);
    const ai = new Character("ai", 14, 10, params, catalog);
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
    const hero = new Character("hero", 10, 10, params, catalog);
    // центр ГГ (11,11); front-паттерн бьёт в (11,9) — клетка перед краем
    // футпринта; зоны 3×3 при этом пересекаются на 2 ряда (учёт владельцев)
    const target = new Character("target", 11, 9, params, catalog);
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

  it("заблокированный шаг: позиция та же, взгляд повёрнут в сторону попытки", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 10, 10, params, catalog);
    hero.pose = "back";
    // чужая зона накрывает front-шаг ГГ: new zone ГГ (8..10) ∩ zone npc (10..12)
    const npc = new Character("npc", 10, 11, params, catalog);
    world.add(hero);
    world.add(npc);

    const system = new TurnSystem(world, [hero], new Map(), () => undefined, new WorldState());
    system.playerActed({ kind: "step", dcol: 0, drow: -1 }, hero);

    expect(hero.row).toBe(10); // шаг заблокирован
    expect(hero.pose).toBe("front"); // но взгляд повернулся
  });

  it("wait ничего не меняет", () => {
    const world = new CharacterWorld();
    const hero = new Character("hero", 5, 5, params, catalog);
    world.add(hero);
    const system = new TurnSystem(world, [hero], new Map(), () => undefined, new WorldState());
    system.playerActed({ kind: "wait" }, hero);
    expect(hero.col).toBe(5);
    expect(hero.row).toBe(5);
  });
});
