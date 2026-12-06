/** Туника: залп + вырез горловины + пояс. */
import { LINE } from "../params";
import { CX, type BodyMetrics } from "../metrics";
import type { CharacterParams } from "../params";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Tunic extends ItemBase {
  override readonly kind = "outfit";
  override readonly colors: ItemPalette = { primary: "#8a9a5a", secondary: "#6a4a2a", accent: "#6a4a2a" };

  override torsoFill(_p: CharacterParams, c: ItemPalette): string {
    return c.primary;
  }

  private dress(m: BodyMetrics, c: ItemPalette, withNeck: boolean): string {
    const neck = withNeck
      ? `<path d="M ${CX - (m.torso.shoulderR.x - CX - 2)} ${m.torso.topY + 1} Q ${CX} ${m.torso.topY + 5} ${m.torso.shoulderR.x - 2} ${m.torso.topY + 1}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`
      : "";
    return [neck, this.belt(c, m)].filter(Boolean).join("\n  ");
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.dress(m, c, true));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.dress(m, c, false));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.dress(m, c, true));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
