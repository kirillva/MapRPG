import { Camera } from "@babylonjs/core/Cameras/camera";
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";

/** Границы ортографической проекции в единицах сцены. */
export interface OrthoBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface TopDownCameraOptions {
  startX: number;
  startZ: number;
  /** Высота камеры над поверхностью. */
  height: number;
  /** Общий видимый размер мира по вертикали экрана (зум). */
  viewHeight: number;
}

/**
 * Ортографические границы: viewHeight — общий видимый размер по вертикали,
 * aspect = ширина/высота вьюпорта.
 */
export function computeOrthoBounds(viewHeight: number, aspect: number): OrthoBounds {
  const halfHeight = viewHeight / 2;
  const halfWidth = (viewHeight * aspect) / 2;
  return { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight };
}

/** Применяет ортографические границы с учётом текущего размера вьюпорта. */
export function applyOrthoBounds(camera: TargetCamera, engine: AbstractEngine, viewHeight: number): void {
  const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
  const bounds = computeOrthoBounds(viewHeight, aspect);
  camera.orthoLeft = bounds.left;
  camera.orthoRight = bounds.right;
  camera.orthoTop = bounds.top;
  camera.orthoBottom = bounds.bottom;
}

/**
 * Создаёт камеру вида сверху в ортографической проекции:
 * смотрит строго вниз, экран вправо = мир +X, экран вверх = мир +Z.
 * Никаких инпутов не прикрепляет — управление в TopDownCameraControls.
 */
export function createTopDownCamera(scene: Scene, options: TopDownCameraOptions): TargetCamera {
  const engine = scene.getEngine();

  const camera = new TargetCamera(
    "topDownCamera",
    new Vector3(options.startX, options.height, options.startZ),
    scene,
  );
  camera.rotation.x = Math.PI / 2; // строго вниз
  // При взгляде строго вниз дефолтный upVector (0,1,0) коллинеарен направлению
  // взгляда; задаём (0,0,1), чтобы экран «вверх» однозначно соответствовал +Z.
  camera.upVector = new Vector3(0, 0, 1);
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA;

  applyOrthoBounds(camera, engine, options.viewHeight);
  engine.onResizeObservable.add(() => {
    applyOrthoBounds(camera, engine, options.viewHeight);
  });

  return camera;
}

/** Сколько единиц мира приходится на пиксель экрана. */
export function worldPerPixel(
  camera: TargetCamera,
  engine: AbstractEngine,
  fallbackViewHeight: number,
): number {
  const top = camera.orthoTop;
  const bottom = camera.orthoBottom;
  const viewHeight = top !== null && bottom !== null ? top - bottom : fallbackViewHeight;
  return viewHeight / Math.max(1, engine.getRenderHeight());
}

/**
 * Один шаг плавного следования камеры: экспоненциальное приближение
 * current к target. response — скорость сближения (1/сек).
 */
export function followStep(current: number, target: number, dtSeconds: number, response: number): number {
  const blend = Math.min(1, dtSeconds * response);
  return current + (target - current) * blend;
}