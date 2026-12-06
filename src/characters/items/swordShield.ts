/** Меч + щит: щит в левой кисти, меч в правой (клинок вверх + гарда). */
import { OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class SwordShield extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#b8bec6", secondary: "#6a4a2a", accent: "#8a3a3a" };

  private gear(m: BodyMetrics, c: ItemPalette): string {
    const handL = m.torso.hands[0];
    const handR = m.torso.hands[m.torso.hands.length - 1];
    return [
      `<ellipse cx="${handL.x}" cy="${handL.y}" rx="5" ry="6" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="2"/>`,
      `<circle cx="${handL.x}" cy="${handL.y}" r="1.5" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="1"/>`,
      `<rect x="${handR.x - 1.25}" y="${handR.y - 16}" width="2.5" height="13" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="1"/>`,
      `<rect x="${handR.x - 3.5}" y="${handR.y - 4}" width="7" height="2" fill="${c.accent}" stroke="${OUTLINE}" stroke-width="1"/>`,
    ].join("\n  ");
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("front", this.gear(m, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("behind-body", this.gear(m, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("front", this.gear(m, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
