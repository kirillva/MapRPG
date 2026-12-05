/**
 * Композиция персонажа из слоёв (z-order снизу вверх):
 * torso → outfit → head. Сами слои — в torso.ts / outfit.ts / head.ts;
 * параметры и палитры — в params.ts.
 *
 * Модуль чистый (без Babylon/Node): «параметры → SVG» — годится и для
 * скриптов-генераторов, и для рантайма игры.
 */
import { OUTLINE, type CharacterParams, type View } from "./params";
import { torsoPath } from "./torso";
import { outfitLayer } from "./outfit";
import { headLayer } from "./head";

/** Именованный слой SVG-фрагмента; порядок в массиве = z-order. */
export interface CharacterLayer {
  name: "torso" | "outfit" | "head";
  svg: string;
}

/** Слои персонажа для формы и вида. */
export function characterLayers(p: CharacterParams, view: View, uid = "ch"): CharacterLayer[] {
  const { fill, decor } = outfitLayer(p, view, uid);
  return [
    {
      name: "torso",
      svg: `<path d="${torsoPath(p.torso, view)}" fill="${fill}" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>`,
    },
    { name: "outfit", svg: decor },
    { name: "head", svg: headLayer(p, view, uid) },
  ];
}

export interface CharacterSvgOptions {
  /** Размер отрисовки SVG (viewBox всегда 64×64). */
  size?: number;
  /** Уникальный префикс id (clipPath и т.п.), если несколько SVG в одном документе. */
  uid?: string;
}

/** Полная сборка персонажа: слои внутри одного <svg>. */
export function characterSvg(p: CharacterParams, view: View = "front", opts: CharacterSvgOptions = {}): string {
  const size = opts.size ?? 128;
  const layers = characterLayers(p, view, opts.uid ?? "ch")
    .map((layer) => `  ${layer.svg}`)
    .join("\n  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
${layers}
</svg>
`;
}
