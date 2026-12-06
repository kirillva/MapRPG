/** Кольчуга: мелкая сетка колец в тон стали по клипу торса + пояс. */
import { CX, type BodyMetrics } from "../metrics";
import type { CharacterParams } from "../params";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

import { darken } from "../../utils/color";

export class Chainmail extends ItemBase {
  override readonly kind = "outfit";
  override readonly colors: ItemPalette = { primary: "#8d949c", secondary: "#7b828a", accent: "#6a4a2a" };

  override torsoFill(_p: CharacterParams, c: ItemPalette): string {
    return c.primary;
  }

  private mail(m: BodyMetrics, uid: string, c: ItemPalette): string {
    const hm = m.torso.halfAt(m.torso.hipY);
    const ring = darken(c.primary, 0.72);
    const rings: string[] = [];
    let row = 0;
    for (let y = m.torso.topY + 4; y <= m.torso.bottomY - 3; y += 3) {
      for (let x = CX - hm + 1.5 + (row % 2 ? 1.5 : 0); x <= CX + hm - 1; x += 3) {
        // кольца — залитые точки (мелкая деталь без обводки)
        rings.push(`<circle cx="${x}" cy="${y}" r="1.1" fill="${ring}"/>`);
      }
      row++;
    }
    return this.torsoClip(uid, m, rings.join(""));
  }

  private body(m: BodyMetrics, uid: string, c: ItemPalette): string {
    return `${this.mail(m, uid, c)}\n  ${this.belt(c, m)}`;
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.body(m, uid, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.body(m, uid, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.body(m, uid, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
