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

  it("кольцо вокруг основания: центр — нижняя средняя клетка футпринта", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    try {
      const blue = new Character("blue", 10, 10, params, catalog, "blue");
      const rings = new FactionRings(scene);
      rings.update([blue]);
      const pos = rings.meshOf("blue")!.getVerticesData("position")!;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < pos.length; i += 3) {
        minX = Math.min(minX, pos[i]);
        maxX = Math.max(maxX, pos[i]);
        minZ = Math.min(minZ, pos[i + 2]);
        maxZ = Math.max(maxZ, pos[i + 2]);
      }
      // центр кольца = (col+1.5, row+0.5) = (11.5, 10.5) — центр нижней
      // средней клетки футпринта 10..12 × 10..12
      expect((minX + maxX) / 2).toBeCloseTo(11.5, 5);
      expect((minZ + maxZ) / 2).toBeCloseTo(10.5, 5);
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