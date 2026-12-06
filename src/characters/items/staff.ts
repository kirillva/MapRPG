/** Посох: диагональ от кисти выше головы + камень на верху. */
import { OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Staff extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#6a4a2a", secondary: "#8a6a3a", accent: "#3f6472" };

  private rod(m: BodyMetrics, c: ItemPalette): string {
    const hand = m.torso.hands[m.torso.hands.length - 1];
    return [
      `<path d="M ${hand.x + 1} ${hand.y + 6} L ${hand.x - 3} ${m.torso.topY - 6}" fill="none" stroke="${c.primary}" stroke-width="2.5"/>`,
      `<circle cx="${hand.x - 3}" cy="${m.torso.topY - 7}" r="2" fill="${c.accent}" stroke="${OUTLINE}" stroke-width="1"/>`,
    ].join("\n  ");
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("front", this.rod(m, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("behind-body", this.rod(m, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("front", this.rod(m, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
