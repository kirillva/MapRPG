/** Туника: рукава с манжетами, вырез-горловина, планка с пуговицами, пояс. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import { CX, type BodyMetrics } from "../metrics";
import { darken } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Tunic extends ItemBase {
  override readonly kind = "outfit";
  override readonly colors: ItemPalette = { primary: "#8a9a5a", secondary: "#6a4a2a", accent: "#6a4a2a" };

  override torsoFill(_p: CharacterParams, c: ItemPalette): string {
    return c.primary;
  }

  private dress(m: BodyMetrics, c: ItemPalette, withNeck: boolean): string {
    const parts: string[] = [];
    const l = m.torso.shoulderL.x + 2;
    const r = m.torso.shoulderR.x - 2;
    const y = m.torso.topY;
    if (withNeck) {
      // открытый вырез с отделкой
      const neck = `<path d="M ${l} ${y + 1.5} Q ${CX} ${y + 7} ${r} ${y + 1.5} L ${r - 1.6} ${y - 0.5} Q ${CX} ${y + 4} ${l + 1.6} ${y - 0.5} Z" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
      const placket = `<path d="M ${CX} ${y + 6} V ${m.torso.hipY - 1}" stroke="${darken(c.primary, 0.72)}" stroke-width="${LINE}"/>`;
      const buttons = [
        `<circle cx="${CX}" cy="${y + 10}" r="1" fill="${c.accent}"/>`,
        `<circle cx="${CX}" cy="${y + 15}" r="1" fill="${c.accent}"/>`,
        `<circle cx="${CX}" cy="${y + 20}" r="1" fill="${c.accent}"/>`,
      ];
      parts.push(neck, placket, ...buttons);
    } else {
      // спина: кокетка-шов и короткая складка
      const yoke = `<path d="M ${l} ${y + 4} Q ${CX} ${y + 6.5} ${r} ${y + 4}" fill="none" stroke="${darken(c.primary, 0.72)}" stroke-width="${LINE}"/>`;
      parts.push(yoke);
    }
    // боковые швы-тени (мягко обозначают силуэт)
    const hip = m.torso.hipY;
    const half = m.torso.halfAt(hip) - 1.2;
    const shade = darken(c.primary, 0.78);
    const seams = [
      `<path d="M ${CX - half} ${y + 8} Q ${CX - half - 1} ${hip} ${CX - half + 1} ${m.torso.bottomY - 2}" fill="none" stroke="${shade}" stroke-width="${LINE}"/>`,
      `<path d="M ${CX + half} ${y + 8} Q ${CX + half + 1} ${hip} ${CX + half - 1} ${m.torso.bottomY - 2}" fill="none" stroke="${shade}" stroke-width="${LINE}"/>`,
    ];
    parts.push(...seams, this.belt(c, m));
    return parts.join("\n  ");
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.dress(m, c, true));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.dress(m, c, false));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.dress(m, c, true));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
