import { Color3 } from "@babylonjs/core/Maths/math.color";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { GROUND_COLOR, WORLD_SIZE } from "../config";
import { GROUND_NAME, createGround } from "./ground";

function withScene(run: (scene: Scene) => void): void {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  try {
    run(scene);
  } finally {
    scene.dispose();
    engine.dispose();
  }
}

describe("createGround", () => {
  it("создаёт плоский квад размера мира, отцентрованный по миру", () => {
    withScene((scene) => {
      const ground = createGround(scene);

      expect(ground.name).toBe(GROUND_NAME);
      expect(ground.getTotalVertices()).toBe(4);
      expect(ground.position.x).toBe(WORLD_SIZE / 2);
      expect(ground.position.y).toBe(0);
      expect(ground.position.z).toBe(WORLD_SIZE / 2);
      expect(ground.isPickable).toBe(false);

      // Локальные вершины квада: ±WORLD_SIZE/2 по X и Z → в мире [0, WORLD_SIZE]
      const positions = ground.getVerticesData("position");
      expect(positions).not.toBeNull();
      const xs: number[] = [];
      const zs: number[] = [];
      for (let i = 0; i < positions!.length; i += 3) {
        xs.push(positions![i]);
        zs.push(positions![i + 2]);
      }
      expect(Math.min(...xs)).toBe(-WORLD_SIZE / 2);
      expect(Math.max(...xs)).toBe(WORLD_SIZE / 2);
      expect(Math.min(...zs)).toBe(-WORLD_SIZE / 2);
      expect(Math.max(...zs)).toBe(WORLD_SIZE / 2);
    });
  });

  it("использует unlit-материал плоского цвета", () => {
    withScene((scene) => {
      const ground = createGround(scene);
      const material = ground.material as StandardMaterial;

      expect(material.disableLighting).toBe(true);
      expect(material.specularColor).toEqual(Color3.Black());

      const expected = Color3.FromHexString(GROUND_COLOR);
      expect(material.emissiveColor.r).toBeCloseTo(expected.r);
      expect(material.emissiveColor.g).toBeCloseTo(expected.g);
      expect(material.emissiveColor.b).toBeCloseTo(expected.b);
    });
  });
});