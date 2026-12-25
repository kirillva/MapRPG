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
import { Character } from "./game/character/character";
import { CharacterView } from "./game/character/characterView";
import { CharacterBatch } from "./game/character/characterBatch";
import { CharacterWorld } from "./game/character/characterWorld";
import { BlockedCellsDebug } from "./game/character/blockedCellsDebug";
import { HealthBarDebug } from "./game/character/healthBarDebug";
import { FACING_BY_POSE, SWORD_PATTERN, type AttackPattern } from "./game/combat/attackPattern";
import { WorldState } from "./game/state";
import { DEFAULT_RULES } from "./game/rules";
import { BattleScene } from "./game/scene";
import { GameWorld } from "./game/world";
import { AttackDebugView } from "./game/combat/attackDebugView";
import { PlayerBrain } from "./game/character/playerBrain";
import { WanderBrain } from "./game/character/ai/wanderBrain";
import type { AIBrain } from "./game/character/ai/aiBrain";
import { TurnSystem } from "./game/turns/turnSystem";
import type { Brain } from "./game/turns/brain";
import { spawnPlacer } from "./game/spawn";
import { currentCatalog, initCharacterRuntime, loadParams } from "./characters/runtime";
import { loadCharacterAtlasManifest } from "./characters/atlasRuntime";
import { initMapDb } from "./map/mapDb";
import { SQL_WASM_URL } from "./map/wasmAsset";
import { createScene } from "./scene";
import { createDirectionPad, type Direction, type DirectionPad } from "./ui/dpad";
import { stepVector } from "./game/player";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error("Canvas #renderCanvas not found");
}

// Без MSAA и без рендера в физическом DPR: канвас в CSS-пикселях —
// полный экран земли при движении дешевле по fill/bandwidth (особенно на
// HiDPI/встройках). Сглаживание спрайтов даёт суперсэмпл-атлас + bilinear.
const engine = new Engine(canvas, false);
const scene = createScene(engine);
// createScene всегда создаёт TargetCamera (ортографическая камера вида сверху)
const camera = scene.activeCamera as TargetCamera | null;
if (!camera) {
  throw new Error("Сцена без камеры");
}

// БД карты: WASM sql.js и файл map.db подхватываются при первом запросе чанка
initMapDb({ wasmUrl: SQL_WASM_URL });
const hud = createHud(document.body);
// панель метрик открыта вместе с отладкой (debugFlags по умолчанию true)
const perfPanel = createPerfPanel(document.body, { defaultOpen: debugFlags.enabled });
const perf = new PerfMonitor();
const sceneInstrumentation = new SceneInstrumentation(scene);

const chunkManager = new ChunkManager({ scene, loadChunk: createDbChunkLoader() });

// ---- персонажи и управление ----
// каталог предметов (цвета/stats) и растры поз — до первых текстур
await initCharacterRuntime();
const catalog = currentCatalog();
const atlasManifest = await loadCharacterAtlasManifest();

// старт по центру карты: центр футпринта (col + FOOTPRINT/2) попадает в центр клетки
const playerStart = WORLD_SIZE / 2 - Math.floor(PLAYER_FOOTPRINT / 2);
// ГГ — персонаж из сохранённых настроек редактора
const hero = new Character("hero", playerStart, playerStart, loadParams(), catalog, "blue");
const heroBrain = new PlayerBrain();
const heroView = new CharacterView(hero, "player");
const playerOutline = createPlayerOutline(scene);

// отладка: подсветка занятых зон (единый флаг debugFlags, клавиша O)
const blockedDebug = new BlockedCellsDebug(scene);
const attackDebug = new AttackDebugView(scene);
// жёлтая клетка = направление взгляда ГГ (сверка ориентации паттерна)
const facingDebug = new AttackDebugView(scene, "#ffcc00", "facingDebug");
// шкалы здоровья над головой (отладка)
const healthBars = new HealthBarDebug(scene);
// кольца сторон под персонажами скрыты (не подключаем к рендеру)
// оверлеи перерисовываются только при изменении состояния (version),
// движении/смене позы (anyViewMoved) или переключении отладки — не в idle каждый кадр
let lastOverlayVersion = -1;
let overlayForceDirty = true;
let uiAccumulator = 0;
const gridMesh = scene.getMeshByName(GRID_NAME);

// паттерны атаки по оружию:sword — прямоугольник вперёд-влево
const ATTACK_PATTERNS: Partial<Record<string, AttackPattern>> = {
  sword: SWORD_PATTERN,
};

function applyDebugFlags(): void {
  if (gridMesh) gridMesh.isVisible = debugFlags.enabled;
  playerOutline.isVisible = debugFlags.enabled;
  blockedDebug.setEnabled(debugFlags.enabled);
  attackDebug.setEnabled(debugFlags.enabled);
  facingDebug.setEnabled(debugFlags.enabled);
  healthBars.setEnabled(debugFlags.enabled);
  overlayForceDirty = true;
  if (debugFlags.enabled) blockedDebug.update(roster, heroView.x, heroView.z, 18);
}

/** Удар текущим оружием: действие через TurnSystem; подсветка — из state. */
function attack(): void {
  const pattern = ATTACK_PATTERNS[hero.params.weapon];
  if (!pattern) return;
  game.act({ kind: "attack", pattern }, hero);
}

// мир занятости: зона футпринта персонажа непроходима для остальных
const world = new CharacterWorld();
world.add(hero);

// ИИ-персонажи: размещение — внешний хелпер (CharacterPlacer), ядро сцены
// не спавнит никого само. Решётка с шагом 8: зоны 3×3 не пересекаются и
// оставляют проходы, по которым может ходить игрок. Смесь сторон red/green.
const placer = spawnPlacer(
  {
    seed: 5000,
    count: 100,
    redRatio: 0.7,
    origin: { col: playerStart, row: playerStart },
    grid: 11,
    step: 8,
    exclude: { col: playerStart, row: playerStart },
  },
  catalog,
);
const agents: { brain: AIBrain; view: CharacterView; character: Character }[] = [];
for (const [i, spawned] of placer.place().entries()) {
  agents.push({
    brain: new WanderBrain(7000 + i),
    view: new CharacterView(spawned.character, `ai${i}`),
    character: spawned.character,
  });
  world.add(spawned.character);
}
const roster: { character: Character; view: CharacterView }[] = [
  { character: hero, view: heroView },
  ...agents.map((a) => ({ character: a.character, view: a.view })),
];
const rosterCharacters = roster.map((r) => r.character);
const views = new Map<Character, CharacterView>(roster.map((r) => [r.character, r.view]));
const visualPosition = (c: Character) => views.get(c)!;
const viewList = roster.map((r) => r.view);
const characterBatch = new CharacterBatch(scene, atlasManifest);
applyDebugFlags();

// TurnSystem: действие ГГ → ответы ИИ; смерть снимает с мира и прячет меш
const worldState = new WorldState();
const brains = new Map<Character, Brain>();
for (const agent of agents) brains.set(agent.character, agent.brain);
const turnSystem = new TurnSystem(
  world,
  [hero, ...agents.map((a) => a.character)],
  brains,
  (character) => ATTACK_PATTERNS[character.params.weapon],
  worldState,
  DEFAULT_RULES,
  {
    onDeath: (character) => {
      if (character === hero) heroView.hide();
      else agents.find((a) => a.character === character)?.view.hide();
    },
  },
);

// Мир: тонкий оркестратор над сценой (одна карта); правила и act() — через него
const battle = new BattleScene(world, turnSystem, worldState);
const game = new GameWorld(DEFAULT_RULES, battle);

let followCamera = true;
/** Упреждение камеры при следовании, клеток впереди. */
const FOLLOW_LEAD = 2.5;
/** Последнее направление движения: упреждение держится и на месте. */
let lastLead = { dcol: 0, drow: 0 };

// схемы управления: pc — WASD/стрелки (d-pad скрыт), mobile — d-pad;
// переопределение ?controls=pc|mobile
const controlsParam = new URLSearchParams(window.location.search).get("controls");
const controlScheme: "pc" | "mobile" =
  controlsParam === "pc" || controlsParam === "mobile"
    ? controlsParam
    : window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window
      ? "mobile"
      : "pc";

const controls = new TopDownCameraControls(camera, engine, {
  panSpeed: PAN_SPEED,
  response: PAN_RESPONSE,
  worldSize: WORLD_SIZE,
  viewHeight: VIEW_HEIGHT,
  onManualInput: () => setFollow(false),
  // стрелки отданы персонажу (pc); перетаскивание отключено пока
  keyboard: false,
  drag: false,
});
controls.attach(scene);

let dpad: DirectionPad | undefined;
if (controlScheme === "mobile") {
  dpad = createDirectionPad(document.body, {
    onDirectionsChange: (dirs) => {
      heroBrain.setDirections(dirs);
    },
    onToggleFollow: () => setFollow(!followCamera),
  });
}

function setFollow(active: boolean): void {
  followCamera = active;
  controls.setEnabled(active);
  dpad?.setFollowActive(active);
}
setFollow(true);

// клавиши персонажа (схема pc): WASD + стрелки
const KEY_DIRECTION: Readonly<Record<string, Direction>> = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};
const pressedDirections = new Set<Direction>();
const applyDirectionKeys = (): void => {
  heroBrain.setDirections(new Set(pressedDirections));
};

window.addEventListener("keydown", (event) => {
  if (controlScheme === "pc" && event.code in KEY_DIRECTION) {
    event.preventDefault(); // стрелки не прокручивают страницу (и при key-repeat)
    if (event.repeat) return; // удержание уже в pressedDirections
    const dir = KEY_DIRECTION[event.code];
    pressedDirections.add(dir);
    heroBrain.noteTap(dir); // tap внутри кадра не теряется
    applyDirectionKeys();
    return;
  }
  if (event.repeat) return;
  if (event.code === "KeyP") {
    perfPanel.toggle();
  }
  if (event.code === "KeyO") {
    setDebugEnabled(!debugFlags.enabled);
    applyDebugFlags();
    perfPanel.setVisible(debugFlags.enabled); // панель метрик — часть отладки
    lastOverlayVersion = -1; // перерисовать оверлеи при новом состоянии видимости
  }
  if (event.code === "KeyF") {
    setFollow(!followCamera);
  }
});

window.addEventListener("keyup", (event) => {
  if (event.code in KEY_DIRECTION) {
    pressedDirections.delete(KEY_DIRECTION[event.code]);
    applyDirectionKeys();
  }
});

// атака в capture-фазе: срабатывает раньше bubbling-слушателей и не
// зависит от их порядка/состояния
window.addEventListener(
  "keydown",
  (event) => {
    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) attack();
    }
  },
  true,
);

engine.runRenderLoop(() => {
  perf.beginFrame();
  const dt = Math.min(0.1, engine.getDeltaTime() / 1000);

  // мир «ждёт» игрока: действие ГГ → ответы ИИ через TurnSystem;
  // views ведут визуальную позицию/позу, батч собирает квады из атласа
  const heroAction = heroBrain.update(dt);
  if (heroAction) game.act(heroAction, hero);
  let anyViewMoved = heroView.sync(hero, dt);
  for (const agent of agents) {
    if (agent.view.sync(agent.character, dt)) anyViewMoved = true;
  }
  // состояние/поза изменились → эффекты атаки перерисовать один раз
  const versionChanged = worldState.version !== lastOverlayVersion;
  if (versionChanged) {
    lastOverlayVersion = worldState.version;
    if (attackDebug.visible) {
      attackDebug.update(worldState.activeEffects().flatMap((e) => e.cells));
    }
  }
  // позиционные подсветки/шкалы следует за твином спрайтов, но в idle
  // (ничего не движется/не менялось) геометрию не пересобираем каждый кадр
  if (overlayForceDirty || versionChanged || anyViewMoved) {
    overlayForceDirty = false;
    if (blockedDebug.visible) {
      blockedDebug.update(roster, heroView.x, heroView.z, 18);
    }
    if (facingDebug.visible) {
      const f = FACING_BY_POSE[hero.pose];
      // точка взгляда — передний ряд тела: центр (col+1, row+1) + 1 шаг;
      // она же начало координат паттерна (`@` в маске)
      facingDebug.update([
        {
          col: heroView.x + 1 + f.dcol,
          row: heroView.z + 1 + f.drow,
        },
      ]);
    }
    if (healthBars.visible) {
      healthBars.update(rosterCharacters, visualPosition);
    }
  }
  updatePlayerOutline(playerOutline, heroView.x, heroView.z);

  perf.beginPhase("manager");
  if (followCamera) {
    // упреждение по направлению движения; когда персонаж стоит — камера
    // остаётся на месте упреждения и не откатывается назад
    const lead = stepVector(heroBrain.directions);
    if (lead.dcol !== 0 || lead.drow !== 0) lastLead = lead;
    const targetX = heroView.x + PLAYER_FOOTPRINT / 2 + lastLead.dcol * FOLLOW_LEAD;
    const targetZ = heroView.z + PLAYER_FOOTPRINT / 2 + lastLead.drow * FOLLOW_LEAD;
    camera.position.x = followStep(camera.position.x, targetX, dt, CAMERA_FOLLOW_RESPONSE);
    camera.position.z = followStep(camera.position.z, targetZ, dt, CAMERA_FOLLOW_RESPONSE);
  }
  chunkManager.update(camera.position.x, camera.position.z);
  // единый батч персонажей из общего атласа частей (позиции/анимация/слои)
  characterBatch.update(viewList, camera, dt, catalog);
  perf.endPhase("manager");

  perf.beginPhase("render");
  scene.render();
  perf.endPhase("render");

  perf.beginPhase("hud");
  // DOM-панели обновляем ~10 Гц, а не каждый кадр: иначе каждый кадр
  // инвалидируется layout/paint и появляется микродёрганье при 60+ fps
  uiAccumulator += dt;
  if (uiAccumulator >= 0.1) {
    uiAccumulator = 0;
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

// отладочный хук для e2e-проверок и консоли браузера
(window as unknown as { __mapmove?: unknown }).__mapmove = {
  hero,
  agents,
  heroBrain,
  world,
  controlScheme,
  pressedDirections,
  attackDebug,
  facingDebug,
  healthBars,
  attack,
  worldState,
  game,
  /** Снапшот состояния в памяти: позиции/pose/anim/tick/effects. */
  dump(): unknown {
    return {
      tick: worldState.tick,
      effects: worldState.activeEffects(),
      hero: {
        col: hero.col,
        row: hero.row,
        pose: hero.pose,
        hp: hero.stats.hp,
        alive: hero.alive,
        anim: hero.anim,
        faction: hero.faction,
      },
      agents: agents.map((a) => ({
        col: a.character.col,
        row: a.character.row,
        alive: a.character.alive,
        anim: a.character.anim,
        faction: a.character.faction,
      })),
    };
  },
  camera,
  chunkManager,
  get pose(): PlayerPose {
    return hero.pose;
  },
};