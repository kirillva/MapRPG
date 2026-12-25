/** Секира: деревянное древко + стальная бородатая голова с тыльным шипом. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { darken, lighten } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Axe extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#9aa0a6", secondary: "#6a4a2a", accent: "#4a4a52" };

  private axe(hand: { x: number; y: number }, c: ItemPalette): string {
    const { x, y } = hand;
    const wrap = darken(c.secondary, 0.85);
    return [
      // древко — цилиндр с бликом по центру
      `<rect x="${x - 1}" y="${y - 16}" width="2" height="22" rx="1" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      `<rect x="${x - 0.3}" y="${y - 14.5}" width="0.6" height="19" fill="${lighten(c.secondary, 0.3)}"/>`,
      // головё: крупный клинок-полумесяц (как в референсе 8.png)
      `<path d="M ${x + 1} ${y - 18} C ${x + 9} ${y - 16} ${x + 9} ${y - 6} ${x + 1} ${y - 5} Z" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      // светлая кромка лезвия
      `<path d="M ${x + 7.4} ${y - 15.2} C ${x + 8.4} ${y - 12.6} ${x + 8.2} ${y - 9.6} ${x + 7.2} ${y - 7.8} C ${x + 7.7} ${y - 10.3} ${x + 7.7} ${y - 12.8} ${x + 7.4} ${y - 15.2} Z" fill="${lighten(c.primary, 0.4)}"/>`,
      // тыльный шип
      `<path d="M ${x - 1} ${y - 15} L ${x - 5} ${y - 12} L ${x - 1} ${y - 9} Z" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      // обмотка древла
      `<rect x="${x - 1}" y="${y + 1}" width="2" height="0.8" fill="${wrap}"/>`,
      `<rect x="${x - 1}" y="${y + 2.6}" width="2" height="0.8" fill="${wrap}"/>`,
      `<rect x="${x - 1}" y="${y + 4.2}" width="2" height="0.8" fill="${wrap}"/>`,
    ].join("\n  ");
  }

  private single(hand: { x: number; y: number }, c: ItemPalette): ItemLayer[] {
    return this.layer("weaponRight", this.axe(hand, c), {
      handRight: { x: hand.x, y: hand.y + 1.5 },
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
