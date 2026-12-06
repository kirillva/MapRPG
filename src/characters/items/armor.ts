/** Броня: стальной залп + наплечники по плечам + пояс. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Armor extends ItemBase {
  override readonly kind = "outfit";
  override readonly colors: ItemPalette = { primary: "#9aa0a6", secondary: "#848b94", accent: "#6a4a2a" };

  override torsoFill(_p: CharacterParams, c: ItemPalette): string {
    return c.primary;
  }

  private pad(x: number, m: BodyMetrics): string {
    return `<circle cx="${x}" cy="${m.torso.shoulderY + 2}" r="5" fill="${this.colors.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
  }

  private frontBody(m: BodyMetrics, c: ItemPalette): string {
    const seam = `<path d="M ${m.torso.shoulderL.x + 2} ${m.torso.topY + 6} L ${m.torso.shoulderR.x - 2} ${m.torso.topY + 6}" stroke="${c.secondary}" stroke-width="${LINE}"/>`;
    return `${this.pad(m.torso.shoulderL.x, m)}\n${this.pad(m.torso.shoulderR.x, m)}\n${seam}\n${this.belt(c, m)}`;
  }

  private sideBody(m: BodyMetrics, c: ItemPalette): string {
    return `${this.pad(m.torso.shoulderL.x + 2, m)}\n${this.belt(c, m)}`;
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.frontBody(m, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.frontBody(m, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.sideBody(m, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
