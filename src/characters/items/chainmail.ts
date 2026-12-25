/** Кольчуга: плетёные кольца на торсе и рукавах, кольчужный ворот, пояс. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import { CX, type BodyMetrics } from "../metrics";
import { darken } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Chainmail extends ItemBase {
  override readonly kind = "outfit";
  override readonly colors: ItemPalette = { primary: "#8d949c", secondary: "#7b828a", accent: "#6a4a2a" };

  override torsoFill(_p: CharacterParams, c: ItemPalette): string {
    return c.primary;
  }

  /** Кольца в прямоугольнике (обрезаются клипом снаружи). */
  private ringGrid(x0: number, y0: number, x1: number, y1: number, c: ItemPalette): string {
    const ring = darken(c.primary, 0.7);
    const shine = darken(c.primary, 0.9);
    const rings: string[] = [];
    let row = 0;
    for (let y = y0; y <= y1; y += 3) {
      for (let x = x0 + (row % 2 ? 1.5 : 0); x <= x1; x += 3) {
        rings.push(`<circle cx="${x}" cy="${y}" r="1.05" fill="${(row + Math.round(x)) % 4 === 0 ? shine : ring}"/>`);
      }
      row++;
    }
    return rings.join("");
  }

  private mail(m: BodyMetrics, uid: string, c: ItemPalette): string {
    const hm = m.torso.halfAt(m.torso.hipY);
    const rings = this.ringGrid(CX - hm + 1.5, m.torso.topY + 4, CX + hm - 1, m.torso.bottomY - 3, c);
    return this.torsoClip(uid, m, rings);
  }

  /** Кольчужный ворот-капюшончик у шеи (залитая масса с окантовкой). */
  private collar(m: BodyMetrics, c: ItemPalette): string {
    const sl = m.torso.shoulderL;
    const sr = m.torso.shoulderR;
    return [
      `<path d="M ${sl.x + 3} ${m.torso.topY + 1} Q ${CX} ${m.torso.topY + 8} ${sr.x - 3} ${m.torso.topY + 1} L ${sr.x - 5} ${m.torso.topY - 0.5} Q ${CX} ${m.torso.topY + 4} ${sl.x + 5} ${m.torso.topY - 0.5} Z" fill="${darken(c.primary, 0.82)}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
    ].join("\n  ");
  }

  private body(m: BodyMetrics, uid: string, c: ItemPalette): string {
    return [
      this.mail(m, uid, c),
      this.collar(m, c),
      this.belt(c, m),
    ].join("\n  ");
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
