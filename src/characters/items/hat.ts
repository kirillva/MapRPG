/** Шляпа: тулья-коронка, лента с пряжкой и широкие поля. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { darken, lighten } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Hat extends ItemBase {
  override readonly kind = "headwear";
  override readonly colors: ItemPalette = { primary: "#8a6a3a", secondary: "#6a4a2a", accent: "#b08a4a" };

  private hat(m: BodyMetrics, c: ItemPalette): string {
    const h = m.head;
    const cx = h.cx;
    const w = h.rx * 0.98;
    const top = Math.max(2, h.cy - h.ry - 2);
    const baseY = h.foreheadY - 1;
    // Поля — ПОД тульёй: сначала тень-подкладка и овал полей,
    // затем коронка перекрывает центр полей (не овал поверх тульи).
    const brimShadow = `<ellipse cx="${cx}" cy="${h.foreheadY + 1.8}" rx="${h.rx * 1.48}" ry="2.7" fill="${darken(c.primary, 0.68)}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
    const brim = `<ellipse cx="${cx}" cy="${h.foreheadY + 0.7}" rx="${h.rx * 1.45}" ry="2.5" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
    // тулья: округлая коронка поверх полей
    const crown = `<path d="M ${cx - w} ${baseY} C ${cx - w * 1.02} ${top + 4} ${cx - w * 0.62} ${top} ${cx} ${top} C ${cx + w * 0.62} ${top} ${cx + w * 1.02} ${top + 4} ${cx + w} ${baseY} Z" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
    // лента вокруг тульи с пряжкой
    const band = `<path d="M ${cx - w + 0.8} ${baseY - 4.4} Q ${cx} ${baseY - 2.4} ${cx + w - 0.8} ${baseY - 4.4} L ${cx + w - 0.8} ${baseY - 1.2} Q ${cx} ${baseY + 0.8} ${cx - w + 0.8} ${baseY - 1.2} Z" fill="${c.secondary}"/>`;
    const buckle = `<rect x="${cx - 1.4}" y="${baseY - 4.1}" width="2.8" height="2.8" fill="${c.accent}"/>`;
    // блик на тулье
    const highlight = `<path d="M ${cx - w * 0.62} ${baseY - 3.4} C ${cx - w * 0.55} ${top + 4} ${cx - w * 0.3} ${top + 1.5} ${cx - w * 0.08} ${top + 1.2}" fill="none" stroke="${lighten(c.primary, 0.28)}" stroke-width="${LINE}"/>`;
    return [brimShadow, brim, crown, highlight, band, buckle].join("\n  ");
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwear", this.hat(m, c));
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwear", this.hat(m, c));
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.layer("headwear", this.hat(m, c));
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
