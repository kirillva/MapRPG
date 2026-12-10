import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { buildCatalog } from "../../characters/items";
import type { CharacterParams } from "../../characters/params";
import { createTestEngine } from "../../testUtils";
import { Character } from "./character";
import { FactionRings } from "./factionRings";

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

describe("FactionRings", () => {
  it("кольцо на персонажа: у основания, мёртвый скрыт", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    try {
      const blue = new Character("blue", 10, 10, params, catalog, "blue");
      const dead = new Character("dead", 50, 10, params, catalog, "green");
      const rings = new FactionRings(scene);
      rings.setEnabled(true);
      rings.sync([blue, dead], 1); // blend = 1: позиция сразу у цели

      const ring = rings.ringOf(blue)!;
      expect(ring.isVisible).toBe(true);
      // основание: центр нижней средней клетки (col+1.5, row+0.5)
      expect(ring.position.x).toBeCloseTo(11.5, 5);
      expect(ring.position.z).toBeCloseTo(10.5, 5);

      // персонаж умер: его кольцо скрывается
      dead.takeDamage(20);
      rings.sync([blue, dead], 1);
      expect(rings.ringOf(dead)!.isVisible).toBe(false);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });

  it("твин: кольцо догоняет персонажа тем же blend, что и спрайт", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    try {
      const blue = new Character("blue", 10, 10, params, catalog, "blue");
      const rings = new FactionRings(scene);
      rings.setEnabled(true);
      rings.sync([blue], 1);
      expect(rings.ringOf(blue)!.position.x).toBeCloseTo(11.5, 5);

      blue.col += 8; // рывок логики; меш твинится
      rings.sync([blue], 0.016); // blend = 0.016 * 18 = 0.288
      // 11.5 + 8 * 0.288 = 13.804 — промежуточная позиция, не скачок
      expect(rings.ringOf(blue)!.position.x).toBeCloseTo(13.804, 3);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });

  it("выключается флагом отладки", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    try {
      const blue = new Character("blue", 10, 10, params, catalog, "blue");
      const rings = new FactionRings(scene);
      rings.sync([blue], 1);
      expect(rings.visible).toBe(false);
      rings.setEnabled(true);
      rings.sync([blue], 1);
      expect(rings.ringOf(blue)!.isVisible).toBe(true);
      rings.setEnabled(false);
      expect(rings.ringOf(blue)!.isVisible).toBe(false);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});