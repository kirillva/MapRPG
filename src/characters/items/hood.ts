/**
 * Капюшон: объёмный чепец с подкладкой, мантия на плечах и застёжка.
 * Спереди/в профиль — U-образная рамка вокруг лица, сзади — глухой колпак.
 */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import { CX, type BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Hood extends ItemBase {
  override readonly kind = "headwear";
  override readonly colors: ItemPalette = { primary: "#5d4a7c", secondary: "#4a3a5c", accent: "#b08a4a" };

  private outer(m: BodyMetrics, c: ItemPalette): string {
    return [
      m.head.contour(c.primary, 1.38),
      m.head.contour(c.secondary, 1.2),
    ].join("\n  ");
  }

  private mantle(m: BodyMetrics, c: ItemPalette, withClasp: boolean): string {
    const sl = m.torso.shoulderL;
    const sr = m.torso.shoulderR;
    const y = m.torso.shoulderY;
    const man = `<path d="M ${sl.x - 4} ${y + 3.5} Q ${CX} ${y + 13} ${sr.x + 4} ${y + 3.5} L ${sr.x + 1} ${m.torso.topY + 0.5} L ${sl.x - 1} ${m.torso.topY + 0.5} Z" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
    const trim = `<path d="M ${sl.x - 1.5} ${y + 5} Q ${CX} ${y + 11.5} ${sr.x + 1.5} ${y + 5}" fill="none" stroke="${c.primary}" stroke-width="${LINE}"/>`;
    const clasp = withClasp
      ? `<circle cx="${CX}" cy="${y + 8.2}" r="1.8" fill="${c.accent}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`
      : "";
    return [man, trim, clasp].filter(Boolean).join("\n  ");
  }

  /** U-образная рамка капюшона вокруг лица (front). */
  private frontShell(m: BodyMetrics, c: ItemPalette): string {
    const h = m.head;
    const rox = h.rx * 1.32;
    const roy = h.ry * 1.32;
    const rix = h.rx * 0.84;
    const riy = h.ry * 0.98;
    const d = [
      `M ${h.cx - rox * 0.82} ${h.cy + roy * 0.68}`,
      `A ${rox} ${roy} 0 1 1 ${h.cx + rox * 0.82} ${h.cy + roy * 0.68}`,
      `L ${h.cx + rix * 0.8} ${h.cy + riy * 0.72}`,
      `A ${rix} ${riy} 0 1 0 ${h.cx - rix * 0.8} ${h.cy + riy * 0.72}`,
      "Z",
    ].join(" ");
    return [
      `<path d="${d}" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
      // складка-тень у виска
      `<path d="M ${h.cx - rox * 0.55} ${h.cy - roy * 0.75} Q ${h.cx} ${h.cy - roy - 1} ${h.cx + rox * 0.55} ${h.cy - roy * 0.75}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
    ].join("\n  ");
  }

  /** Профиль: колпак закрывает верх и затылок, лицо открыто. */
  private sideShell(m: BodyMetrics, c: ItemPalette, uid: string): string {
    const h = m.head;
    const top = h.cy - h.ry - 1;
    const capH = h.foreheadY - top;
    const backX = h.cx + h.rx * 0.22;
    return [
      `<clipPath id="${uid}-hood">${h.contour("#000000")}</clipPath>`,
      `<g clip-path="url(#${uid}-hood)">`,
      `  <rect x="${h.cx - h.rx - 2}" y="${top}" width="${h.rx * 2 + 4}" height="${capH}" fill="${c.primary}"/>`,
      `  <rect x="${backX}" y="${top}" width="${h.rx * 2}" height="${h.ry * 2 + 4}" fill="${c.primary}"/>`,
      `</g>`,
      // шов-складка от макушки к затылку
      `<path d="M ${h.cx - h.rx * 0.2} ${top + 1} Q ${h.cx + h.rx * 0.5} ${h.cy - h.ry * 0.4} ${h.cx + h.rx * 0.3} ${h.cy - 1}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
    ].join("\n  ");
  }

  /** Зад: глухой колпак с гребнем и швами. */
  private backShell(m: BodyMetrics, c: ItemPalette): string {
    const h = m.head;
    const shell = h.contour(c.primary, 1.26);
    const seam = `<path d="M ${h.cx} ${h.cy - h.ry * 1.25} V ${h.cy + h.ry * 0.9}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`;
    const folds = [
      `<path d="M ${h.cx - h.rx * 0.65} ${h.cy - h.ry * 0.55} Q ${h.cx - h.rx * 0.35} ${h.cy} ${h.cx - h.rx * 0.45} ${h.cy + h.ry * 0.65}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
      `<path d="M ${h.cx + h.rx * 0.65} ${h.cy - h.ry * 0.55} Q ${h.cx + h.rx * 0.35} ${h.cy} ${h.cx + h.rx * 0.45} ${h.cy + h.ry * 0.65}" fill="none" stroke="${c.secondary}" stroke-width="${LINE}"/>`,
    ];
    return [shell, seam, ...folds].join("\n  ");
  }

  private build(m: BodyMetrics, uid: string, c: ItemPalette, view: "front" | "back" | "side"): ItemLayer[] {
    if (view === "back") {
      return this.layer("headwear", `${this.backShell(m, c)}\n  ${this.mantle(m, c, false)}`);
    }
    if (view === "side") {
      return [
        ...this.layer("headwearBack", `${this.outer(m, c)}\n  ${this.mantle(m, c, false)}`),
        ...this.layer("headwear", this.sideShell(m, c, uid)),
      ];
    }
    return [
      ...this.layer("headwearBack", `${this.outer(m, c)}\n  ${this.mantle(m, c, true)}`),
      ...this.layer("headwear", this.frontShell(m, c)),
    ];
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.build(m, uid, c, "front");
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.build(m, uid, c, "back");
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.build(m, uid, c, "side");
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
