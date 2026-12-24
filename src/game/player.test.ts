import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { WORLD_SIZE } from "../config";
import { createTestEngine } from "../testUtils";
import {
  PLAYER_FOOTPRINT,
  PLAYER_MOVE_SPEED,
  PLAYER_SPRITE_SCALE,
  PLAYER_STEP_INTERVAL,
  PLAYER_ZORDER_STEP,
  Player,
  createPlayerMesh,
  createPlayerOutline,
  poseForStep,
  setPlayerPose,
  stepMeshPosition,
  stepVector,
  updatePlayerOutline,
} from "./player";

describe("Player", () => {
  it("хранит целые координаты левого-верхнего угла футпринта", () => {
    const player = new Player(100, 200);
    expect(player.col).toBe(100);
    expect(player.row).toBe(200);
    expect(player.centerX).toBe(100 + PLAYER_FOOTPRINT / 2);
    expect(player.centerZ).toBe(200 + PLAYER_FOOTPRINT / 2);
  });

  it("округляет дробные координаты к сетке клеток", () => {
    const player = new Player(100.4, 200.6);
    expect(player.col).toBe(100);
    expect(player.row).toBe(201);
    // центр футпринта — центр средней клетки (координата .5)
    expect(player.centerX % 1).toBeCloseTo(0.5);
    expect(player.centerZ % 1).toBeCloseTo(0.5);
  });

  it("шагает по клеткам", () => {
    const player = new Player(100, 100);
    expect(player.step(0, 1)).toBe(true);
    expect(player.col).toBe(100);
    expect(player.row).toBe(101);
    expect(player.step(-1, 0)).toBe(true);
    expect(player.col).toBe(99);
    // диагональный шаг
    expect(player.step(1, -1)).toBe(true);
    expect(player.col).toBe(100);
    expect(player.row).toBe(100);
  });

  it("не выпускает футпринт за границы мира", () => {
    const player = new Player(-5, WORLD_SIZE - 0.5);
    expect(player.col).toBe(0);
    expect(player.row).toBe(WORLD_SIZE - PLAYER_FOOTPRINT);

    expect(player.step(-2000, -2000)).toBe(true);
    expect(player.col).toBe(0);
    expect(player.row).toBe(0);
    expect(player.step(-1, -1)).toBe(false); // уже в углу — шаг отменён

    player.step(2000, 2000);
    expect(player.col).toBe(WORLD_SIZE - PLAYER_FOOTPRINT);
    expect(player.row).toBe(WORLD_SIZE - PLAYER_FOOTPRINT);
  });
});

describe("stepVector", () => {
  it("одиночное направление — шаг в одну клетку", () => {
    expect(stepVector(new Set(["up"]))).toEqual({ dcol: 0, drow: 1 });
    expect(stepVector(new Set(["right"]))).toEqual({ dcol: 1, drow: 0 });
    expect(stepVector(new Set(["down-left"]))).toEqual({ dcol: -1, drow: -1 });
  });

  it("два направления дают диагональный шаг", () => {
    expect(stepVector(new Set(["up", "right"]))).toEqual({ dcol: 1, drow: 1 });
  });

  it("противоположные направления гасятся", () => {
    expect(stepVector(new Set(["up", "down"]))).toEqual({ dcol: 0, drow: 0 });
  });

  it("пустое множество и неизвестные направления — ноль", () => {
    expect(stepVector(new Set())).toEqual({ dcol: 0, drow: 0 });
    expect(stepVector(new Set(["jump"]))).toEqual({ dcol: 0, drow: 0 });
  });
});

describe("poseForStep", () => {
  it("выбирает позу по направлению шага", () => {
    expect(poseForStep(0, 1)).toBe("back");
    expect(poseForStep(0, -1)).toBe("front");
    expect(poseForStep(-1, 0)).toBe("left");
    expect(poseForStep(1, 0)).toBe("right");
    // диагональ: вертикаль приоритетнее
    expect(poseForStep(1, 1)).toBe("back");
    expect(poseForStep(-1, -1)).toBe("front");
  });
});

describe("createPlayerOutline", () => {
  it("строит рамку футпринта с внутренними линиями клеток", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const outline = createPlayerOutline(scene);
    try {
      expect(outline.name).toBe("playerOutline");
      // внешняя рамка: 5 точек; внутренние линии: (F-1)*2 линий по 2 точки
      expect(outline.getTotalVertices()).toBe(5 + (PLAYER_FOOTPRINT - 1) * 2 * 2);
      expect(outline.position.y).toBeCloseTo(0.2);
      expect(outline.isPickable).toBe(false);

      const positions = outline.getVerticesData("position")!;
      for (let i = 0; i < positions.length; i += 3) {
        expect(positions[i]).toBeGreaterThanOrEqual(0);
        expect(positions[i]).toBeLessThanOrEqual(PLAYER_FOOTPRINT);
        expect(positions[i + 2]).toBeGreaterThanOrEqual(0);
        expect(positions[i + 2]).toBeLessThanOrEqual(PLAYER_FOOTPRINT);
      }
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });

  it("updatePlayerOutline ставит контур в логическую клетку", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const outline = createPlayerOutline(scene);
    try {
      updatePlayerOutline(outline, 7, 9);
      expect(outline.position.x).toBe(7);
      expect(outline.position.z).toBe(9);
      expect(outline.position.y).toBeCloseTo(0.2);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});

describe("stepMeshPosition", () => {
  it("плавно ведёт меш к целевой клетке", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const mesh = createPlayerMesh(scene);
    try {
      mesh.position.x = 0;
      mesh.position.z = 0;

      stepMeshPosition(mesh, 3, 4, 1 / 60);
      expect(mesh.position.x).toBeGreaterThan(0);
      expect(mesh.position.x).toBeLessThan(3);

      for (let i = 0; i < 120; i++) {
        stepMeshPosition(mesh, 3, 4, 1 / 60);
      }
      expect(mesh.position.x).toBeCloseTo(3, 2);
      expect(mesh.position.z).toBeCloseTo(4, 2);

      // один большой шаг садится ровно в цель
      stepMeshPosition(mesh, 10, 10, 2);
      expect(mesh.position.x).toBe(10);
      expect(mesh.position.z).toBe(10);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });

  it("движется с постоянной скоростью — один тайл за интервал шага", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const mesh = createPlayerMesh(scene);
    try {
      mesh.position.x = 0;
      mesh.position.z = 0;
      // за интервал шага меш проходит ровно один тайл по каждой оси
      stepMeshPosition(mesh, 1, 0, PLAYER_STEP_INTERVAL);
      expect(mesh.position.x).toBeCloseTo(1, 5);
      expect(PLAYER_MOVE_SPEED * PLAYER_STEP_INTERVAL).toBeCloseTo(1, 5);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });

  it("задаёт порядок отрисовки по Z: нижний на экране рисуется поверх верхнего", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const upper = createPlayerMesh(scene, "upper");
    const lower = createPlayerMesh(scene, "lower");
    try {
      stepMeshPosition(upper, 0, 10, 2);
      stepMeshPosition(lower, 0, 5, 2);
      // выше по экрану = больший мировой Z; нижний должен рисоваться позже
      expect(lower.alphaIndex).toBeGreaterThan(upper.alphaIndex);
      // порядок обновляется плавно вместе с позицией (по Z меша)
      expect(upper.alphaIndex).toBe(Math.round((WORLD_SIZE - 10) * PLAYER_ZORDER_STEP));
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});

describe("createPlayerMesh", () => {
  it("квадрат футпринта с unlit-материалом и альфой из текстуры", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const mesh = createPlayerMesh(scene);
    try {
      expect(mesh.name).toBe("player");
      expect(mesh.getTotalVertices()).toBe(4);
      expect(mesh.position.y).toBeCloseTo(0.15);
      expect(mesh.isPickable).toBe(false);
      expect(mesh.getVerticesData("uv")).not.toBeNull();

      // спрайт крупнее футпринта: низ (основание) на нижней границе
      // футпринта, по X отцентрирован, верх уходит вверх за пределы 3×3
      const positions = mesh.getVerticesData("position")!;
      const xs: number[] = [];
      const zs: number[] = [];
      for (let i = 0; i < positions.length; i += 3) {
        xs.push(positions[i]);
        zs.push(positions[i + 2]);
      }
      const spriteSize = PLAYER_FOOTPRINT * PLAYER_SPRITE_SCALE;
      expect(Math.min(...zs)).toBe(0);
      expect(Math.max(...zs)).toBe(spriteSize);
      expect(spriteSize).toBeGreaterThan(PLAYER_FOOTPRINT);
      expect((Math.min(...xs) + Math.max(...xs)) / 2).toBe(PLAYER_FOOTPRINT / 2);
      expect(Math.max(...xs) - Math.min(...xs)).toBe(spriteSize);

      const material = mesh.material as StandardMaterial;
      expect(material.disableLighting).toBe(true);
      expect(material.emissiveColor).toEqual(Color3.White());
      expect(material.useAlphaFromDiffuseTexture).toBe(true);
      expect(material.diffuseTexture).toBeNull();
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });

  it("setPlayerPose вешает текстуру позы на материал", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const mesh = createPlayerMesh(scene);
    try {
      setPlayerPose(mesh, "front");
      const material = mesh.material as StandardMaterial;
      expect(material.diffuseTexture).not.toBeNull();
      expect(material.diffuseTexture!.samplingMode).toBe(1); // NEAREST
      expect(material.diffuseTexture!.hasAlpha).toBe(true);
      // повторный вызов той же позы не создаёт новую текстуру
      const first = material.diffuseTexture;
      setPlayerPose(mesh, "front");
      expect(material.diffuseTexture).toBe(first);
      // другое направление — другая текстура
      setPlayerPose(mesh, "left");
      expect(material.diffuseTexture).not.toBe(first);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});