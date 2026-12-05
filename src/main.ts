import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";
import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { followStep } from "./camera/topDownCamera";
import { TopDownCameraControls } from "./camera/topDownCameraControls";
import { ChunkManager } from "./chunks/chunkManager";
import { createDbChunkLoader } from "./chunks/chunkLoader";
import { CHUNK_MESH_PREFIX } from "./chunks/chunkMesh";
import {
  CAMERA_FOLLOW_RESPONSE,
  PAN_RESPONSE,
  PAN_SPEED,
  VIEW_HEIGHT,
  WORLD_SIZE,
} from "./config";
import { createHud } from "./debug/hud";
import { PerfMonitor, createPerfPanel, sceneGeometryBytes } from "./debug/perf";
import {
  PLAYER_FOOTPRINT,
  PLAYER_STEP_INTERVAL,
  Player,
  createPlayerMesh,
  createPlayerOutline,
  poseForStep,
  setPlayerPose,
  stepMeshPosition,
  stepVector,
  updatePlayerOutline,
  type PlayerPose,
} from "./game/player";
import { initMapDb } from "./map/mapDb";
import { SQL_WASM_URL } from "./map/wasmAsset";
import { createScene } from "./scene";
import { createDirectionPad, type Direction } from "./ui/dpad";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error("Canvas #renderCanvas not found");
}

const engine = new Engine(canvas, true);
const scene = createScene(engine);
// createScene всегда создаёт TargetCamera (ортографическая камера вида сверху)
const camera = scene.activeCamera as TargetCamera | null;
if (!camera) {
  throw new Error("Сцена без камеры");
}

// БД карты: WASM sql.js и файл map.db подхватываются при первом запросе чанка
initMapDb({ wasmUrl: SQL_WASM_URL });
const hud = createHud(document.body);
const perfPanel = createPerfPanel(document.body, {
  defaultOpen: new URLSearchParams(window.location.search).has("perf"),
});
const perf = new PerfMonitor();
const sceneInstrumentation = new SceneInstrumentation(scene);

const chunkManager = new ChunkManager({ scene, loadChunk: createDbChunkLoader() });

// ---- персонаж и управление ----
// старт по центру карты: центр футпринта (col + FOOTPRINT/2) попадает в центр клетки
const playerStart = WORLD_SIZE / 2 - Math.floor(PLAYER_FOOTPRINT / 2);
const player = new Player(playerStart, playerStart);
const playerMesh = createPlayerMesh(scene);
const playerOutline = createPlayerOutline(scene);
let outlineVisible = true;
let currentPose: PlayerPose = "front";
setPlayerPose(playerMesh, currentPose);

let followCamera = true;
let activeDirections: ReadonlySet<Direction> = new Set();
let stepCooldown = 0;

const controls = new TopDownCameraControls(camera, engine, {
  panSpeed: PAN_SPEED,
  response: PAN_RESPONSE,
  worldSize: WORLD_SIZE,
  viewHeight: VIEW_HEIGHT,
  onManualInput: () => setFollow(false),
});
controls.attach(scene);

const dpad = createDirectionPad(document.body, {
  onDirectionsChange: (dirs) => {
    activeDirections = dirs;
  },
  onToggleFollow: () => setFollow(!followCamera),
});

function setFollow(active: boolean): void {
  followCamera = active;
  controls.setEnabled(active);
  dpad.setFollowActive(active);
}
setFollow(true);

window.addEventListener("keydown", (event) => {
  if (event.code === "KeyP") {
    perfPanel.toggle();
  }
  if (event.code === "KeyO") {
    outlineVisible = !outlineVisible;
    playerOutline.isVisible = outlineVisible;
  }
});

engine.runRenderLoop(() => {
  perf.beginFrame();
  const dt = Math.min(0.1, engine.getDeltaTime() / 1000);

  // персонаж: пошаговое движение чётко по клеткам при зажатом направлении
  if (activeDirections.size > 0) {
    stepCooldown -= dt;
    if (stepCooldown <= 0) {
      const step = stepVector(activeDirections);
      if (step.dcol !== 0 || step.drow !== 0) {
        player.step(step.dcol, step.drow);
        currentPose = poseForStep(step.dcol, step.drow);
        setPlayerPose(playerMesh, currentPose);
      }
      stepCooldown = PLAYER_STEP_INTERVAL;
    }
  } else {
    // отпускание кнопки: следующий шаг — сразу при нажатии
    stepCooldown = 0;
  }
  // меш плавно догоняет целевую клетку (твин клетки-в-клетку)
  stepMeshPosition(playerMesh, player.col, player.row, dt);
  // отладочный контур стоит логически: видно, пересекает ли спрайт границы
  updatePlayerOutline(playerOutline, player.col, player.row);

  perf.beginPhase("manager");
  if (followCamera) {
    camera.position.x = followStep(camera.position.x, player.centerX, dt, CAMERA_FOLLOW_RESPONSE);
    camera.position.z = followStep(camera.position.z, player.centerZ, dt, CAMERA_FOLLOW_RESPONSE);
  }
  chunkManager.update(camera.position.x, camera.position.z);
  perf.endPhase("manager");

  perf.beginPhase("render");
  scene.render();
  perf.endPhase("render");

  perf.beginPhase("hud");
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
  perf.endPhase("hud");

  perf.endFrame();
});

window.addEventListener("resize", () => {
  engine.resize();
});

// отладочный хук для e2e-проверок и консоли браузера
(window as unknown as { __mapmove?: unknown }).__mapmove = {
  player,
  camera,
  chunkManager,
  get pose(): PlayerPose {
    return currentPose;
  },
};