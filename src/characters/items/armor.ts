/** Броня: стальной панцирь, оплечья с заклёпками, наручи, горжет, пояс. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import { CX, type BodyMetrics } from "../metrics";
import { darken } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Armor extends ItemBase {
  override readonly kind = "outfit";
  override readonly colors: ItemPalette = { primary: "#9aa0a6", secondary: "#848b94", accent: "#6a4a2a" };

  override torsoFill(_p: CharacterParams, c: ItemPalette): string {
    return c.primary;
  }

  /** Оплечье: две пластины + заклёпка, привязано к плечу метрик. */
  private pad(x: number, m: BodyMetrics, c: ItemPalette): string {
    const y = m.torso.shoulderY + 0.5;
    return [
      `<ellipse cx="${x}" cy="${y}" rx="5.6" ry="4.8" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      `<path d="M ${x - 4.2} ${y + 1.2} Q ${x} ${y + 4.6} ${x + 4.2} ${y + 1.2}" fill="none" stroke="${darken(c.primary, 0.72)}" stroke-width="${LINE}"/>`,
      `<path d="M ${x - 4.4} ${y - 1.2} Q ${x} ${y - 4} ${x + 4.4} ${y - 1.2}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
      `<circle cx="${x}" cy="${y + 1.8}" r="1.05" fill="${c.secondary}"/>`,
    ].join("\n  ");
  }

  private frontBody(m: BodyMetrics, c: ItemPalette): string {
    const parts: string[] = [];
    // горжет (кольчужный/стальной ворот) поверх плеч
    const sl = m.torso.shoulderL;
    const sr = m.torso.shoulderR;
    parts.push(
      `<path d="M ${sl.x + 4} ${m.torso.topY + 1} Q ${CX} ${m.torso.topY + 9} ${sr.x - 4} ${m.torso.topY + 1} L ${sr.x - 6} ${m.torso.topY - 0.5} Q ${CX} ${m.torso.topY + 5} ${sl.x + 6} ${m.torso.topY - 0.5} Z" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
    );
    // центральный гребень кирасы и заклёпки
    const top = m.torso.topY + 10;
    const bottom = m.torso.hipY - 1;
    parts.push(
      `<path d="M ${CX} ${top} V ${bottom}" stroke="${darken(c.primary, 0.68)}" stroke-width="${LINE}"/>`,
      `<path d="M ${CX - 7} ${top + 2} Q ${CX - 9} ${m.torso.hipY - 4} ${CX - 4} ${bottom}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
      `<path d="M ${CX + 7} ${top + 2} Q ${CX + 9} ${m.torso.hipY - 4} ${CX + 4} ${bottom}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
      `<circle cx="${CX - 4.5}" cy="${top + 1.5}" r="1.05" fill="${darken(c.primary, 0.7)}"/>`,
      `<circle cx="${CX + 4.5}" cy="${top + 1.5}" r="1.05" fill="${darken(c.primary, 0.7)}"/>`,
    );
    parts.push(this.pad(sl.x, m, c), this.pad(sr.x, m, c), this.belt(c, m));
    return parts.join("\n  ");
  }

  private backBody(m: BodyMetrics, c: ItemPalette): string {
    const sl = m.torso.shoulderL;
    const sr = m.torso.shoulderR;
    const parts: string[] = [];
    parts.push(
      // воротник сзади
      `<path d="M ${sl.x + 4} ${m.torso.topY + 1} Q ${CX} ${m.torso.topY + 6} ${sr.x - 4} ${m.torso.topY + 1}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
      // вертикальный шов и поперечные пластины спины
      `<path d="M ${CX} ${m.torso.topY + 5} V ${m.torso.hipY - 1}" stroke="${darken(c.primary, 0.68)}" stroke-width="${LINE}"/>`,
      `<path d="M ${CX - m.torso.halfAt(m.torso.hipY - 3) + 2} ${m.torso.hipY - 4} H ${CX + m.torso.halfAt(m.torso.hipY - 3) - 2}" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
      this.pad(sl.x, m, c),
      this.pad(sr.x, m, c),
      this.belt(c, m),
    );
    return parts.join("\n  ");
  }

  private sideBody(m: BodyMetrics, c: ItemPalette): string {
    const parts: string[] = [];
    parts.push(
      `<path d="M ${CX + 2} ${m.torso.topY + 6} V ${m.torso.hipY - 1}" stroke="${darken(c.primary, 0.68)}" stroke-width="${LINE}"/>`,
      this.pad(m.torso.shoulderL.x + 1.5, m, c),
      this.belt(c, m),
    );
    return parts.join("\n  ");
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.frontBody(m, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.backBody(m, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("outfit", this.sideBody(m, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
