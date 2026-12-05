import { Engine } from "@babylonjs/core/Engines/engine";
import { ChunkManager } from "./chunks/chunkManager";
import { createFetchChunkLoader } from "./chunks/chunkLoader";
import { createHud } from "./debug/hud";
import { createScene } from "./scene";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error("Canvas #renderCanvas not found");
}

const engine = new Engine(canvas, true);
const scene = createScene(engine);
const hud = createHud(document.body);
const chunkManager = new ChunkManager({ scene, loadChunk: createFetchChunkLoader() });

engine.runRenderLoop(() => {
  const camera = scene.activeCamera;
  if (camera) {
    // До рендера: новые чанки попадают в кадр в этом же кадре
    chunkManager.update(camera.position.x, camera.position.z);
  }
  scene.render();
  if (camera) {
    hud.update(camera.position.x, camera.position.z, chunkManager.activeCount);
  }
});

window.addEventListener("resize", () => {
  engine.resize();
});