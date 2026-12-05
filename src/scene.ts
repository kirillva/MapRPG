import type { Engine } from "@babylonjs/core/Engines/engine";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Scene } from "@babylonjs/core/scene";
import { createTopDownCamera } from "./camera/topDownCamera";
import { CAMERA_HEIGHT, VIEW_HEIGHT, WORLD_SIZE } from "./config";
import { createDebugGrid } from "./debug/grid";
import { createGround } from "./world/ground";

/**
 * Создаёт сцену для данного движка: поверхность, отладочная сетка,
 * ортографическая камера вида сверху.
 * Управление камерой и игровая логика attaching'ятся снаружи (main.ts),
 * чтобы сцена оставалась чистой для тестов.
 */
export function createScene(engine: Engine): Scene {
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromHexString("#101418ff");

  createGround(scene);
  createDebugGrid(scene);

  createTopDownCamera(scene, {
    startX: WORLD_SIZE / 2,
    startZ: WORLD_SIZE / 2,
    height: CAMERA_HEIGHT,
    viewHeight: VIEW_HEIGHT,
  });

  return scene;
}