/**
 * Композиция персонажа: слои собираются в именованные z-части (ItemPart),
 * а порядок от переднего плана к заднему задаётся таблицей VIEW_ORDER —
 * отдельно на каждый вид (front/back/left/right).
 *
 * Геометрия — metrics.ts; визуалы — items/; параметры — params.ts.
 * Модуль чистый (без Babylon/Node).
 */
import type { CharacterParams, View } from "./params";
import { bodyMetrics, type BodyMetrics, type Point } from "./metrics";
import { pedestalLayer, handCircle, torsoLayer, headLayer } from "./body";
import { VISUALS, buildCatalog, type CatalogEntry } from "./items";
import type { HandSlot, ItemLayer, ItemPart } from "./items/types";
import { viewOverrides, type ViewOverrides } from "./overrides";

/** Каталог без CSV: дефолтные палитры элементов. */
const DEFAULT_CATALOG = buildCatalog("");

type PartName = ItemPart | "torso" | "head" | "base";

/** Точка хвата + слот оружия, чей офсет двигает её вместе с предметом. */
interface GripSource {
  x: number;
  y: number;
  weapon: "weaponLeft" | "weaponRight";
}

type GripSources = Partial<Record<HandSlot, GripSource>>;

const HAND_SLOTS: readonly HandSlot[] = ["handLeft", "handRight"];

/**
 * Порядок сборки от ПЕРЕДНЕГО плана к заднему, по виду.
 * Оружие/руки: L — левая рука персонажа, R — правая.
 */
const VIEW_ORDER: Record<View, PartName[]> = {
  front: ["weaponRight", "weaponLeft", "handRight", "handLeft", "headwear", "head", "headwearBack", "outfit", "torso", "base"],
  back: ["headwear", "head", "headwearBack", "outfit", "torso", "handRight", "handLeft", "weaponRight", "weaponLeft", "base"],
  side: ["weaponLeft", "handLeft", "headwear", "head", "headwearBack", "outfit", "torso", "weaponRight", "handRight", "base"],
  right: ["handRight", "weaponRight", "headwear", "head", "headwearBack", "outfit", "torso", "handLeft", "weaponLeft", "base"],
};

const BODY_METHOD: Record<View, "renderFront" | "renderBack" | "renderLeft"> = {
  front: "renderFront",
  back: "renderBack",
  side: "renderLeft",
  right: "renderLeft",
};
const WEAPON_METHOD: Record<View, "renderFront" | "renderBack" | "renderLeft" | "renderRight"> = {
  front: "renderFront",
  back: "renderBack",
  side: "renderLeft",
  right: "renderRight",
};

/** Именованный слой SVG-фрагмента; порядок в массиве = z-order. */
export interface CharacterLayer {
  name: string;
  svg: string;
}

/** Собирает слои предметов/тела по частям, копит точки хвата и позиции кистей. */
function buildCharacterParts(
  p: CharacterParams,
  view: View,
  uid: string,
  catalog: Map<string, CatalogEntry> = DEFAULT_CATALOG,
  overrides?: ViewOverrides,
): { parts: Map<PartName, string[]>; hands: Record<HandSlot, Point> } {
  const m = bodyMetrics(p, view);
  const bodyMethod = BODY_METHOD[view];
  const weaponMethod = WEAPON_METHOD[view];
  const ov = overrides ?? viewOverrides(view);

  const outfit = VISUALS.outfit[p.outfit];
  const headwear = VISUALS.headwear[p.headwear];
  const weapon = VISUALS.weapon[p.weapon];
  const shield = VISUALS.shield[p.shield];
  const outfitColors = catalog.get(p.outfit)!.colors;
  const headwearColors = catalog.get(p.headwear)!.colors;
  const weaponColors = catalog.get(p.weapon)!.colors;
  const shieldColors = catalog.get(p.shield)!.colors;

  const parts = new Map<PartName, string[]>();
  const grips: GripSources = {};
  const add = (name: PartName, svg: string): void => {
    if (svg.trim() === "") return;
    const list = parts.get(name);
    if (list) list.push(svg);
    else parts.set(name, [svg]);
  };
  const collect = (layers: ItemLayer[]): void => {
    for (const layer of layers) {
      add(layer.part, layer.svg);
      if (!layer.grips) continue;
      const weaponSlot =
        layer.part === "weaponLeft" || layer.part === "weaponRight" ? layer.part : undefined;
      for (const slot of HAND_SLOTS) {
        const g = layer.grips[slot];
        if (!g) continue;
        // Позже собранный предмет (щит после оружия) перекрывает чужой хват:
        // левую руку со щитом не занимает двуручный посох.
        grips[slot] = {
          x: g.x,
          y: g.y,
          weapon: weaponSlot ?? (slot === "handLeft" ? "weaponLeft" : "weaponRight"),
        };
      }
    }
  };

  collect(outfit[bodyMethod](p, m, uid, outfitColors));
  collect(headwear[bodyMethod](p, m, uid, headwearColors));
  collect(weapon[weaponMethod](p, m, uid, weaponColors));
  collect(shield[weaponMethod](p, m, uid, shieldColors));
  const hands = resolveHandPositions(view, m, grips, ov);
  add("torso", torsoLayer(outfit.torsoFill(p, outfitColors), m, uid));
  add("head", headLayer(p, m, uid));
  add("base", pedestalLayer(m));
  return { parts, hands };
}

/** Фиксированный якорь кисти из метрик тела (если предмет не задал хват). */
function defaultHandPoint(m: BodyMetrics, view: View, slot: HandSlot): Point {
  const base = slot === "handLeft" ? m.torso.handLeft : m.torso.handRight;
  // right — зеркало side: якорь отражается вокруг середины viewBox
  return view === "right" ? { x: 64 - base.x, y: base.y } : base;
}

/**
 * Итоговые позиции кистей: хват из предмета (или дефолтный якорь) +
 * офсет оружия-источника + офсет кисти относительно оружия (редактор).
 */
function resolveHandPositions(
  view: View,
  m: BodyMetrics,
  grips: GripSources,
  ov: ViewOverrides,
): Record<HandSlot, Point> {
  const out = {} as Record<HandSlot, Point>;
  for (const slot of HAND_SLOTS) {
    const g = grips[slot];
    if (g) {
      out[slot] = {
        x: g.x + ov[g.weapon].dx + ov[slot].dx,
        y: g.y + ov[g.weapon].dy + ov[slot].dy,
      };
    } else {
      const base = defaultHandPoint(m, view, slot);
      const weaponSlot = slot === "handLeft" ? "weaponLeft" : "weaponRight";
      out[slot] = {
        x: base.x + ov[weaponSlot].dx + ov[slot].dx,
        y: base.y + ov[weaponSlot].dy + ov[slot].dy,
      };
    }
  }
  return out;
}

/**
 * Позиции кистей для вида (с учётом предметов и офсетов) — для редактора
 * (выбор/перетаскивание кисти) и отладки.
 */
export function characterHandPositions(
  p: CharacterParams,
  view: View,
  catalog: Map<string, CatalogEntry> = DEFAULT_CATALOG,
  overrides?: ViewOverrides,
): Record<HandSlot, Point> {
  const { hands } = buildCharacterParts(p, view, "hands", catalog, overrides);
  return hands;
}

/** Слои персонажа для формы и вида. */
export function characterLayers(
  p: CharacterParams,
  view: View,
  uid = "ch",
  catalog: Map<string, CatalogEntry> = DEFAULT_CATALOG,
  overrides?: ViewOverrides,
): CharacterLayer[] {
  const { parts, hands } = buildCharacterParts(p, view, uid, catalog, overrides);
  const m = bodyMetrics(p, view);
  // редактор передаёт несохранённый draft; игра/скрипты — сохранённые офсеты
  const ov = overrides ?? viewOverrides(view);

  // Торс и одежда ОБРЕЗАЮТСЯ снизу по линии входа в основание (основание
  // рисуется позади, не поверх торса): нижняя часть фигуры «уходит» в базу.
  const cutY = m.torso.bottomY - 4.5;
  const bodyClipId = `${uid}-bodycut`;
  const clipBody = (svg: string): string =>
    `<g clip-path="url(#${bodyClipId})">${svg}</g>`;

  // правый вид: тело/одежда/убор/кисти рисуются влево и зеркалятся;
  // части оружия уже самозеркалены внутри renderRight
  const flipped = view === "right";
  const mirror = (svg: string): string => `<g transform="translate(64 0) scale(-1 1)">${svg}</g>`;

  const layers: CharacterLayer[] = [
    {
      name: "bodyClip",
      svg: `<clipPath id="${bodyClipId}"><path d="M 0 0 H 64 V ${cutY} H 0 Z"/></clipPath>`,
    },
  ];
  // в SVG более позднее нарисованное лежит СВЕРХУ, поэтому таблица
  // «передний план → задний» обходится с хвоста (рисуем от дальнего к ближнему)
  for (const part of [...VIEW_ORDER[view]].reverse()) {
    // кисти ставятся в точки хвата предметов (или дефолтные якоря метрик);
    // z-место руки задаёт таблица VIEW_ORDER — окклюзия не ломается
    if (part === "handLeft" || part === "handRight") {
      layers.push({ name: part, svg: handCircle(hands[part], p) });
      continue;
    }
    // ручные офсеты (редактор): оружие и кисти сдвигаются на (dx, dy)
    const offset = (svg: string, dx: number, dy: number): string =>
      dx === 0 && dy === 0 ? svg : `<g transform="translate(${dx} ${dy})">${svg}</g>`;
    // части оружия в right-виде уже самозеркалены внутри renderRight
    for (const raw of parts.get(part) ?? []) {
      let svg = raw;
      if (part === "weaponLeft" || part === "weaponRight") {
        const off = part === "weaponLeft" ? ov.weaponLeft : ov.weaponRight;
        svg = offset(svg, off.dx, off.dy);
      }
      if (flipped && part !== "weaponLeft" && part !== "weaponRight") svg = mirror(svg);
      if (part === "outfit" || part === "torso") svg = clipBody(svg);
      layers.push({ name: part, svg });
    }
  }
  return layers;
}

export interface CharacterSvgOptions {
  /** Размер отрисовки SVG (viewBox всегда 64×64). */
  size?: number;
  /** Уникальный префикс id (clipPath и т.п.), если несколько SVG в одном документе. */
  uid?: string;
  /** Каталог предметов (визуал + цвета + stats); по умолчанию дефолтные палитры. */
  catalog?: Map<string, CatalogEntry>;
  /** Офсеты позиций (редакторский draft); по умолчанию — сохранённые. */
  overrides?: ViewOverrides;
  /** Пунктирный квадрат-граница перетаскивания (только редактор). */
  bounds?: boolean;
}

/** Квадрат-граница: элементы не должны уходить за него при перетаскивании. */
export const DRAG_BOUNDS = { x: 10, y: 2, w: 44, h: 58 };

/** Полная сборка персонажа: слои внутри одного <svg>. */
export function characterSvg(p: CharacterParams, view: View = "front", opts: CharacterSvgOptions = {}): string {
  const size = opts.size ?? 128;
  const layers = characterLayers(p, view, opts.uid ?? "ch", opts.catalog ?? DEFAULT_CATALOG, opts.overrides)
    .map((layer) => `  ${layer.svg}`)
    .join("\n  ");
  const boundsRect = opts.bounds
    ? `\n  <rect x="${DRAG_BOUNDS.x}" y="${DRAG_BOUNDS.y}" width="${DRAG_BOUNDS.w}" height="${DRAG_BOUNDS.h}" fill="none" stroke="#7c8cc0" stroke-width="0.4" stroke-dasharray="2 2" opacity="0.7"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
${layers}${boundsRect}
</svg>
`;
}
