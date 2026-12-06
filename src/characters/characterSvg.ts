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

/** Каталог без CSV: дефолтные палитры элементов. */
const DEFAULT_CATALOG = buildCatalog("");

type PartName = ItemPart | "torso" | "head";

/**
 * Порядок сборки от ПЕРЕДНЕГО плана к заднему, по виду.
 * Оружие/руки: L — левая рука персонажа, R — правая.
 */
const VIEW_ORDER: Record<View, PartName[]> = {
  front: ["weaponR", "weaponL", "handR", "handL", "headwear", "head", "headwearBack", "outfit", "torso"],
  back: ["headwear", "head", "headwearBack", "outfit", "torso", "handR", "handL", "weaponR", "weaponL"],
  side: ["weaponL", "handL", "headwear", "head", "headwearBack", "outfit", "torso", "weaponR", "handR"],
  right: ["handR", "weaponR", "headwear", "head", "headwearBack", "outfit", "torso", "handL", "weaponL"],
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

  for (const layer of outfit[bodyMethod](p, m, uid, outfitColors)) add(layer.part, layer.svg);
  for (const layer of headwear[bodyMethod](p, m, uid, headwearColors)) add(layer.part, layer.svg);
  for (const layer of weapon[weaponMethod](p, m, uid, weaponColors)) add(layer.part, layer.svg);
  add("torso", torsoLayer(outfit.torsoFill(p, outfitColors), m, uid));
  add("head", headLayer(p, m, uid));

  // правый вид: тело/одежда/убор/дефолтные кисти рисуется влево и зеркалится;
  // части оружия уже самозеркалены внутри renderRight
  const flipped = view === "right";
  const mirror = (svg: string): string => `<g transform="translate(64 0) scale(-1 1)">${svg}</g>`;

  const layers: CharacterLayer[] = [];
  // в SVG более позднее нарисованное лежит СВЕРХУ, поэтому таблица
  // «передний план → задний» обходится с хвоста (рисуем от дальнего к ближнему)
  for (const part of [...VIEW_ORDER[view]].reverse()) {
    // кисти — фиксированные якоря метрик на каждый вид (схема «оружие
    // рисует руки» отложена, см. TODO); z-место задаёт таблица
    if (part === "handL" || part === "handR") {
      const pt = part === "handR" ? m.torso.handRight : m.torso.handLeft;
      const circle = handCircle(pt, p);
      layers.push({ name: part, svg: flipped ? mirror(circle) : circle });
      continue;
    }
    // части оружия в right-виде уже самозеркалены внутри renderRight
    for (const raw of parts.get(part) ?? []) {
      const svg = flipped && part !== "weaponL" && part !== "weaponR" ? mirror(raw) : raw;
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
}

/** Полная сборка персонажа: слои внутри одного <svg>. */
export function characterSvg(p: CharacterParams, view: View = "front", opts: CharacterSvgOptions = {}): string {
  const size = opts.size ?? 128;
  const layers = characterLayers(p, view, opts.uid ?? "ch", opts.catalog ?? DEFAULT_CATALOG)
    .map((layer) => `  ${layer.svg}`)
    .join("\n  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
${layers}
</svg>
`;
}
