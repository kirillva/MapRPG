/**
 * Шлем: стальной колпак, обод с заклёпками, наносник, нащёчники (front)
 * и кольчужная/стальная бармица под ним (headwearBack).
 */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { darken } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Helm extends ItemBase {
  override readonly kind = "headwear";
  override readonly colors: ItemPalette = { primary: "#9aa0a6", secondary: "#4a4a52", accent: "#6a4a2a" };

  /** Бармица: прикрывает шею/плечи за головой. */
  private aventail(m: BodyMetrics, c: ItemPalette): string {
    const h = m.head;
    const y0 = h.cy + h.ry * 0.45;
    const y1 = m.torso.topY + 6;
    const wTop = h.rx * 0.92;
    const wBot = h.rx * 1.12;
    return [
      `<path d="M ${h.cx - wTop} ${y0} Q ${h.cx} ${y0 + 4} ${h.cx + wTop} ${y0} L ${h.cx + wBot} ${y1} Q ${h.cx} ${y1 + 4.5} ${h.cx - wBot} ${y1} Z" fill="${darken(c.primary, 0.74)}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
      // чернь-кольчужные штрихи (мелкие заливки без обводки)
      `<path d="M ${h.cx - wTop + 2} ${y0 + 3} H ${h.cx + wTop - 2} M ${h.cx - wBot + 3} ${y1 - 2} H ${h.cx + wBot - 3}" stroke="${darken(c.primary, 0.55)}" stroke-width="${LINE}"/>`,
    ].join("\n  ");
  }

  private helm(m: BodyMetrics, uid: string, c: ItemPalette, view: "front" | "back" | "side"): string {
    const h = m.head;
    const parts: string[] = [this.headCap(uid, m, c.primary)];
    // обод по линии лба (залитая форма без обводки — мелкая деталь)
    const bandY = h.foreheadY - 2.4;
    parts.push(
      `<rect x="${h.cx - h.rx - 0.6}" y="${bandY}" width="${h.rx * 2 + 1.2}" height="2.8" fill="${c.secondary}"/>`,
      `<circle cx="${h.cx - h.rx * 0.55}" cy="${bandY + 1.4}" r="0.85" fill="${c.primary}"/>`,
      `<circle cx="${h.cx + h.rx * 0.55}" cy="${bandY + 1.4}" r="0.85" fill="${c.primary}"/>`,
    );
    if (view === "front") {
      // наносник по центру
      parts.push(
        `<rect x="${h.cx - 1}" y="${h.foreheadY - 1}" width="2" height="${h.ry * 0.68}" rx="0.8" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      );
      // нащёчники (зеркально)
      for (const sign of [-1, 1]) {
        const xOut = h.cx + sign * (h.rx - 0.2);
        const xIn = h.cx + sign * (h.rx * 0.58);
        const y0 = h.foreheadY + 1;
        const y1 = h.cy + h.ry * 0.7;
        parts.push(
          `<path d="M ${xOut} ${y0} L ${xIn} ${y0} Q ${xIn - sign * 1.2} ${h.cy + 2} ${xIn + sign * 1} ${y1} Q ${xOut - sign * 1.6} ${y1 + 0.6} ${xOut} ${y1 - 1} Z" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
          `<circle cx="${xOut - sign * 2}" cy="${y0 + 3}" r="0.85" fill="${c.secondary}"/>`,
        );
      }
    } else if (view === "side") {
      // профиль лицом влево: наносник у переднего края
      const x = h.cx - h.rx * 0.62;
      parts.push(
        `<rect x="${x - 1}" y="${h.foreheadY - 1}" width="2" height="${h.ry * 0.66}" rx="0.8" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
        // задняя пластина-налобник
        `<path d="M ${h.cx + h.rx * 0.35} ${h.cy - h.ry * 0.96} Q ${h.cx + h.rx * 0.95} ${h.cy - 2} ${h.cx + h.rx * 0.72} ${h.cy + h.ry * 0.55} Q ${h.cx + h.rx * 0.35} ${h.cy + 2} ${h.cx + h.rx * 0.25} ${h.cy - 2}" fill="${c.secondary}"/>`,
      );
    } else {
      // спина: центральный гребень
      parts.push(
        `<path d="M ${h.cx} ${h.cy - h.ry - 1} V ${h.foreheadY - 2}" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
      );
    }
    return parts.join("\n  ");
  }

  private build(m: BodyMetrics, uid: string, c: ItemPalette, view: "front" | "back" | "side"): ItemLayer[] {
    return [
      ...this.layer("headwearBack", this.aventail(m, c)),
      ...this.layer("headwear", this.helm(m, uid, c, view)),
    ];
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.build(m, uid, c, "front");
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.build(m, uid, c, "back");
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.build(m, uid, c, "side");
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
