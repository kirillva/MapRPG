import type { Engine } from "@babylonjs/core/Engines/engine";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Scene } from "@babylonjs/core/scene";
import { createTopDownCamera } from "./camera/topDownCamera";
import { TopDownCameraControls } from "./camera/topDownCameraControls";
import { CAMERA_HEIGHT, PAN_RESPONSE, PAN_SPEED, VIEW_HEIGHT, WORLD_SIZE } from "./config";
import { createDebugGrid } from "./debug/grid";
import { createGround } from "./world/ground";

/**
 * Создаёт сцену для данного движка.
 * Этап 2: плоская поверхность, ортографическая камера вида сверху,
 * управление перетаскиванием мыши и стрелками.
 * Отладочная сетка чанков — временная мера до этапа 5.
 */
export function createScene(engine: Engine): Scene {
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromHexString("#101418ff");

  createGround(scene);
  createDebugGrid(scene);

  const camera = createTopDownCamera(scene, {
    startX: WORLD_SIZE / 2,
    startZ: WORLD_SIZE / 2,
    height: CAMERA_HEIGHT,
    viewHeight: VIEW_HEIGHT,
  });

  const controls = new TopDownCameraControls(camera, engine, {
    panSpeed: PAN_SPEED,
    response: PAN_RESPONSE,
    worldSize: WORLD_SIZE,
    viewHeight: VIEW_HEIGHT,
  });
  controls.attach(scene);

  return scene;
}