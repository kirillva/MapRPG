/** Лук: дуга + струна в ПРАВОЙ руке (слот weaponRight). */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Bow extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#6a4a2a", secondary: "#8a6a3a", accent: "#4a4a52" };

  private bow(hand: { x: number; y: number }, c: ItemPalette): string {
    return [
      `<path d="M ${hand.x} ${hand.y - 12} Q ${hand.x + 7} ${hand.y} ${hand.x} ${hand.y + 12}" fill="none" stroke="${c.primary}" stroke-width="${LINE}"/>`,
      `<path d="M ${hand.x} ${hand.y - 12} L ${hand.x} ${hand.y + 12}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      // обмотка рукояти — залитая форма без обводки
      `<rect x="${hand.x - 1.75}" y="${hand.y - 2.5}" width="3.5" height="5" fill="${c.secondary}"/>`,
    ].join("\n  ");
  }

  private single(hand: { x: number; y: number }, c: ItemPalette): ItemLayer[] {
    // кисть на обмотке рукояти лука (центр рукояти)
    return this.layer("weaponRight", this.bow(hand, c), {
      handRight: { x: hand.x, y: hand.y },
    });
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.single(m.torso.handRight, c);
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.single(m.torso.handRight, c);
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.single(m.torso.nearHand, c);
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
