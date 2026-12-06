/** Кольчуга: мелкая сетка колец в тон стали по клипу торса + пояс. */
import { CX, type BodyMetrics } from "../metrics";
import type { CharacterParams } from "../params";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

function darken(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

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
        rings.push(`<circle cx="${x}" cy="${y}" r="1.1" fill="none" stroke="${ring}" stroke-width="0.7"/>`);
      }
      row++;
    }
    return this.torsoClip(uid, m, rings.join(""));
  }

  private body(m: BodyMetrics, uid: string, c: ItemPalette): string {
    return `${this.mail(m, uid, c)}\n  ${this.belt(c, m)}`;
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("body", this.body(m, uid, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("body", this.body(m, uid, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("body", this.body(m, uid, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
