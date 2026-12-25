/** Мантия: широкие рукава-колокол, V-воротник, пояс-кушак, кайма по подолу. */
import { LINE } from "../params";
import { CX, type BodyMetrics } from "../metrics";
import { darken } from "../../utils/color";
import type { CharacterParams } from "../params";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Robe extends ItemBase {
  override readonly kind = "outfit";
  override readonly colors: ItemPalette = { primary: "#4a5a8c", secondary: "#7c8cc0", accent: "#6a4a2a" };

  override torsoFill(_p: CharacterParams, c: ItemPalette): string {
    return c.primary;
  }

  private dress(m: BodyMetrics, uid: string, c: ItemPalette, withCollar: boolean): string {
    const parts: string[] = [];
    // воротник — залитая лента (не линия), как цветовые массы в референсах
    if (withCollar) {
      const collar = `<path d="M ${m.torso.shoulderL.x + 3} ${m.torso.topY + 1} L ${CX} ${m.torso.topY + 10} L ${m.torso.shoulderR.x - 3} ${m.torso.topY + 1} L ${m.torso.shoulderR.x - 5} ${m.torso.topY + 1} L ${CX} ${m.torso.topY + 5} L ${m.torso.shoulderL.x + 5} ${m.torso.topY + 1} Z" fill="${c.secondary}"/>`;
      parts.push(collar);
      // передняя планка-разрез с отделкой
      parts.push(
        `<path d="M ${CX} ${m.torso.topY + 10} V ${m.torso.hipY}" stroke="${darken(c.primary, 0.72)}" stroke-width="${LINE}"/>`,
        `<path d="M ${CX - 1.8} ${m.torso.topY + 12} V ${m.torso.bottomY - 4}" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
        `<path d="M ${CX + 1.8} ${m.torso.topY + 12} V ${m.torso.bottomY - 4}" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
      );
    } else {
      // спина: складка от ворота
      parts.push(
        `<path d="M ${CX} ${m.torso.topY + 4} V ${m.torso.hipY}" stroke="${darken(c.primary, 0.72)}" stroke-width="${LINE}"/>`,
      );
    }

    // кайма по подолу (по клипу торса, чтобы повторять силуэт)
    const hemHalf = m.torso.halfAt(m.torso.hipY) + 6;
    const hem = this.torsoClip(
      uid,
      m,
      `<rect x="${CX - hemHalf}" y="${m.torso.bottomY - 4}" width="${hemHalf * 2}" height="5" fill="${darken(c.primary, 0.78)}"/>` +
        `<rect x="${CX - hemHalf}" y="${m.torso.bottomY - 5.2}" width="${hemHalf * 2}" height="1.2" fill="${c.secondary}"/>`,
    );
    parts.push(hem, this.belt(c, m));
    return parts.join("\n  ");
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.dress(m, uid, c, true));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.dress(m, uid, c, false));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.dress(m, uid, c, true));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
