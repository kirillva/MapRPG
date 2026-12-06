import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { WORLD_SIZE } from "../config";
import { playerPoseUrl } from "../characters/runtime";

/**
 * Управляемый персонаж — спрайт в стиле референсов (пиксель-арт, топ-даун).
 * Движение пошаговое, чётко по клеткам: позиция — целые координаты
 * левого-верхнего угла футпринта в тайлах. Позы рисуются текстурой
 * SVG генерируется на лету из params (characterSvg → PNG data URL),
 * смена по направлению шага.
 */

/** Сторона футпринта в тайлах (персонаж занимает 3×3 клетки). */
export const PLAYER_FOOTPRINT = 3;

/** Интервал шага при зажатом направлении, секунд. */
export const PLAYER_STEP_INTERVAL = 0.15;

/**
 * Скорость плавного твина меша к целевой клетке (1/сек):
 * логическая позиция персонажа — целые клетки, меш догоняет её плавно.
 */
export const PLAYER_MOVE_RESPONSE = 18;

/** Высота квадрата над сеткой отладки. */
const PLAYER_Y = 0.15;

/** Поза спрайта: направление взгляда. */
export type PlayerPose = "front" | "back" | "left" | "right";

/** Поза для шага (dcol, drow); нулевой шаг — front (вызывается только при движении). */
export function poseForStep(dcol: number, drow: number): PlayerPose {
  if (drow > 0) {
    return "back";
  }
  if (drow < 0) {
    return "front";
  }
  if (dcol < 0) {
    return "left";
  }
  return "right";
}

export class Player {
  /** Целая X левого-верхнего угла футпринта (в тайлах). */
  col: number;
  /** Целая Z левого-верхнего угла футпринта (в тайлах). */
  row: number;

  constructor(col: number, row: number) {
    const max = WORLD_SIZE - PLAYER_FOOTPRINT;
    // позиция строго по сетке клеток: дробные входные данные округляем,
    // чтобы центр футпринта совпадал с центром средней клетки тайла
    this.col = Math.min(Math.max(Math.round(col), 0), max);
    this.row = Math.min(Math.max(Math.round(row), 0), max);
  }

  /**
   * Шаг на (dcol, drow) клеток с зажимом в границы мира.
   * Возвращает true, если персонаж сдвинулся.
   */
  step(dcol: number, drow: number): boolean {
    const max = WORLD_SIZE - PLAYER_FOOTPRINT;
    const col = Math.min(Math.max(this.col + dcol, 0), max);
    const row = Math.min(Math.max(this.row + drow, 0), max);
    if (col === this.col && row === this.row) {
      return false;
    }
    this.col = col;
    this.row = row;
    return true;
  }

  get centerX(): number {
    return this.col + PLAYER_FOOTPRINT / 2;
  }

  get centerZ(): number {
    return this.row + PLAYER_FOOTPRINT / 2;
  }
}

/**
 * Целочисленное направление шага из набора зажатых d-pad направлений:
 * знак суммы по каждой оси (диагональ — обе оси), opposed гасятся.
 */
export function stepVector(dirs: ReadonlySet<string>): { dcol: number; drow: number } {
  let dcol = 0;
  let drow = 0;
  for (const dir of dirs) {
    const v = DIRECTION_VECTORS[dir];
    if (!v) {
      continue;
    }
    dcol += v.x;
    drow += v.z;
  }
  return { dcol: Math.sign(dcol), drow: Math.sign(drow) };
}

/** Направления d-pad: x — шаг вправо, z — шаг вверх (экран совпадает с миром). */
export const DIRECTION_VECTORS: Readonly<Record<string, { x: number; z: number }>> = {
  up: { x: 0, z: 1 },
  down: { x: 0, z: -1 },
  left: { x: -1, z: 0 },
  right: { x: 1, z: 0 },
  "up-left": { x: -1, z: 1 },
  "up-right": { x: 1, z: 1 },
  "down-left": { x: -1, z: -1 },
  "down-right": { x: 1, z: -1 },
};

/**
 * Меш персонажа: квадрат FOOTPRINT×FOOTPRINT с текстурой позы.
 * Позиция обновляется каждый кадр из Player.col / Player.row.
 */
export function createPlayerMesh(scene: Scene, name = "player"): Mesh {
  const s = PLAYER_FOOTPRINT;
  const mesh = new Mesh(name, scene);

  const vertexData = new VertexData();
  vertexData.positions = new Float32Array([0, 0, 0, s, 0, 0, s, 0, s, 0, 0, s]);
  vertexData.normals = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
  vertexData.uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
  vertexData.indices = new Uint32Array([1, 2, 3, 0, 1, 3]);
  vertexData.applyToMesh(mesh);

  const material = new StandardMaterial("playerMaterial", scene);
  material.disableLighting = true;
  // unlit-цвет: emissive белый × текстура позы; альфа — из текстуры
  material.emissiveColor = Color3.White();
  material.specularColor = Color3.Black();
  material.useAlphaFromDiffuseTexture = true;
  mesh.material = material;

  mesh.position.y = PLAYER_Y;
  mesh.isPickable = false;
  // группа 1: персонажи поверх отладочной подсветки зон (группа 0)
  mesh.renderingGroupId = 1;
  return mesh;
}

/**
 * Плавный твин: меш догоняет целевую клетку (col, row) экспоненциально.
 * Вызывается каждый кадр с dt из рендер-цикла.
 */
export function stepMeshPosition(mesh: Mesh, col: number, row: number, dtSeconds: number): void {
  const blend = Math.min(1, dtSeconds * PLAYER_MOVE_RESPONSE);
  mesh.position.x += (col - mesh.position.x) * blend;
  mesh.position.z += (row - mesh.position.z) * blend;
}

/** Контур отладки: цвет границ футпринта. */
export const PLAYER_OUTLINE_COLOR = "#ff40ff";

/** Высота контура отладки: над спрайтом (0.15), чтобы рисовался поверх. */
const OUTLINE_Y = 0.2;

/**
 * Отладочный контур футпринта: рамка 3×3 плюс внутренние линии клеток.
 * Позиционируется РЫВОК по логической клетке (player.col/row), а меш
 * спрайта твинится — по контурю видно, пересекает ли спрайт свои границы.
 */
export function createPlayerOutline(scene: Scene): Mesh {
  const f = PLAYER_FOOTPRINT;
  const point = (x: number, z: number): Vector3 => new Vector3(x, 0, z);

  const lines: Vector3[][] = [
    // внешняя рамка футпринта
    [point(0, 0), point(f, 0), point(f, f), point(0, f), point(0, 0)],
  ];
  // внутренние линии клеток
  for (let i = 1; i < f; i++) {
    lines.push([point(i, 0), point(i, f)]);
    lines.push([point(0, i), point(f, i)]);
  }

  const outline = MeshBuilder.CreateLineSystem("playerOutline", { lines }, scene);
  outline.color = Color3.FromHexString(PLAYER_OUTLINE_COLOR);
  outline.position.y = OUTLINE_Y;
  outline.isPickable = false;
  return outline;
}

/** Ставит контур в логическую клетку (без твина). */
export function updatePlayerOutline(outline: Mesh, col: number, row: number): void {
  outline.position.x = col;
  outline.position.z = row;
}

/** Кеш текстур поз на меш (текстуры принадлежат сцене меша). */
const poseTextureCache = new WeakMap<Mesh, Map<string, Texture>>();

/**
 * Ставит мешу на пару текстуру позы направления (NEAREST, без mipmaps —
 * чёткие пиксели). Одна поза на направление: анимации шага нет.
 */
export function setPlayerPose(mesh: Mesh, pose: PlayerPose): void {
  const material = mesh.material as StandardMaterial;
  let cache = poseTextureCache.get(mesh);
  if (!cache) {
    cache = new Map<string, Texture>();
    poseTextureCache.set(mesh, cache);
  }
  let texture = cache.get(pose);
  if (!texture) {
    // персонаж — рантайм-SVG из сохранённых настроек редактора
    texture = new Texture(playerPoseUrl(pose), mesh.getScene(), {
      noMipmap: true,
      samplingMode: Texture.NEAREST_SAMPLINGMODE,
    });
    // без явного hasAlpha материал не включит альфа-блендинг
    // (_shouldUseAlphaFromDiffuseTexture требует texture.hasAlpha)
    texture.hasAlpha = true;
    cache.set(pose, texture);
  }
  material.diffuseTexture = texture;
}