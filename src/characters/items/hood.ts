/** Капюшон: увеличенный контур головы за ней. */
import type { CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Hood extends ItemBase {
  override readonly kind = "headwear";
  override readonly colors: ItemPalette = { primary: "#5d4a7c", secondary: "#4a3a5c", accent: "#3f3f46" };

  private hood(m: BodyMetrics, c: ItemPalette): string {
    return m.head.contour(c.primary, 1.25);
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("behind-head", this.hood(m, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("behind-head", this.hood(m, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("behind-head", this.hood(m, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
