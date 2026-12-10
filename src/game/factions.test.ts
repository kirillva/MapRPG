import { describe, expect, it } from "vitest";
import {
  FACTIONS,
  factionColor,
  isAllied,
  isEnemy,
  relation,
  type FactionId,
} from "./factions";

describe("factions", () => {
  it("реестр сторон содержит цвет и label", () => {
    for (const id of ["blue", "red", "green"] as const) {
      expect(FACTIONS[id].id).toBe(id);
      expect(FACTIONS[id].color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(FACTIONS[id].label.length).toBeGreaterThan(0);
    }
    expect(factionColor("blue")).toBe(FACTIONS.blue.color);
  });

  it("связи из примера: blue+green союзники, red враг обоих", () => {
    expect(isAllied("blue", "green")).toBe(true);
    expect(isEnemy("red", "blue")).toBe(true);
    expect(isEnemy("red", "green")).toBe(true);
    expect(isAllied("red", "blue")).toBe(false);
  });

  it("связи симметричны", () => {
    const ids: FactionId[] = ["blue", "red", "green"];
    for (const a of ids) {
      for (const b of ids) {
        expect(relation(a, b)).toBe(relation(b, a));
        expect(isAllied(a, b)).toBe(isAllied(b, a));
        expect(isEnemy(a, b)).toBe(isEnemy(b, a));
      }
    }
  });

  it("одна и та же сторона — ally", () => {
    expect(relation("blue", "blue")).toBe("ally");
    expect(isAllied("red", "red")).toBe(true);
    expect(isEnemy("green", "green")).toBe(false);
  });

  it("незаполненная пара — neutral (новая сторона не дрётся случайно)", () => {
    // условная сторона вне реестра: связи не заполнены → neutral
    expect(relation("blue" as FactionId, "gray" as FactionId)).toBe("neutral");
    expect(isEnemy("gray" as FactionId, "red" as FactionId)).toBe(false);
    expect(isAllied("gray" as FactionId, "blue" as FactionId)).toBe(false);
  });
});