/** Одноручный меч: клинок с fuller'ом, гарда, обмотанная рукоять, навершие. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { darken, lighten } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Sword extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#b8bec6", secondary: "#6a4a2a", accent: "#8a3a3a" };

  private sword(hand: { x: number; y: number }, c: ItemPalette): string {
    const { x, y } = hand;
    const fuller = darken(c.primary, 0.8);
    const wrap = darken(c.secondary, 0.85);
    return [
      // клинок с остриём
      `<path d="M ${x - 1.75} ${y - 22} L ${x} ${y - 27} L ${x + 1.75} ${y - 22} L ${x + 1.75} ${y - 5} L ${x - 1.75} ${y - 5} Z" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      // fuller — борозда клинка
      `<rect x="${x - 0.5}" y="${y - 21}" width="1" height="15" fill="${fuller}"/>`,
      // светлая кромка клинка (залитый блик без обводки)
      `<path d="M ${x - 1.4} ${y - 21.5} L ${x - 0.3} ${y - 25.5} L ${x - 0.2} ${y - 6} L ${x - 1.1} ${y - 6} Z" fill="${lighten(c.primary, 0.35)}"/>`,
      // гарда с чуть выгнутыми концами
      `<path d="M ${x - 4.4} ${y - 5.8} Q ${x} ${y - 4.4} ${x + 4.4} ${y - 5.8} L ${x + 3.7} ${y - 3.6} Q ${x} ${y - 2.6} ${x - 3.7} ${y - 3.6} Z" fill="${c.accent}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
      // рукоять с обмоткой
      `<rect x="${x - 1}" y="${y - 3.2}" width="2" height="4.2" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      `<rect x="${x - 1}" y="${y - 2.4}" width="2" height="0.8" fill="${wrap}"/>`,
      `<rect x="${x - 1}" y="${y - 1.1}" width="2" height="0.8" fill="${wrap}"/>`,
      // навершие с бликом
      `<circle cx="${x}" cy="${y + 1.5}" r="1.5" fill="${c.accent}"/>`,
      `<circle cx="${x - 0.4}" cy="${y + 1.1}" r="0.5" fill="${lighten(c.accent, 0.35)}"/>`,
    ].join("\n  ");
  }

  private single(hand: { x: number; y: number }, c: ItemPalette): ItemLayer[] {
    // кисть садится на рукоять: её центр между гардой и навершием
    const grip = { x: hand.x, y: hand.y - 1 };
    return this.layer("weaponRight", this.sword(hand, c), { handRight: grip });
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
