import { describe, expect, it } from "vitest";
import { canDamage, DEFAULT_RULES, type GameRules } from "./rules";

describe("rules / canDamage", () => {
  it("FF off: врагов бьём, союзников и себя нет", () => {
    const rules: GameRules = { ...DEFAULT_RULES }; // friendlyFire: false
    expect(canDamage(rules, "blue", "red")).toBe(true);
    expect(canDamage(rules, "red", "blue")).toBe(true);
    expect(canDamage(rules, "red", "green")).toBe(true);
    expect(canDamage(rules, "blue", "green")).toBe(false);
    expect(canDamage(rules, "blue", "blue")).toBe(false);
  });

  it("FF on: удар проходит по всем, включая союзников", () => {
    const rules: GameRules = { friendlyFire: true };
    expect(canDamage(rules, "blue", "red")).toBe(true);
    expect(canDamage(rules, "blue", "green")).toBe(true);
    expect(canDamage(rules, "blue", "blue")).toBe(true);
  });

  it("DEFAULT_RULES не мутируется вызовами", () => {
    expect(DEFAULT_RULES.friendlyFire).toBe(false);
  });
});