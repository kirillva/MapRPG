/** Лук: дуга + струна в правой кисти. */
import { OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Bow extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#6a4a2a", secondary: "#8a6a3a", accent: "#4a4a52" };

  private bow(m: BodyMetrics, c: ItemPalette): string {
    const hand = m.torso.hands[m.torso.hands.length - 1];
    return [
      `<path d="M ${hand.x} ${hand.y - 9} Q ${hand.x + 5} ${hand.y} ${hand.x} ${hand.y + 9}" fill="none" stroke="${c.primary}" stroke-width="2"/>`,
      `<path d="M ${hand.x} ${hand.y - 9} L ${hand.x} ${hand.y + 9}" stroke="${OUTLINE}" stroke-width="0.8"/>`,
    ].join("\n  ");
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("front", this.bow(m, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("behind-body", this.bow(m, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("front", this.bow(m, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
