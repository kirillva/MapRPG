/**
 * Сборка персонажа из общего атласа частей + риг анимации (чистый модуль,
 * без Babylon/Node). Персонаж не растеризуется: резолвер возвращает список
 * квадов-ячеек атласа и точки-пивоты костей для процедурной анимации.
 */
import { bodyMetrics, CX, type BodyMetrics, type Point } from "./metrics";
import { HAIR_TONES, SKIN_TONES, type CharacterParams, type View } from "./params";
import type { HandSlot, ItemGrips } from "./items/types";
import type { CatalogEntry } from "./items";
import { spriteKey, type AtlasCell, type AtlasManifest } from "./atlasTypes";
import type { ViewOverrides } from "./overrides";

export type SpritePart =
  | "base"
  | "torso"
  | "outfit"
  | "headBase"
  | "hair"
  | "headwearBack"
  | "headwear"
  | "handLeft"
  | "handRight"
  | "weaponLeft"
  | "weaponRight";

export type SpriteBone = "static" | "head" | "armL" | "armR";

export interface SpriteLayer {
  part: SpritePart;
  bone: SpriteBone;
  cell: AtlasCell;
  /** Доп. сдвиг содержимого ячейки в координатах viewBox. */
  dx: number;
  dy: number;
}

export interface RigPivots {
  head: Point;
  armL: Point;
  armR: Point;
}

export interface ResolvedSprite {
  layers: SpriteLayer[];
  rig: RigPivots;
}

/** Порядок слоёв back-to-front (зеркало VIEW_ORDER с разделённой головой). */
const SPRITE_ORDER: Record<View, readonly SpritePart[]> = {
  front: [
    "base", "torso", "outfit", "headwearBack", "headBase", "hair", "headwear",
    "handLeft", "handRight", "weaponLeft", "weaponRight",
  ],
  back: [
    "base", "weaponLeft", "weaponRight", "handLeft", "handRight", "torso", "outfit",
    "headwearBack", "headBase", "hair", "headwear",
  ],
  side: [
    "base", "handRight", "weaponRight", "torso", "outfit", "headwearBack",
    "headBase", "hair", "headwear", "handLeft", "weaponLeft",
  ],
  right: [
    "base", "weaponLeft", "handLeft", "torso", "outfit", "headwearBack",
    "headBase", "hair", "headwear", "weaponRight", "handRight",
  ],
};

interface ResolvedGrip extends Point {
  bone: SpriteBone;
}

/** Якорь руки-слота для предмета (для right — зеркало side-якоря). */
export function itemAnchor(
  view: View,
  m: BodyMetrics,
  slot: "weaponLeft" | "weaponRight",
): Point {
  const side = view === "side" || view === "right";
  const base = side
    ? m.torso.nearHand
    : slot === "weaponRight"
      ? m.torso.handRight
      : m.torso.handLeft;
  return view === "right" ? { x: 64 - base.x, y: base.y } : base;
}

/** Дефолтный якорь кисти из метрик тела (если предмет хват не задал). */
export function defaultHandPoint(view: View, m: BodyMetrics, slot: HandSlot): Point {
  const base = slot === "handLeft" ? m.torso.handLeft : m.torso.handRight;
  return view === "right" ? { x: 64 - base.x, y: base.y } : base;
}

function headCovered(p: CharacterParams): boolean {
  return p.headwear !== "none";
}

function torsoFillHex(p: CharacterParams, catalog: Map<string, CatalogEntry>): string {
  if (p.outfit === "none") return p.skin;
  return catalog.get(p.outfit)?.colors.primary ?? p.skin;
}

function getCell(manifest: AtlasManifest, key: string): AtlasCell | undefined {
  return manifest.cells[key];
}

function firstCell(manifest: AtlasManifest, keys: readonly string[]): AtlasCell | undefined {
  for (const key of keys) {
    const cell = manifest.cells[key];
    if (cell) return cell;
  }
  return undefined;
}

/**
 * Резолв персонажа в слои атласа. Чистая функция: зависит только от params,
 * вида, офсетов, каталога и манифеста — можно вызывать при смене экипировки.
 */
export function resolveCharacterSprite(
  p: CharacterParams,
  view: View,
  overrides: ViewOverrides,
  manifest: AtlasManifest,
  catalog: Map<string, CatalogEntry>,
): ResolvedSprite {
  const m = bodyMetrics(p, view);
  const ov = overrides;
  const byPart = new Map<SpritePart, SpriteLayer>();

  const put = (
    part: SpritePart,
    cell: AtlasCell | undefined,
    dx = 0,
    dy = 0,
    bone: SpriteBone = "static",
  ): void => {
    if (!cell) return;
    byPart.set(part, { part, bone, cell, dx, dy });
  };

  // --- статические части ---
  const base = firstCell(manifest, [
    spriteKey.base(p.torso),
    ...(["broad", "standard", "narrow"] as const).map((t) => spriteKey.base(t)),
  ]);
  put("base", base, 0, 0, "static");

  const torsoFill = torsoFillHex(p, catalog);
  const torsoViewClass = view === "front" || view === "back" ? "front" : "side";
  const torsoCell = firstCell(manifest, [
    spriteKey.torso(p.torso, torsoViewClass, torsoFill),
    ...SKIN_TONES.map((s) => spriteKey.torso(p.torso, torsoViewClass, s)),
    ...SKIN_TONES.map((s) => spriteKey.torso("standard", torsoViewClass, s)),
  ]);
  put("torso", torsoCell, 0, 0, "static");

  if (p.outfit !== "none") {
    put("outfit", getCell(manifest, spriteKey.outfit(p.outfit, p.torso, view)));
  }

  const covered = headCovered(p);
  const headBase = firstCell(manifest, [
    spriteKey.headBase(p.head, view, p.skin, covered),
    ...SKIN_TONES.map((s) => spriteKey.headBase(p.head, view, s, covered)),
    ...SKIN_TONES.map((s) => spriteKey.headBase("round", view, s, covered)),
  ]);
  put("headBase", headBase, 0, 0, "head");

  if (p.hairColor) {
    const hiddenBun = p.hairStyle === "bun" && covered;
    const hairCell = firstCell(manifest, [
      spriteKey.hair(p.hairStyle, p.hairColor, p.head, view, hiddenBun),
      ...HAIR_TONES.map((c) => spriteKey.hair(p.hairStyle, c, p.head, view, hiddenBun)),
      ...HAIR_TONES.map((c) => spriteKey.hair("short", c, p.head, view, false)),
    ]);
    put("hair", hairCell, 0, 0, "head");
  }

  if (p.headwear !== "none") {
    put(
      "headwearBack",
      getCell(manifest, spriteKey.headwear("headwearBack", p.headwear, p.head, view)),
      0,
      0,
      "head",
    );
    put(
      "headwear",
      getCell(manifest, spriteKey.headwear("headwear", p.headwear, p.head, view)),
      0,
      0,
      "head",
    );
  }

  // --- оружие/щит: якорь + хваты ---
  const grips: Partial<Record<HandSlot, ResolvedGrip>> = {};
  const putItem = (slot: "weaponLeft" | "weaponRight", id: string): void => {
    if (id === "none") return;
    const cell = getCell(manifest, spriteKey.weapon(slot, id, view));
    if (!cell) return;
    const anchor = itemAnchor(view, m, slot);
    const ovSlot = slot === "weaponLeft" ? ov.weaponLeft : ov.weaponRight;
    const dx = anchor.x - (cell.anchor?.x ?? 0) + ovSlot.dx;
    const dy = anchor.y - (cell.anchor?.y ?? 0) + ovSlot.dy;
    const bone: SpriteBone = anchor.x + ovSlot.dx < CX ? "armL" : "armR";
    put(slot, cell, dx, dy, bone);
    const g: ItemGrips | undefined = cell.grips;
    if (g) {
      for (const hs of ["handLeft", "handRight"] as const) {
        const pt = g[hs];
        if (pt) grips[hs] = { x: pt.x + dx, y: pt.y + dy, bone };
      }
    }
  };
  putItem("weaponRight", p.weapon);
  // щит собирается после оружия и перекрывает второй хват двуручного
  putItem("weaponLeft", p.shield);

  // --- кисти ---
  for (const slot of ["handLeft", "handRight"] as const) {
    const g = grips[slot];
    let pos: Point;
    let bone: SpriteBone;
    if (g) {
      pos = { x: g.x + ov[slot].dx, y: g.y + ov[slot].dy };
      bone = g.bone;
    } else {
      const basePt = defaultHandPoint(view, m, slot);
      const wSlot = slot === "handLeft" ? "weaponLeft" : "weaponRight";
      const w = ov[wSlot];
      pos = {
        x: basePt.x + w.dx + ov[slot].dx,
        y: basePt.y + w.dy + ov[slot].dy,
      };
      bone = pos.x < CX ? "armL" : "armR";
    }
    const handCell = firstCell(manifest, [
      spriteKey.hand(p.skin),
      ...SKIN_TONES.map((s) => spriteKey.hand(s)),
    ]);
    if (handCell) {
      const anchor = handCell.anchor ?? { x: 8, y: 8 };
      put(slot, handCell, pos.x - anchor.x, pos.y - anchor.y, bone);
    }
  }

  const layers: SpriteLayer[] = [];
  for (const part of SPRITE_ORDER[view]) {
    const layer = byPart.get(part);
    if (layer) layers.push(layer);
  }

  const rig: RigPivots = {
    head: { x: m.head.cx, y: m.head.cy + m.head.ry * 0.6 },
    armL: { x: m.torso.shoulderL.x, y: m.torso.shoulderY + 2 },
    armR: { x: m.torso.shoulderR.x, y: m.torso.shoulderY + 2 },
  };
  return { layers, rig };
}

// ---- анимация (idle + базовая ходьба, процедурно от рига) ----

export interface BonePose {
  /** Поворот вокруг pivot, радианы. */
  angle: number;
  tx: number;
  ty: number;
  pivot: Point;
}

export interface CharacterPose {
  head: BonePose;
  armL: BonePose;
  armR: BonePose;
}

const NO_POSE = (pivot: Point): BonePose => ({ angle: 0, tx: 0, ty: 0, pivot });

/**
 * Процедурная поза: idle (дыхание/покачивание головы и рук) и простая
 * ходьба (махи рук/оружия противофазой). Время и фаза — визуальные.
 * Пишет в переданный объект (без аллокаций в кадре).
 */
export function writeCharacterPose(
  rig: RigPivots,
  clock: number,
  phase: number,
  moving: boolean,
  out: CharacterPose,
): void {
  out.head.pivot = rig.head;
  out.armL.pivot = rig.armL;
  out.armR.pivot = rig.armR;
  if (!moving) {
    const s = Math.sin(clock * 1.55 + phase);
    const bob = Math.sin(clock * 1.55 + phase + 0.9);
    out.head.angle = 0.018 * s;
    out.head.tx = 0;
    out.head.ty = 0.38 * bob;
    out.armL.angle = 0.03 * s;
    out.armL.tx = 0;
    out.armL.ty = 0.32 * bob;
    out.armR.angle = -0.03 * s;
    out.armR.tx = 0;
    out.armR.ty = 0.32 * bob;
    return;
  }
  const stride = clock * 9 + phase;
  const sw = Math.sin(stride);
  out.head.angle = 0.012 * sw;
  out.head.tx = 0;
  out.head.ty = 0.3 * Math.abs(sw);
  out.armL.angle = 0.12 * sw;
  out.armL.tx = 0;
  out.armL.ty = 0;
  out.armR.angle = -0.12 * sw;
  out.armR.tx = 0;
  out.armR.ty = 0;
}

export function emptyCharacterPose(): CharacterPose {
  const z = { x: 0, y: 0 };
  return { head: NO_POSE(z), armL: NO_POSE(z), armR: NO_POSE(z) };
}

export function computeCharacterPose(
  rig: RigPivots,
  clock: number,
  phase: number,
  moving: boolean,
): CharacterPose {
  const pose = emptyCharacterPose();
  pose.head.pivot = rig.head;
  pose.armL.pivot = rig.armL;
  pose.armR.pivot = rig.armR;
  writeCharacterPose(rig, clock, phase, moving, pose);
  return pose;
}

/** Точка слоя после позы кости (сдвиг слоя → поворот вокруг pivot → сдвиг). */
export function transformLayerPoint(
  x: number,
  y: number,
  bone: SpriteBone,
  pose: CharacterPose,
): Point {
  if (bone === "static") return { x, y };
  const p = pose[bone];
  const dx = x - p.pivot.x;
  const dy = y - p.pivot.y;
  const cos = Math.cos(p.angle);
  const sin = Math.sin(p.angle);
  return {
    x: p.pivot.x + dx * cos - dy * sin + p.tx,
    y: p.pivot.y + dx * sin + dy * cos + p.ty,
  };
}
