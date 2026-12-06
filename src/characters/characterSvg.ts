/**
 * Композиция персонажа: слои собираются в именованные z-части (ItemPart),
 * а порядок от переднего плана к заднему задаётся таблицей VIEW_ORDER —
 * отдельно на каждый вид (front/back/left/right).
 *
 * Геометрия — metrics.ts; визуалы — items/; параметры — params.ts.
 * Модуль чистый (без Babylon/Node).
 */
import type { CharacterParams, View } from "./params";
import { bodyMetrics } from "./metrics";
import { handCircle, torsoLayer, headLayer } from "./body";
import { VISUALS, buildCatalog, type CatalogEntry } from "./items";
import type { ItemPart } from "./items/types";
import { viewOverrides, type ViewOverrides } from "./overrides";

/** Каталог без CSV: дефолтные палитры элементов. */
const DEFAULT_CATALOG = buildCatalog("");

type PartName = ItemPart | "torso" | "head";

/**
 * Порядок сборки от ПЕРЕДНЕГО плана к заднему, по виду.
 * Оружие/руки: L — левая рука персонажа, R — правая.
 */
const VIEW_ORDER: Record<View, PartName[]> = {
  front: ["weaponRight", "weaponLeft", "handRight", "handLeft", "headwear", "head", "headwearBack", "outfit", "torso"],
  back: ["headwear", "head", "headwearBack", "outfit", "torso", "handRight", "handLeft", "weaponRight", "weaponLeft"],
  side: ["weaponLeft", "handLeft", "headwear", "head", "headwearBack", "outfit", "torso", "weaponRight", "handRight"],
  right: ["handRight", "weaponRight", "headwear", "head", "headwearBack", "outfit", "torso", "handLeft", "weaponLeft"],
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

/** Слои персонажа для формы и вида. */
export function characterLayers(
  p: CharacterParams,
  view: View,
  uid = "ch",
  catalog: Map<string, CatalogEntry> = DEFAULT_CATALOG,
  overrides?: ViewOverrides,
): CharacterLayer[] {
  const m = bodyMetrics(p, view);
  const bodyMethod = BODY_METHOD[view];
  const weaponMethod = WEAPON_METHOD[view];

  const outfit = VISUALS.outfit[p.outfit];
  const headwear = VISUALS.headwear[p.headwear];
  const weapon = VISUALS.weapon[p.weapon];
  const outfitColors = catalog.get(p.outfit)!.colors;
  const headwearColors = catalog.get(p.headwear)!.colors;
  const weaponColors = catalog.get(p.weapon)!.colors;

  const parts = new Map<PartName, string[]>();
  const add = (name: PartName, svg: string): void => {
    if (svg.trim() === "") return;
    const list = parts.get(name);
    if (list) list.push(svg);
    else parts.set(name, [svg]);
  };

  const shield = VISUALS.shield[p.shield];
  const shieldColors = catalog.get(p.shield)!.colors;

  for (const layer of outfit[bodyMethod](p, m, uid, outfitColors)) add(layer.part, layer.svg);
  for (const layer of headwear[bodyMethod](p, m, uid, headwearColors)) add(layer.part, layer.svg);
  for (const layer of weapon[weaponMethod](p, m, uid, weaponColors)) add(layer.part, layer.svg);
  for (const layer of shield[weaponMethod](p, m, uid, shieldColors)) add(layer.part, layer.svg);
  add("torso", torsoLayer(outfit.torsoFill(p, outfitColors), m, uid));
  add("head", headLayer(p, m, uid));

  // правый вид: тело/одежда/убор/кисти рисуются влево и зеркалятся;
  // части оружия уже самозеркалены внутри renderRight
  const flipped = view === "right";
  const mirror = (svg: string): string => `<g transform="translate(64 0) scale(-1 1)">${svg}</g>`;
  // редактор передаёт несохранённый draft; игра/скрипты — сохранённые офсеты
  const ov = overrides ?? viewOverrides(view);

  const layers: CharacterLayer[] = [];
  // в SVG более позднее нарисованное лежит СВЕРХУ, поэтому таблица
  // «передний план → задний» обходится с хвоста (рисуем от дальнего к ближнему)
  for (const part of [...VIEW_ORDER[view]].reverse()) {
    // кисти — фиксированные якоря метрик на каждый вид (схема «оружие
    // рисует руки» отложена, см. TODO); z-место задаёт таблица
    // ручные офсеты (редактор): оружие и кисти сдвигаются на (dx, dy)
    const offset = (svg: string, dx: number, dy: number): string =>
      dx === 0 && dy === 0 ? svg : `<g transform="translate(${dx} ${dy})">${svg}</g>`;

    if (part === "handLeft" || part === "handRight") {
      const pt = part === "handRight" ? m.torso.handRight : m.torso.handLeft;
      // кисть идёт ВМЕСТЕ со своим слотом оружия; её офсет — относительно оружия
      const w = part === "handRight" ? ov.weaponRight : ov.weaponLeft;
      const h = part === "handRight" ? ov.handRight : ov.handLeft;
      let circle = offset(handCircle(pt, p), w.dx + h.dx, w.dy + h.dy);
      circle = flipped ? mirror(circle) : circle;
      layers.push({ name: part, svg: circle });
      continue;
    }
    // части оружия в right-виде уже самозеркалены внутри renderRight
    for (const raw of parts.get(part) ?? []) {
      let svg = raw;
      if (part === "weaponLeft" || part === "weaponRight") {
        const off = part === "weaponLeft" ? ov.weaponLeft : ov.weaponRight;
        svg = offset(svg, off.dx, off.dy);
      }
      if (flipped && part !== "weaponLeft" && part !== "weaponRight") svg = mirror(svg);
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
