import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { VIEW_HEIGHT } from "../config";
import { createTestEngine } from "../testUtils";
import { createTopDownCamera } from "./topDownCamera";
import { TopDownCameraControls } from "./topDownCameraControls";

const OPTIONS = { panSpeed: 80, response: 8, worldSize: 1000, viewHeight: VIEW_HEIGHT };
const START = { startX: 500, startZ: 500, height: 100 };

function setup(): { engine: NullEngine; scene: Scene; controls: TopDownCameraControls } {
  const engine = createTestEngine();
  const scene = new Scene(engine);
  const camera = createTopDownCamera(scene, { ...START, viewHeight: VIEW_HEIGHT });
  const controls = new TopDownCameraControls(camera, engine, OPTIONS);
  return { engine, scene, controls };
}

function withControls(run: (ctx: { engine: NullEngine; scene: Scene; controls: TopDownCameraControls }) => void): void {
  const ctx = setup();
  try {
    run(ctx);
  } finally {
    ctx.scene.dispose();
    ctx.engine.dispose();
  }
}

function tick(controls: TopDownCameraControls, seconds: number, step = 1 / 60): void {
  const steps = Math.round(seconds / step);
  for (let i = 0; i < steps; i++) {
    controls.update(step);
  }
}

describe("TopDownCameraControls — стрелки", () => {
  it("ArrowRight двигает камеру в +X с разгоном до panSpeed", () => {
    withControls(({ scene, controls }) => {
      const camera = scene.activeCamera!;
      controls.keyDown("ArrowRight");
      tick(controls, 1);

      expect(camera.position.x).toBeGreaterThan(START.startX);
      expect(camera.position.x).toBeLessThan(START.startX + OPTIONS.panSpeed);
      expect(controls.getVelocity().x).toBeCloseTo(OPTIONS.panSpeed, 0);
      expect(camera.position.z).toBe(START.startZ);
      expect(camera.position.y).toBe(START.height);
    });
  });

  it("ArrowUp двигает камеру в +Z", () => {
    withControls(({ scene, controls }) => {
      const camera = scene.activeCamera!;
      controls.keyDown("ArrowUp");
      tick(controls, 1);

      expect(camera.position.z).toBeGreaterThan(START.startZ);
      expect(camera.position.x).toBe(START.startX);
    });
  });

  it("диагональ не превышает panSpeed (нормализация)", () => {
    withControls(({ controls }) => {
      controls.keyDown("ArrowRight");
      controls.keyDown("ArrowUp");
      tick(controls, 2);

      const v = controls.getVelocity();
      expect(Math.hypot(v.x, v.z)).toBeCloseTo(OPTIONS.panSpeed, 0);
    });
  });

  it("противоположные клавиши гасят движение", () => {
    withControls(({ controls }) => {
      controls.keyDown("ArrowRight");
      tick(controls, 1);
      expect(controls.getVelocity().x).toBeGreaterThan(0);

      controls.keyDown("ArrowLeft");
      tick(controls, 1);
      expect(controls.getVelocity().x).toBeCloseTo(0, 0);
    });
  });

  it("инерция: после отпускания клавиши камера ещё едет и затухает", () => {
    withControls(({ scene, controls }) => {
      const camera = scene.activeCamera!;
      controls.keyDown("ArrowRight");
      tick(controls, 1);
      controls.keyUp("ArrowRight");

      const xAfterRelease = camera.position.x;
      tick(controls, 10 / 60);

      expect(camera.position.x).toBeGreaterThan(xAfterRelease);
      const v = controls.getVelocity();
      expect(v.x).toBeGreaterThan(0);
      expect(v.x).toBeLessThan(OPTIONS.panSpeed);
    });
  });

  it("неизвестные клавиши игнорируются", () => {
    withControls(({ scene, controls }) => {
      const camera = scene.activeCamera!;
      controls.keyDown("KeyW");
      tick(controls, 0.5);

      expect(camera.position.x).toBe(START.startX);
      expect(camera.position.z).toBe(START.startZ);
      expect(controls.keyScreenDirection()).toEqual({ x: 0, y: 0 });
    });
  });

  it("камера не выезжает за границы мира", () => {
    withControls(({ scene, controls }) => {
      const camera = scene.activeCamera!;
      controls.keyDown("ArrowRight");
      tick(controls, 30); // 80 ед/с × 30 с = 2400 ≫ 1000

      expect(camera.position.x).toBe(OPTIONS.worldSize);
    });
  });
});

describe("TopDownCameraControls — перетаскивание", () => {
  // Вьюпорт 800×400: единиц мира на пиксель = viewHeight / высота вьюпорта.
  const UNITS_PER_PIXEL = VIEW_HEIGHT / 400;

  it("сдвигает камеру на дельту пикселей (содержимое следует за курсором)", () => {
    withControls(({ scene, controls }) => {
      const camera = scene.activeCamera!;
      controls.dragStart(100, 100);
      controls.dragMove(140, 80); // dx = +40, dy = -20

      // вправо → камера влево (-X); вниз по экрану (dy < 0 здесь) → камера в -Z
      expect(camera.position.x).toBeCloseTo(START.startX - 40 * UNITS_PER_PIXEL);
      expect(camera.position.z).toBeCloseTo(START.startZ - 20 * UNITS_PER_PIXEL);
      expect(camera.position.y).toBe(START.height);
    });
  });

  it("dragMove без dragStart игнорируется", () => {
    withControls(({ scene, controls }) => {
      const camera = scene.activeCamera!;
      controls.dragMove(200, 200);
      expect(camera.position.x).toBe(START.startX);
      expect(camera.position.z).toBe(START.startZ);
    });
  });

  it("ограничивает камеру границами мира при рывке", () => {
    withControls(({ scene, controls }) => {
      const camera = scene.activeCamera!;
      // Рывок влево-вниз: камера уезжает в максимально удалённый угол (1000, 1000)
      controls.dragStart(0, 0);
      controls.dragMove(-100000, 100000);

      expect(camera.position.x).toBe(OPTIONS.worldSize);
      expect(camera.position.z).toBe(OPTIONS.worldSize);
      expect(camera.position.y).toBe(START.height);
    });
  });
});

describe("TopDownCameraControls — прочее", () => {
  it("getVelocity возвращает копию", () => {
    withControls(({ controls }) => {
      const v = controls.getVelocity();
      v.x = 999;
      expect(controls.getVelocity().x).not.toBe(999);
    });
  });
});

describe("TopDownCameraControls — режимы", () => {
  it("setEnabled(false) останавливает движение и сбрасывает зажатые клавиши", () => {
    withControls(({ scene, controls }) => {
      const camera = scene.activeCamera!;
      controls.keyDown("ArrowRight");
      controls.setEnabled(false);
      tick(controls, 1);
      expect(camera.position.x).toBe(START.startX);
      expect(controls.getVelocity().x).toBe(0);

      controls.setEnabled(true);
      tick(controls, 1);
      // клавиши сброшены при выключении — движение не возобновилось само
      expect(camera.position.x).toBe(START.startX);

      controls.keyDown("ArrowRight");
      tick(controls, 1);
      expect(camera.position.x).toBeGreaterThan(START.startX);
    });
  });

  it("onManualInput вызывается при нажатии стрелки", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const camera = createTopDownCamera(scene, { ...START, viewHeight: VIEW_HEIGHT });
    let manualInputs = 0;
    const controls = new TopDownCameraControls(camera, engine, {
      ...OPTIONS,
      onManualInput: () => manualInputs++,
    });
    try {
      controls.attach(scene);
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowRight" }));
      expect(manualInputs).toBe(1);
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyP" }));
      expect(manualInputs).toBe(1); // посторонняя клавиша не считается ручным вводом камеры
    } finally {
      controls.detach();
      scene.dispose();
      engine.dispose();
    }
  });
});