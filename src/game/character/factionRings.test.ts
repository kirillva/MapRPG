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
  it("кольцо на сторону: вершины по мешам сторон", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    try {
      const blue = new Character("blue", 10, 10, params, catalog, "blue");
      const red = new Character("red", 30, 10, params, catalog, "red");
      const dead = new Character("dead", 50, 10, params, catalog, "green");
      dead.takeDamage(20);
      const rings = new FactionRings(scene);
      rings.update([blue, red, dead]);

      // два живых: по кольцу на сторону; зелёных нет (мёртвый пропущен)
      expect(rings.meshOf("blue")!.getTotalVertices()).toBeGreaterThan(0);
      expect(rings.meshOf("red")!.getTotalVertices()).toBeGreaterThan(0);
      expect(rings.meshOf("green")!.getTotalVertices()).toBe(0);
      // кольца одинаковой структуры: сегменты × квады
      expect(rings.meshOf("blue")!.getTotalVertices()).toBe(
        rings.meshOf("red")!.getTotalVertices(),
      );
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
      rings.update([blue]);
      expect(rings.visible).toBe(false);
      rings.setEnabled(true);
      expect(rings.meshOf("blue")!.isVisible).toBe(true);
      rings.setEnabled(false);
      expect(rings.meshOf("blue")!.isVisible).toBe(false);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});