import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { createTestEngine } from "../testUtils";
import { DynamicQuads } from "./dynamicQuads";

describe("DynamicQuads", () => {
  it("пишет квады в переиспользуемый буфер и не прячется фрустум-куллингом", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const quads = new DynamicQuads(scene, "debugQuads", 4);
    try {
      expect(quads.mesh.alwaysSelectAsActiveMesh).toBe(true);
      quads.begin();
      quads.add(1, 2, 3, 5);
      quads.add(10, 20, 11, 21);
      quads.commit(true);

      expect(quads.activeCount).toBe(2);
      expect(quads.mesh.isVisible).toBe(true);
      const pos = quads.mesh.getVerticesData("position")!;
      expect(Array.from(pos.slice(0, 12))).toEqual([1, 0, 2, 3, 0, 2, 3, 0, 5, 1, 0, 5]);

      // уменьшение числа квадов гасит хвост в вырожденные (не рисует старьё)
      quads.begin();
      quads.add(7, 8, 9, 10);
      quads.commit(true);
      expect(quads.activeCount).toBe(1);
      const pos2 = quads.mesh.getVerticesData("position")!;
      expect(pos2.slice(0, 12)).toEqual(new Float32Array([7, 0, 8, 9, 0, 8, 9, 0, 10, 7, 0, 10]));
      for (let i = 12; i < 24; i++) expect(pos2[i]).toBe(0);

      quads.setEnabled(false);
      expect(quads.mesh.isVisible).toBe(false);
      quads.setEnabled(true);
      expect(quads.mesh.isVisible).toBe(true);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});
