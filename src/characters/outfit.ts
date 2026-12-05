/**
 * Слой одежды: залп торса + украшения по типу (none/armor/robe/tunic/chainmail).
 * Возвращает fill торса и SVG-фрагменты поверх него.
 */
import { OUTLINE, type CharacterParams, type TorsoShape, type View } from "./params";
import { CX, torsoHalves, torsoPath } from "./torso";

/** Затемнение #RRGGBB на коэффициент f (0..1) — тона деталей. */
function darken(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

export interface OutfitLayer {
  /** Залп торса (при outfit=none — кожа). */
  fill: string;
  /** SVG-фрагменты поверх торса (могут быть пустой строкой). */
  decor: string;
}

export function outfitLayer(p: CharacterParams, view: View, uid: string): OutfitLayer {
  const shape: TorsoShape = p.torso;
  const beltFront = `<rect x="${CX - 13}" y="44" width="26" height="5" fill="${p.accentColor}" stroke="${OUTLINE}" stroke-width="2"/>`;
  const beltSide = `<rect x="${CX - 8}" y="44" width="16" height="5" fill="${p.accentColor}" stroke="${OUTLINE}" stroke-width="2"/>`;
  const belt = view === "side" ? beltSide : beltFront;

  switch (p.outfit) {
    case "none":
      return { fill: p.skin, decor: "" };
    case "armor": {
      const [hs] = torsoHalves(shape, view);
      // наплечники на уровне плеч (ниже увеличенной головы)
      const pads =
        view === "side"
          ? `<circle cx="${CX - 5}" cy="29" r="5" fill="${p.outfitColor}" stroke="${OUTLINE}" stroke-width="2"/>`
          : `<circle cx="${CX - hs}" cy="29" r="5" fill="${p.outfitColor}" stroke="${OUTLINE}" stroke-width="2"/>
  <circle cx="${CX + hs}" cy="29" r="5" fill="${p.outfitColor}" stroke="${OUTLINE}" stroke-width="2"/>`;
      return { fill: p.outfitColor, decor: `${pads}\n  ${belt}` };
    }
    case "robe": {
      const collar =
        view === "front"
          ? `<path d="M ${CX - 7} 21 L ${CX} 29 L ${CX + 7} 21" fill="none" stroke="${p.accentColor}" stroke-width="3"/>`
          : view === "side"
            ? `<path d="M ${CX - 5} 21 L ${CX} 28 L ${CX + 4} 22" fill="none" stroke="${p.accentColor}" stroke-width="3"/>`
            : "";
      return { fill: p.outfitColor, decor: [collar, belt].filter(Boolean).join("\n  ") };
    }
    case "tunic": {
      const neck =
        view === "front"
          ? `<path d="M ${CX - 6} 21 Q ${CX} 25 ${CX + 6} 21" fill="none" stroke="${p.accentColor}" stroke-width="2"/>`
          : "";
      return { fill: p.outfitColor, decor: [neck, belt].filter(Boolean).join("\n  ") };
    }
    case "chainmail": {
      // мелкая сетка колец в тон стали, обрезанная силуэтом торса
      const [, hm] = torsoHalves(shape, view);
      const ring = darken(p.outfitColor, 0.72);
      const rings: string[] = [];
      let row = 0;
      for (let y = 24; y <= 54; y += 3) {
        for (let x = CX - hm + 1.5 + (row % 2 ? 1.5 : 0); x <= CX + hm - 1; x += 3) {
          rings.push(`<circle cx="${x}" cy="${y}" r="1.1" fill="none" stroke="${ring}" stroke-width="0.7"/>`);
        }
        row++;
      }
      const mail =
        `<clipPath id="${uid}-clip"><path d="${torsoPath(shape, view)}"/></clipPath>` +
        `<g clip-path="url(#${uid}-clip)">${rings.join("")}</g>`;
      return { fill: p.outfitColor, decor: `${mail}\n  ${belt}` };
    }
  }
}
