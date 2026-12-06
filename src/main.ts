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
  createPlayerOutline,
  updatePlayerOutline,
  type PlayerPose,
} from "./game/player";
import { GRID_NAME } from "./debug/grid";
import { debugFlags, setDebugEnabled } from "./debug/flags";
import { Character } from "./game/character/Character";
import { CharacterView } from "./game/character/CharacterView";
import { CharacterWorld } from "./game/character/CharacterWorld";
import { BlockedCellsDebug } from "./game/character/BlockedCellsDebug";
import { PlayerBrain } from "./game/character/PlayerBrain";
import { WanderBrain } from "./game/character/ai/WanderBrain";
import type { AIBrain } from "./game/character/ai/AIBrain";
import { randomCharacterParams } from "./characters/params";
import { mulberry32 } from "./map/generate";
import { currentCatalog, initCharacterRuntime, loadParams } from "./characters/runtime";
import { initMapDb } from "./map/mapDb";
import { SQL_WASM_URL } from "./map/wasmAsset";
import { createScene } from "./scene";
import { createDirectionPad } from "./ui/dpad";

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

// ---- персонажи и управление ----
// каталог предметов (цвета/stats) и растры поз — до первых текстур
await initCharacterRuntime();
const catalog = currentCatalog();

// старт по центру карты: центр футпринта (col + FOOTPRINT/2) попадает в центр клетки
const playerStart = WORLD_SIZE / 2 - Math.floor(PLAYER_FOOTPRINT / 2);
// ГГ — персонаж из сохранённых настроек редактора
const hero = new Character("hero", playerStart, playerStart, loadParams(), catalog);
const heroBrain = new PlayerBrain();
const heroView = new CharacterView(scene, hero, "player");
const playerOutline = createPlayerOutline(scene);

// отладка: подсветка занятых зон (единый флаг debugFlags, клавиша O)
const blockedDebug = new BlockedCellsDebug(scene);
const gridMesh = scene.getMeshByName(GRID_NAME);

function applyDebugFlags(): void {
  if (gridMesh) gridMesh.isVisible = debugFlags.enabled;
  playerOutline.isVisible = debugFlags.enabled;
  blockedDebug.setEnabled(debugFlags.enabled);
  if (debugFlags.enabled) blockedDebug.update(world, hero.col, hero.row, 18);
}

// мир занятости: зона футпринта персонажа непроходима для остальных
const world = new CharacterWorld();
world.add(hero);

// ИИ-персонажи: блуждание, случайная внешность (seeded).
// Спавн решёткой с шагом 8: зоны 3×3 не пересекаются и оставляют проходы,
// по которым может ходить игрок.
const AI_COUNT = 100;
const SPOT_STEP = 8;
const spots: { col: number; row: number }[] = [];
for (let gy = 0; gy < 11 && spots.length < AI_COUNT; gy++) {
  for (let gx = 0; gx < 11 && spots.length < AI_COUNT; gx++) {
    const col = playerStart + (gx - 5) * SPOT_STEP;
    const row = playerStart + (gy - 5) * SPOT_STEP;
    if (col === playerStart && row === playerStart) continue; // клетка ГГ
    spots.push({ col, row });
  }
}
const agents: { brain: AIBrain; view: CharacterView; character: Character }[] = [];
for (let i = 0; i < AI_COUNT; i++) {
  const rnd = mulberry32(5000 + i);
  const params = randomCharacterParams(rnd);
  const { col, row } = spots[i];
  const character = new Character(`ai${i}`, col, row, params, catalog);
  agents.push({
    brain: new WanderBrain(7000 + i),
    view: new CharacterView(scene, character, `ai${i}`),
    character,
  });
  world.add(character);
}
applyDebugFlags();

let followCamera = true;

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
    heroBrain.setDirections(dirs);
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
    setDebugEnabled(!debugFlags.enabled);
    applyDebugFlags();
  }
});

engine.runRenderLoop(() => {
  perf.beginFrame();
  const dt = Math.min(0.1, engine.getDeltaTime() / 1000);

  // мир «ждёт» игрока: ИИ делают ход только после действия ГГ;
  // views твинят меши и меняют позы каждый кадр
  const heroActed = heroBrain.update(world, hero, dt);
  if (heroActed) {
    for (const agent of agents) {
      agent.brain.takeTurn(world, agent.character);
    }
  }
  heroView.sync(hero, dt);
  for (const agent of agents) {
    agent.view.sync(agent.character, dt);
  }
  if (blockedDebug.visible) blockedDebug.update(world, hero.col, hero.row, 18);
  // отладочный контур стоит логически: видно, пересекает ли спрайт границы
  updatePlayerOutline(playerOutline, hero.col, hero.row);

  perf.beginPhase("manager");
  if (followCamera) {
    camera.position.x = followStep(camera.position.x, hero.centerX, dt, CAMERA_FOLLOW_RESPONSE);
    camera.position.z = followStep(camera.position.z, hero.centerZ, dt, CAMERA_FOLLOW_RESPONSE);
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
  hero,
  agents,
  heroBrain,
  world,
  camera,
  chunkManager,
  get pose(): PlayerPose {
    return hero.pose;
  },
};