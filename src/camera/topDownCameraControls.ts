import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { worldPerPixel } from "./topDownCamera";

export interface TopDownControlsOptions {
  /** Скорость панорамирования стрелками, единиц мира в секунду. */
  panSpeed: number;
  /** Сглаживание скорости (1/сек): больше — отзывчивее. */
  response: number;
  /** Размер мира — позиция камеры ограничена диапазоном [0, worldSize]. */
  worldSize: number;
  /** Запасной размер обзора, если границы камеры ещё не выставлены. */
  viewHeight: number;
  /** Вызывается при любом ручном вводе (клавиши, перетаскивание) — для выхода из режима follow. */
  onManualInput?: () => void;
  /**
   * Слушать стрелки как панорамирование камеры. false — стрелки отданы
   * персонажу (схема pc), камера двигается только перетаскиванием.
   */
  keyboard?: boolean;
  /** Перетаскивание мышью/пальцем как панорамирование. Отключено по просьбе владельца. */
  drag?: boolean;
}

/** Стрелки → направление в экранных координатах (x — вправо, y — вниз). */
const KEY_SCREEN_DIRECTION: Readonly<Record<string, Readonly<{ x: number; y: number }>>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/**
 * Управление камерой вида сверху:
 * - стрелки — панорамирование с инерцией (сглаживание скорости);
 * - перетаскивание левой кнопкой мыши — «взять карту руками», содержимое
 *   следует за курсором;
 * - позиция камеры ограничена границами мира.
 *
 * Камера не вращается, поэтому базис экрана (вправо/вверх) вычисляется
 * один раз в конструкторе.
 */
export class TopDownCameraControls {
  private readonly camera: TargetCamera;
  private readonly engine: AbstractEngine;
  private readonly options: TopDownControlsOptions;

  private readonly pressedKeys = new Set<string>();
  private readonly velocity = new Vector3();
  private readonly screenRight: Vector3;
  private readonly screenUp: Vector3;

  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private enabled = true;
  private readonly cleanupFns: Array<() => void> = [];

  constructor(camera: TargetCamera, engine: AbstractEngine, options: TopDownControlsOptions) {
    this.camera = camera;
    this.engine = engine;
    this.options = options;

    // До первого рендера мировая матрица могла ещё не посчитаться — считаем явно.
    camera.computeWorldMatrix();
    this.screenRight = camera.getDirection(Vector3.Right());
    this.screenUp = camera.getDirection(Vector3.Up());
  }

  /** Прикрепляет DOM-слушатели и пофреймовое обновление. На NullEngine (без canvas) безопасно. */
  attach(scene: Scene): void {
    const canvas = this.engine.getRenderingCanvas();

    const bind = (target: EventTarget, type: string, handler: (event: Event) => void): void => {
      target.addEventListener(type, handler);
      this.cleanupFns.push(() => target.removeEventListener(type, handler));
    };

    if (this.options.drag !== false) {
      if (canvas) {
        bind(canvas, "pointerdown", (event) => this.onPointerDown(event as PointerEvent));
      }
      bind(window, "pointermove", (event) => this.onPointerMove(event as PointerEvent));
      bind(window, "pointerup", () => this.handlePointerUp());
      bind(window, "pointercancel", () => this.handlePointerUp());
    }
    if (this.options.keyboard !== false) {
      bind(window, "keydown", (event) => this.onKeyDown(event as KeyboardEvent));
      bind(window, "keyup", (event) => this.onKeyUp(event as KeyboardEvent));
      // При потере фокуса окна «застрявшие» клавиши не должны продолжать двигать камеру.
      bind(window, "blur", () => this.pressedKeys.clear());
    }

    const observer = scene.onBeforeRenderObservable.add(() => {
      this.update(scene.getEngine().getDeltaTime() / 1000);
    });
    this.cleanupFns.push(() => scene.onBeforeRenderObservable.remove(observer));
  }

  /** Снимает все слушатели, добавленные attach(). */
  detach(): void {
    for (const cleanup of this.cleanupFns) {
      cleanup();
    }
    this.cleanupFns.length = 0;
  }

  /**
   * Включает/выключает управление камерой. При выключении скорость
   * и зажатые клавиши сбрасываются, update() становится no-op.
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.velocity.set(0, 0, 0);
      this.pressedKeys.clear();
    }
  }

  // ---- Публичный API (используется слушателями и тестами) ----

  keyDown(code: string): void {
    if (code in KEY_SCREEN_DIRECTION) {
      this.pressedKeys.add(code);
    }
  }

  keyUp(code: string): void {
    this.pressedKeys.delete(code);
  }

  /** Начало перетаскивания в данных экранных координатах (пиксели). */
  dragStart(x: number, y: number): void {
    this.dragging = true;
    this.lastPointerX = x;
    this.lastPointerY = y;
  }

  /** Продолжение перетаскивания: сдвиг камеры на дельту пикселей от последней точки. */
  dragMove(x: number, y: number): void {
    if (!this.dragging) {
      return;
    }
    const dx = x - this.lastPointerX;
    const dy = y - this.lastPointerY;
    this.lastPointerX = x;
    this.lastPointerY = y;
    this.applyScreenDelta(dx, dy);
  }

  dragEnd(): void {
    this.dragging = false;
  }

  /** Направление от нажатых клавиш в экранных координатах (x — вправо, y — вниз), диагонали нормализуются. */
  keyScreenDirection(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    for (const code of this.pressedKeys) {
      const direction = KEY_SCREEN_DIRECTION[code];
      if (direction) {
        x += direction.x;
        y += direction.y;
      }
    }
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  /** Текущая скорость панорамирования (копия). */
  getVelocity(): Vector3 {
    return this.velocity.clone();
  }

  /**
   * Пофреймовое обновление: цель скорости от клавиш → сглаживание →
   * перемещение камеры с ограничением границами мира.
   */
  update(dtSeconds: number): void {
    if (!this.enabled) {
      return;
    }
    const direction = this.keyScreenDirection();
    // Экранные координаты (y вниз) → мировые через базис экрана.
    const targetVx = (this.screenRight.x * direction.x - this.screenUp.x * direction.y) * this.options.panSpeed;
    const targetVz = (this.screenRight.z * direction.x - this.screenUp.z * direction.y) * this.options.panSpeed;

    const blend = Math.min(1, dtSeconds * this.options.response);
    this.velocity.x += (targetVx - this.velocity.x) * blend;
    this.velocity.z += (targetVz - this.velocity.z) * blend;

    this.moveBy(this.velocity.x * dtSeconds, this.velocity.z * dtSeconds);
  }

  // ---- Внутреннее ----

  /** Сдвиг камеры на дельту в пикселях экрана («взять карту»: содержимое следует за курсором). */
  private applyScreenDelta(dxPx: number, dyPx: number): void {
    const unitsPerPixel = worldPerPixel(this.camera, this.engine, this.options.viewHeight);
    // Тянем вправо (dx > 0) — камера смещается влево; тянем вниз (dy > 0) — камера смещается вверх.
    const mx = (-this.screenRight.x * dxPx + this.screenUp.x * dyPx) * unitsPerPixel;
    const mz = (-this.screenRight.z * dxPx + this.screenUp.z * dyPx) * unitsPerPixel;
    this.moveBy(mx, mz);
  }

  /** Перемещает камеру с зажимом в границы мира; высота (Y) не меняется. */
  private moveBy(dx: number, dz: number): void {
    const limit = this.options.worldSize;
    this.camera.position.x = Math.min(Math.max(this.camera.position.x + dx, 0), limit);
    this.camera.position.z = Math.min(Math.max(this.camera.position.z + dz, 0), limit);
  }

  private onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return; // только левая кнопка
    }
    this.dragStart(event.clientX, event.clientY);
    this.setCanvasCursor("grabbing");
    // onManualInput — только при реальном перетаскивании: одиночный клик
    // (например, поймать фокус окна под клавиши) не должен выключать follow
    event.preventDefault();
  }

  private onPointerMove(event: PointerEvent): void {
    if (!this.dragging) return;
    const moved = event.clientX !== this.lastPointerX || event.clientY !== this.lastPointerY;
    this.dragMove(event.clientX, event.clientY);
    if (moved) this.options.onManualInput?.();
  }

  private handlePointerUp(): void {
    if (!this.dragging) {
      return;
    }
    this.dragEnd();
    this.setCanvasCursor("");
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (!(event.code in KEY_SCREEN_DIRECTION)) {
      return;
    }
    event.preventDefault(); // стрелки не должны прокручивать страницу
    this.keyDown(event.code);
    this.options.onManualInput?.();
  }

  private onKeyUp(event: KeyboardEvent): void {
    this.keyUp(event.code);
  }

  private setCanvasCursor(cursor: string): void {
    const canvas = this.engine.getRenderingCanvas();
    if (canvas) {
      canvas.style.cursor = cursor;
    }
  }
}