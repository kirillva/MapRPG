import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";
import { Engine } from "@babylonjs/core/Engines/engine";
import { ChunkManager } from "./chunks/chunkManager";
import { createDbChunkLoader } from "./chunks/chunkLoader";
import { CHUNK_MESH_PREFIX } from "./chunks/chunkMesh";
import { createHud } from "./debug/hud";
import { PerfMonitor, createPerfPanel, sceneGeometryBytes } from "./debug/perf";
import { initMapDb } from "./map/mapDb";
import { SQL_WASM_URL } from "./map/wasmAsset";
import { createScene } from "./scene";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error("Canvas #renderCanvas not found");
}

const engine = new Engine(canvas, true);
const scene = createScene(engine);

// БД карты: WASM sql.js и файл map.db подхватываются при первом запросе чанка
initMapDb({ wasmUrl: SQL_WASM_URL });
const hud = createHud(document.body);
const perfPanel = createPerfPanel(document.body, {
  defaultOpen: new URLSearchParams(window.location.search).has("perf"),
});
const perf = new PerfMonitor();
const sceneInstrumentation = new SceneInstrumentation(scene);

const chunkManager = new ChunkManager({ scene, loadChunk: createDbChunkLoader() });

window.addEventListener("keydown", (event) => {
  if (event.code === "KeyP") {
    perfPanel.toggle();
  }
});

engine.runRenderLoop(() => {
  perf.beginFrame();

  perf.beginPhase("manager");
  const camera = scene.activeCamera;
  if (camera) {
    chunkManager.update(camera.position.x, camera.position.z);
  }
  perf.endPhase("manager");

  perf.beginPhase("render");
  scene.render();
  perf.endPhase("render");

  perf.beginPhase("hud");
  if (camera) {
    hud.update(camera.position.x, camera.position.z, chunkManager.activeCount);
    const stats = perf.getStats();
    perfPanel.update(stats, {
      drawCalls: sceneInstrumentation.drawCallsCounter.current,
      activeMeshes: scene.getActiveMeshes().length,
      geomBytes: sceneGeometryBytes(scene, (mesh) => mesh.name.startsWith(CHUNK_MESH_PREFIX)),
      heapUsedBytes: stats.heapUsedBytes,
      chunksActive: chunkManager.activeCount,
      chunksPending: chunkManager.pendingCount,
      load: chunkManager.lastLoad,
    });
  }
  perf.endPhase("hud");

  perf.endFrame();
});

window.addEventListener("resize", () => {
  engine.resize();
});