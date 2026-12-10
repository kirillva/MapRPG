import { describe, expect, it } from "vitest";
import { WORLD_SIZE } from "../../config";
import { Character } from "./character";
import { CharacterWorld } from "./characterWorld";
import { buildCatalog } from "../../characters/items";
import type { CharacterParams } from "../../characters/params";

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

describe("CharacterWorld", () => {
  it("футпринт 3×3 непроходим: чужая зона блокирует шаг", () => {
    const world = new CharacterWorld();
    const a = new Character("a", 10, 10, params, catalog, "blue"); // зона 10..12
    const b = new Character("b", 14, 10, params, catalog, "blue"); // зона 14..16
    world.add(a);
    world.add(b);

    expect(world.canStand(17, 10)).toBe(true); // свободна
    expect(world.canStand(12, 10)).toBe(false); // зона 12..14 задевает b (14)

    expect(world.tryStep(a, 1, 0)).toBe(true); // a → (11,10): зона 11..13 свободна
    // старая зона освобождена: шлейфа нет
    expect(world.isOccupied(10, 10)).toBe(false); // была только в старой зоне
    expect(world.isOccupied(11, 10)).toBe(true); // теперь в новой зоне a
    expect(world.tryStep(a, 1, 0)).toBe(false); // (12,10) задевает зону b
    expect(world.tryStep(b, -1, 0)).toBe(false); // (13,10) задевает зону a
    expect(b.col).toBe(14);
  });

  it("два персонажа не делят клетки: зоны не пересекаются", () => {
    const world = new CharacterWorld();
    const a = new Character("a", 5, 5, params, catalog, "blue");
    const b = new Character("b", 6, 5, params, catalog, "blue"); // зоны 5..7 и 6..8 пересекаются
    world.add(a);
    expect(world.canStand(6, 5)).toBe(false);
    expect(world.tryStep(b, 0, 0)).toBe(false);
  });

  it("за границы мира шаг не проходит", () => {
    const world = new CharacterWorld();
    const a = new Character("a", 0, 0, params, catalog, "blue");
    world.add(a);
    expect(world.tryStep(a, -1, 0)).toBe(false);
    expect(world.tryStep(a, 0, -1)).toBe(false);
    expect(world.canStand(WORLD_SIZE - 1, 0)).toBe(false);
  });

  it("MapSource блокирует шаг: футпринт не входит в заблокированную клетку", () => {
    // «вода»: row >= 15 непроходимы
    const water = { isBlocked: (_col: number, row: number): boolean => row >= 15 };
    const world = new CharacterWorld(water);
    const a = new Character("a", 5, 12, params, catalog, "blue"); // зона rows 12..14
    world.add(a);

    expect(world.canStand(20, 12)).toBe(true); // свободно и не заблокировано
    expect(world.canStand(20, 13)).toBe(false); // футпринт дотягивается до row 15
    expect(world.tryStep(a, 0, 1)).toBe(false);
    expect(a.row).toBe(12);
    expect(world.tryStep(a, 0, -1)).toBe(true); // от воды — свободно
    expect(a.row).toBe(11);
  });

  it("по умолчанию карта пустая: поведение как без препятствий", () => {
    const world = new CharacterWorld(); // без аргумента = EmptyMap
    const a = new Character("a", 5, 5, params, catalog, "blue");
    world.add(a);
    expect(world.tryStep(a, 0, 1)).toBe(true);
  });
});
