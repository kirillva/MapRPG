/**
 * Метрики тела — единственная точка истины геометрии персонажа.
 *
 * Все слои (одежда, убор, оружие) получают метрики и используют ТОЛЬКО
 * якоря (плечи, линия пояса, контур головы, кисти) и мелкие относительные
 * офсеты — абсолютных координат в предметах быть не должно (правило AGENTS.md).
 */
import { LINE, OUTLINE, type CharacterParams, type HeadShape, type TorsoShape, type View } from "./params";

export interface Point {
  x: number;
  y: number;
}

export const CX = 32;

const TORSO = { topY: 20, shoulderY: 27, hipY: 44, bottomY: 57 };
const HEAD = { cx: CX, cy: 15, ry: 11, foreheadY: 12 };
const HEAD_RX: Record<HeadShape, number> = { round: 11, oval: 9.5, square: 10.5 };
const HAND = { y: 46, r: 2.5 };

/** Полуширины торса [плечо, макс.] для каждого варианта формы. */
const FRONT_HALVES: Record<TorsoShape, readonly [number, number]> = {
  broad: [13, 15],
  standard: [11, 14],
  narrow: [9, 12],
};
const SIDE_HALVES: Record<TorsoShape, readonly [number, number]> = {
  broad: [9, 12],
  standard: [7, 10],
  narrow: [6, 8],
};

/** Силуэт торса (путь SVG); вид side уже. */
export function torsoPath(shape: TorsoShape, view: View): string {
  const [hs, hm] = view === "side" ? SIDE_HALVES[shape] : FRONT_HALVES[shape];
  const bc = Math.round(hs * 0.7);
  const L = (n: number) => CX - n;
  const R = (n: number) => CX + n;
  return (
    `M ${L(hs)} 27 C ${L(hs)} 22 ${L(hs - 5)} 20 ${CX} 20 ` +
    `C ${R(hs - 5)} 20 ${R(hs)} 22 ${R(hs)} 27 ` +
    `C ${R(hm - 1)} 32 ${R(hm)} 38 ${R(hm)} 44 ` +
    `C ${R(hm)} 52 ${R(bc)} 57 ${CX} 57 ` +
    `C ${L(bc)} 57 ${L(hm)} 52 ${L(hm)} 44 ` +
    `C ${L(hm)} 38 ${L(hm - 1)} 32 ${L(hs)} 27 Z`
  );
}

/** Контур головы; scale масштабирует вокруг центра (основа для уборов). */
export function headContour(shape: HeadShape, fill: string, scale = 1): string {
  const rx = HEAD_RX[shape] * scale;
  const ry = HEAD.ry * scale;
  const style = `fill="${fill}" stroke="${OUTLINE}" stroke-width="${LINE}"`;
  switch (shape) {
    case "round":
      return `<circle cx="${HEAD.cx}" cy="${HEAD.cy}" r="${rx}" ${style}/>`;
    case "oval":
      return `<ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${rx}" ry="${ry}" ${style}/>`;
    case "square":
      return `<rect x="${HEAD.cx - rx}" y="${HEAD.cy - ry}" width="${rx * 2}" height="${ry * 2}" rx="${5 * scale}" ${style}/>`;
  }
}

export interface TorsoMetrics {
  topY: number;
  shoulderY: number;
  hipY: number;
  bottomY: number;
  shoulderL: Point;
  shoulderR: Point;
  /** Правая кисть персонажа (не экрана!): front — у зрителя слева. */
  handRight: Point;
  /** Левая кисть персонажа. */
  handLeft: Point;
  /** Кисти для отрисовки кружков: front/back — обе, side — видимая. */
  hands: readonly Point[];
  /** Видимая кисть в профиль (передний край силуэта). */
  nearHand: Point;
  handRadius: number;
  /** Ширина силуэта на высоте y. */
  halfAt(y: number): number;
  outline: string;
}

export interface HeadMetrics {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** Линия роста волос / обод убора. */
  foreheadY: number;
  contour(fill: string, scale?: number): string;
}

export interface BodyMetrics {
  view: View;
  torso: TorsoMetrics;
  head: HeadMetrics;
}

/** Якоря тела для формы и вида; считается один раз на персонажа/вид. */
export function bodyMetrics(p: CharacterParams, view: View): BodyMetrics {
  // right — профиль, зеркальный по смыслу: геометрия как у side
  const v = view === "right" ? "side" : view;
  const [hs, hm] = v === "side" ? SIDE_HALVES[p.torso] : FRONT_HALVES[p.torso];

  const halfAt = (y: number): number => {
    if (y <= TORSO.shoulderY) return hs;
    if (y <= TORSO.hipY) {
      return hs + ((hm - hs) * (y - TORSO.shoulderY)) / (TORSO.hipY - TORSO.shoulderY);
    }
    return hm - (2 * (y - TORSO.hipY)) / (TORSO.bottomY - TORSO.hipY);
  };

  // Кисти персонажа: в front-виде правая рука персонажа у зрителя слева,
  // в back — наоборот; в профиль видна только ближняя кисть.
  const viewerLeft: Point = { x: CX - halfAt(HAND.y) - 1, y: HAND.y };
  const viewerRight: Point = { x: CX + halfAt(HAND.y) + 1, y: HAND.y };
  const handRight = v === "back" ? viewerRight : viewerLeft;
  const handLeft = v === "back" ? viewerLeft : viewerRight;
  const nearHand = viewerLeft;

  return {
    view: v,
    torso: {
      ...TORSO,
      shoulderL: { x: CX - hs, y: TORSO.shoulderY },
      shoulderR: { x: CX + hs, y: TORSO.shoulderY },
      handRight,
      handLeft,
      hands: v === "side" ? [nearHand] : [handRight, handLeft],
      nearHand,
      handRadius: HAND.r,
      halfAt,
      outline: torsoPath(p.torso, v),
    },
    head: {
      ...HEAD,
      rx: HEAD_RX[p.head],
      contour: (fill, scale = 1) => headContour(p.head, fill, scale),
    },
  };
}
