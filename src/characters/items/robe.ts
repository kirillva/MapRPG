/** Мантия: залп + V-образный воротник по плечам + пояс. */
import { CX, type BodyMetrics } from "../metrics";
import type { CharacterParams } from "../params";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Robe extends ItemBase {
  override readonly kind = "outfit";
  override readonly colors: ItemPalette = { primary: "#4a5a8c", secondary: "#7c8cc0", accent: "#6a4a2a" };

  override torsoFill(_p: CharacterParams, c: ItemPalette): string {
    return c.primary;
  }

  private dress(m: BodyMetrics, c: ItemPalette, withCollar: boolean): string {
    // воротник — залитая лента (не линия), как цветовые массы в референсах
    const collar = withCollar
      ? `<path d="M ${m.torso.shoulderL.x + 3} ${m.torso.topY + 1} L ${CX} ${m.torso.topY + 9} L ${m.torso.shoulderR.x - 3} ${m.torso.topY + 1} L ${m.torso.shoulderR.x - 5} ${m.torso.topY + 1} L ${CX} ${m.torso.topY + 5} L ${m.torso.shoulderL.x + 5} ${m.torso.topY + 1} Z" fill="${c.secondary}"/>`
      : "";
    return [collar, this.belt(c, m)].filter(Boolean).join("\n  ");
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
