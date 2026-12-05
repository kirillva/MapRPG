import { Camera } from "@babylonjs/core/Cameras/camera";
import "@babylonjs/core/Culling/ray";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { describe, expect, it } from "vitest";
import { createScene } from "./scene";

function withScene(run: (engine: NullEngine, scene: import("@babylonjs/core/scene").Scene) => void): void {
  const engine = new NullEngine();
  const scene = createScene(engine);
  try {
    run(engine, scene);
  } finally {
    scene.dispose();
    engine.dispose();
  }
}

describe("createScene", () => {
  it("устанавливает цвет очистки", () => {
    withScene((_engine, scene) => {
      expect(scene.clearColor).toBeDefined();
      expect(scene.clearColor.a).toBe(1);
    });
  });

  it("создаёт сцену с активной ортографической камерой, смотрящей вниз", () => {
    withScene((_engine, scene) => {
      const camera = scene.activeCamera;
      expect(camera).toBeDefined();
      expect(camera!.mode).toBe(Camera.ORTHOGRAPHIC_CAMERA);

      scene.render();
      const forward = camera!.getForwardRay().direction;
      expect(forward.x).toBeCloseTo(0, 6);
      expect(forward.y).toBeCloseTo(-1, 6);
      expect(forward.z).toBeCloseTo(0, 6);
    });
  });

  it("создаёт плоскую поверхность и отладочную сетку", () => {
    withScene((_engine, scene) => {
      expect(scene.getMeshByName("ground")).toBeDefined();
      expect(scene.getMeshByName("debugGrid")).toBeDefined();
    });
  });

  it("рендерит кадр без ошибок", () => {
    withScene((_engine, scene) => {
      expect(() => scene.render()).not.toThrow();
    });
  });
});