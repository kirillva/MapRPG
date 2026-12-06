/** Капюшон: залитый чепец вокруг головы + мантия на плечах (цветовые массы). */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Hood extends ItemBase {
  override readonly kind = "headwear";
  override readonly colors: ItemPalette = { primary: "#5d4a7c", secondary: "#4a3a5c", accent: "#3f3f46" };

  private hood(m: BodyMetrics, c: ItemPalette): string {
    const cap = m.head.contour(c.primary, 1.35);
    const sl = m.torso.shoulderL;
    const sr = m.torso.shoulderR;
    const mantle = `<path d="M ${sl.x - 3} ${m.torso.shoulderY + 4} Q ${m.head.cx} ${m.torso.shoulderY + 12} ${sr.x + 3} ${m.torso.shoulderY + 4} L ${sr.x + 1} ${m.torso.topY} L ${sl.x - 1} ${m.torso.topY} Z" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
    return `${cap}\n${mantle}`;
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwearBack", this.hood(m, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwearBack", this.hood(m, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwearBack", this.hood(m, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
