import { Camera } from "@babylonjs/core/Cameras/camera";
import "@babylonjs/core/Culling/ray";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import type { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { createTestEngine } from "../testUtils";
import { applyOrthoBounds, computeOrthoBounds, createTopDownCamera, followStep, worldPerPixel } from "./topDownCamera";

const VIEW_HEIGHT = 60;
const START = { startX: 500, startZ: 500, height: 100 };

function withTestScene(run: (engine: NullEngine, scene: Scene) => void): void {
  const engine = createTestEngine();
  const scene = new Scene(engine);
  try {
    run(engine, scene);
  } finally {
    scene.dispose();
    engine.dispose();
  }
}

describe("computeOrthoBounds", () => {
  it("делит viewHeight поровну и масштабирует ширину по aspect", () => {
    expect(computeOrthoBounds(60, 2)).toEqual({ left: -60, right: 60, top: 30, bottom: -30 });
  });

  it("при aspect 1 ширина равна высоте", () => {
    expect(computeOrthoBounds(60, 1)).toEqual({ left: -30, right: 30, top: 30, bottom: -30 });
  });
});

describe("createTopDownCamera", () => {
  it("создаёт ортографическую камеру, смотрящую строго вниз", () => {
    withTestScene((_engine, scene) => {
      const camera = createTopDownCamera(scene, { ...START, viewHeight: VIEW_HEIGHT });

      expect(camera.mode).toBe(Camera.ORTHOGRAPHIC_CAMERA);
      expect(camera.position.x).toBe(START.startX);
      expect(camera.position.y).toBe(START.height);
      expect(camera.position.z).toBe(START.startZ);
      expect(camera.rotation.x).toBeCloseTo(Math.PI / 2);

      scene.render();
      const forward = camera.getForwardRay().direction;
      expect(forward.x).toBeCloseTo(0, 6);
      expect(forward.y).toBeCloseTo(-1, 6);
      expect(forward.z).toBeCloseTo(0, 6);
    });
  });

  it("выставляет ортографические границы по размеру вьюпорта", () => {
    withTestScene((_engine, scene) => {
      const camera = createTopDownCamera(scene, { ...START, viewHeight: VIEW_HEIGHT });
      // NullEngine: 800×400 → aspect 2 → halfWidth = 30 · 2 = 60
      expect(camera.orthoLeft).toBe(-60);
      expect(camera.orthoRight).toBe(60);
      expect(camera.orthoTop).toBe(30);
      expect(camera.orthoBottom).toBe(-30);
    });
  });

  it("ориентирует экран так: мир +Z — вверх, мир +X — вправо", () => {
    withTestScene((_engine, scene) => {
      const camera = createTopDownCamera(scene, { ...START, viewHeight: VIEW_HEIGHT });
      scene.render();

      const transform = scene.getTransformMatrix();
      const center = Vector3.TransformCoordinates(camera.position.clone(), transform);
      const north = Vector3.TransformCoordinates(camera.position.add(new Vector3(0, 0, 10)), transform);
      const east = Vector3.TransformCoordinates(camera.position.add(new Vector3(10, 0, 0)), transform);

      // NDC: y вверх, x вправо
      expect(north.y).toBeGreaterThan(center.y);
      expect(east.x).toBeGreaterThan(center.x);
    });
  });

  it("обновляет границы с учётом нового aspect вьюпорта", () => {
    withTestScene((_engine, scene) => {
      const camera = createTopDownCamera(scene, { ...START, viewHeight: VIEW_HEIGHT });
      // applyOrthoBounds читает только размеры вьюпорта — подставляем заглушку
      const stubEngine = {
        getRenderWidth: () => 1600,
        getRenderHeight: () => 400,
      } as unknown as AbstractEngine;
      applyOrthoBounds(camera, stubEngine, VIEW_HEIGHT); // aspect 4 → halfWidth = 30 · 4

      expect(camera.orthoLeft).toBe(-120);
      expect(camera.orthoRight).toBe(120);
      expect(camera.orthoTop).toBe(30);
      expect(camera.orthoBottom).toBe(-30);
    });
  });
});

describe("worldPerPixel", () => {
  it("считает единицы мира на пиксель", () => {
    withTestScene((engine, scene) => {
      const camera = createTopDownCamera(scene, { startX: 0, startZ: 0, height: 100, viewHeight: VIEW_HEIGHT });
      // 60 единиц мира на 400 пикселей высоты
      expect(worldPerPixel(camera, engine, VIEW_HEIGHT)).toBeCloseTo(0.15);
    });
  });
});

describe("followStep", () => {
  it("приближается к цели экспоненциально", () => {
    // dt * response = 0.5 → половина расстояния
    expect(followStep(0, 10, 0.1, 5)).toBeCloseTo(5);
    expect(followStep(5, 10, 0.1, 5)).toBeCloseTo(7.5);
  });

  it("в цели стоит и не перелетает", () => {
    expect(followStep(10, 10, 0.1, 5)).toBeCloseTo(10);
    // blend зажимается единицей: за один большой шаг — ровно в цель
    expect(followStep(0, 10, 1, 5)).toBeCloseTo(10);
  });

  it("сходится к цели серией шагов", () => {
    let value = 0;
    for (let i = 0; i < 120; i++) {
      value = followStep(value, 42, 1 / 60, 5);
    }
    expect(value).toBeCloseTo(42, 1);
  });
});