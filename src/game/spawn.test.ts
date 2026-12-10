import { describe, expect, it } from "vitest";
import { buildCatalog } from "../characters/items";
import { spawnAgents, type SpawnSpec } from "./spawn";

const catalog = buildCatalog("");

const spec = (over: Partial<SpawnSpec> = {}): SpawnSpec => ({
  seed: 42,
  count: 20,
  redRatio: 0.7,
  origin: { col: 100, row: 100 },
  grid: 7,
  step: 8,
  exclude: { col: 100, row: 100 },
  ...over,
});

const roster = (s: SpawnSpec) =>
  spawnAgents(s, catalog).map((x) => [x.character.col, x.character.row, x.character.faction]);

describe("spawn", () => {
  it("детерминирован: один spec → те же позиции и стороны", () => {
    expect(roster(spec())).toEqual(roster(spec()));
  });

  it("смесь сторон: redRatio=1 → все red, 0 → все green", () => {
    const allRed = spawnAgents(spec({ redRatio: 1, count: 10 }), catalog);
    expect(allRed.every((s) => s.character.faction === "red")).toBe(true);
    const allGreen = spawnAgents(spec({ redRatio: 0, count: 10 }), catalog);
    expect(allGreen.every((s) => s.character.faction === "green")).toBe(true);
  });

  it("исключаемая клетка не занята", () => {
    const out = spawnAgents(spec({ count: 5 }), catalog);
    expect(out.length).toBe(5);
    expect(out.some((s) => s.character.col === 100 && s.character.row === 100)).toBe(false);
  });

  it("пропорция смеси близка к 70/30", () => {
    const out = spawnAgents(spec({ count: 100, grid: 11 }), catalog);
    const red = out.filter((s) => s.character.faction === "red").length;
    expect(red).toBeGreaterThan(50);
    expect(red).toBeLessThan(90);
    expect(out.length).toBe(100);
  });
});