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

/**
 * Масштаб спрайта относительно футпринта (только визуал, коллизии не
 * меняются): спрайт в 2 раза крупнее клеток, его нижняя половина —
 * основание персонажа — ложится на 3×3 футпринта, а верхняя часть тела
 * и голова уходят вверх за пределы этих клеток.
 */
export const PLAYER_SPRITE_SCALE = 2;

/** Сторона квадрата спрайта в единицах мира (ширина = высота). */
export const PLAYER_SPRITE_SIZE = PLAYER_FOOTPRINT * PLAYER_SPRITE_SCALE;

/** Интервал шага при зажатом направлении, секунд. */
export const PLAYER_STEP_INTERVAL = 0.15;

/**
 * Скорость плавного движения меша к целевой клетке (единиц мира в секунду):
 * ровно один тайл за интервал шага — при зажатом направлении спрайт едет
 * непрерывно, без «догоняю-останавливаюсь» пульсаций.
 */
export const PLAYER_MOVE_SPEED = 1 / PLAYER_STEP_INTERVAL;

/**
 * Скорость экспоненциального сближения (1/сек) — оставлена для кольца
 * сторон (скрыто); спрайт персонажа движется с PLAYER_MOVE_SPEED.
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
 * Меш персонажа: квадрат спрайта (FOOTPRINT × PLAYER_SPRITE_SCALE) с текстурой
 * позы. Низ спрайта стоит на нижней границе футпринта (основание на 3×3),
 * верх уходит вверх (+Z) за его пределы. Позиция обновляется каждый кадр из
 * Player.col / Player.row.
 */
export function createPlayerMesh(scene: Scene, name = "player"): Mesh {
  const f = PLAYER_FOOTPRINT;
  const s = PLAYER_SPRITE_SIZE;
  // Квад шире и выше футпринта: по X центр совпадает с центром футпринта,
  // по Z низ (основание спрайта) лежит на нижней границе футпринта (z = 0),
  // а верх уходит вверх (+Z) за его пределы.
  const x0 = (f - s) / 2;
  const x1 = x0 + s;
  const mesh = new Mesh(name, scene);

  const vertexData = new VertexData();
  vertexData.positions = new Float32Array([x0, 0, 0, x1, 0, 0, x1, 0, s, x0, 0, s]);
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
 * Шаг alphaIndex на единицу мира по Z: прозрачные спрайты рисуются в
 * порядке возрастания alphaIndex, поэтому персонаж ниже по экрану
 * (меньший Z) получает больший индекс и перекрывает того, кто выше.
 */
export const PLAYER_ZORDER_STEP = 100;

/**
 * Плавное движение меша к целевой клетке (col, row) с постоянной скоростью
 * PLAYER_MOVE_SPEED: при равномерных шагах через PLAYER_STEP_INTERVAL
 * спрайт едет непрерывно, без ускорений/остановок внутри шага.
 * Заодно обновляет порядок отрисовки по Z: чем ниже спрайт на экране
 * (меньше Z), тем позже он рисуется и тем самым оказывается поверх.
 */
export function stepMeshPosition(mesh: Mesh, col: number, row: number, dtSeconds: number): void {
  const dx = col - mesh.position.x;
  const dz = row - mesh.position.z;
  const distance = Math.max(Math.abs(dx), Math.abs(dz));
  const maxStep = PLAYER_MOVE_SPEED * dtSeconds;
  if (distance <= maxStep) {
    mesh.position.x = col;
    mesh.position.z = row;
  } else if (distance > 0 && maxStep > 0) {
    const k = maxStep / distance;
    mesh.position.x += dx * k;
    mesh.position.z += dz * k;
  }
  mesh.alphaIndex = Math.round((WORLD_SIZE - mesh.position.z) * PLAYER_ZORDER_STEP);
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

/** Ставит контур в визуальную позицию спрайта (плавно, вместе с твином). */
export function updatePlayerOutline(outline: Mesh, x: number, z: number): void {
  outline.position.x = x;
  outline.position.z = z;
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