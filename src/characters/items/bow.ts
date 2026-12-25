/** Лук: дуга + струна в ПРАВОЙ руке (слот weaponRight). */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { darken, lighten } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Bow extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#6a4a2a", secondary: "#8a6a3a", accent: "#4a4a52" };

  private bow(hand: { x: number; y: number }, c: ItemPalette): string {
    const { x, y } = hand;
    return [
      // дуга лука с рекурсивным концом
      `<path d="M ${x} ${y - 13} Q ${x + 7.5} ${y - 7} ${x + 4.5} ${y} Q ${x + 7.5} ${y + 7} ${x} ${y + 13}" fill="none" stroke="${c.primary}" stroke-width="${LINE}" stroke-linecap="round"/>`,
      // блик по внешней стороне дуги
      `<path d="M ${x + 1.5} ${y - 10} Q ${x + 5.5} ${y - 5} ${x + 3.6} ${y}" fill="none" stroke="${lighten(c.primary, 0.3)}" stroke-width="${LINE}"/>`,
      // струна
      `<path d="M ${x} ${y - 13} L ${x} ${y + 13}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      // обмотка рукояти — залитая форма без обводки
      `<rect x="${x - 1.75}" y="${y - 3}" width="3.5" height="6" fill="${c.secondary}"/>`,
      `<rect x="${x - 1.75}" y="${y - 1.8}" width="3.5" height="0.8" fill="${darken(c.secondary, 0.72)}"/>`,
      `<rect x="${x - 1.75}" y="${y + 1}" width="3.5" height="0.8" fill="${darken(c.secondary, 0.72)}"/>`,
      // наконечники-усики
      `<circle cx="${x}" cy="${y - 13}" r="1" fill="${c.accent}"/>`,
      `<circle cx="${x}" cy="${y + 13}" r="1" fill="${c.accent}"/>`,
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
