/**
 * Композиция персонажа из слоёв. Порядок сборки:
 * behind-body (за торсом) → torso → body (одежда) → hands →
 * behind-head (убор за головой) → head → front (убор/оружие поверх).
 *
 * Элементы рисуются по методам вида (renderFront/renderBack/renderLeft)
 * базового класса ItemBase; правый вид в рантайме — зеркало левого.
 * Геометрия — metrics.ts; палитры/stats — каталог items/index.ts.
 */
import type { CharacterParams, View } from "./params";
import { bodyMetrics } from "./metrics";
import { torsoLayer, headLayer, handsLayer } from "./body";
import { VISUALS, buildCatalog, type CatalogEntry } from "./items";
import type { ItemLayer } from "./items/types";

/** Каталог без CSV: дефолтные палитры элементов. */
const DEFAULT_CATALOG = buildCatalog("");

const RENDER_BY_VIEW: Record<View, "renderFront" | "renderBack" | "renderLeft"> = {
  front: "renderFront",
  back: "renderBack",
  side: "renderLeft",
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
  const method = RENDER_BY_VIEW[view];

  const outfit = VISUALS.outfit[p.outfit];
  const headwear = VISUALS.headwear[p.headwear];
  const weapon = VISUALS.weapon[p.weapon];
  const outfitColors = catalog.get(p.outfit)!.colors;
  const headwearColors = catalog.get(p.headwear)!.colors;
  const weaponColors = catalog.get(p.weapon)!.colors;

  const layers: CharacterLayer[] = [];
  const emit = (z: ItemLayer["z"], name: string): void => {
    const all: ItemLayer[] = [
      ...outfit[method](p, m, uid, outfitColors),
      ...headwear[method](p, m, uid, headwearColors),
      ...weapon[method](p, m, uid, weaponColors),
    ];
    for (const layer of all) {
      if (layer.z === z) layers.push({ name, svg: layer.svg });
    }
  };

  emit("behind-body", "behind-body");
  layers.push({ name: "torso", svg: torsoLayer(outfit.torsoFill(p, outfitColors), m) });
  emit("body", "outfit");
  layers.push({ name: "hands", svg: handsLayer(p, m) });
  emit("behind-head", "headwear-back");
  layers.push({ name: "head", svg: headLayer(p, m, uid) });
  emit("front", "front");
  return layers.filter((layer) => layer.svg.trim() !== "");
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
