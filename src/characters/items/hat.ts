/** Шляпа: кепка по клипу головы + поля. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Hat extends ItemBase {
  override readonly kind = "headwear";
  override readonly colors: ItemPalette = { primary: "#8a6a3a", secondary: "#6a4a2a", accent: "#4a4a52" };

  private hat(m: BodyMetrics, uid: string, c: ItemPalette): string {
    const brim = `<ellipse cx="${m.head.cx}" cy="${m.head.foreheadY}" rx="${m.head.rx * 1.5}" ry="2.5" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
    return `${this.headCap(uid, m, c.primary)}\n  ${brim}`;
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwear", this.hat(m, uid, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwear", this.hat(m, uid, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwear", this.hat(m, uid, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
