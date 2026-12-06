/** Шлем: кепка по клипу головы + обод на линии лба. */
import { type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Helm extends ItemBase {
  override readonly kind = "headwear";
  override readonly colors: ItemPalette = { primary: "#9aa0a6", secondary: "#4a4a52", accent: "#6a4a2a" };

  private helm(m: BodyMetrics, uid: string, c: ItemPalette): string {
    // обод — залитая форма без обводки (мелкая деталь)
    const band = `<rect x="${m.head.cx - m.head.rx - 1}" y="${m.head.foreheadY - 2}" width="${m.head.rx * 2 + 2}" height="2.5" fill="${c.secondary}"/>`;
    return `${this.headCap(uid, m, c.primary)}\n  ${band}`;
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwear", this.helm(m, uid, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwear", this.helm(m, uid, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwear", this.helm(m, uid, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
