/** Копьё: длинное древко + leaf-клинок по оси древка + булав на затыльнике. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { lighten } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Spear extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#b8bec6", secondary: "#6a4a2a", accent: "#4a4a52" };

  private shaft(m: BodyMetrics): { x1: number; y1: number; x2: number; y2: number; len: number; ang: number } {
    const h = m.view === "side" ? m.torso.nearHand : m.torso.handRight;
    const x1 = h.x + 2;
    const y1 = h.y + 10;
    const x2 = h.x - 2;
    const y2 = h.y - 26;
    return {
      x1,
      y1,
      x2,
      y2,
      len: Math.hypot(x2 - x1, y2 - y1),
      ang: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI,
    };
  }

  /** Точка на оси копья на заданной высоте. */
  private pointOnShaft(s: { x1: number; y1: number; x2: number; y2: number }, y: number): { x: number; y: number } {
    const t = (y - s.y1) / (s.y2 - s.y1);
    return { x: s.x1 + (s.x2 - s.x1) * t, y };
  }

  private spear(m: BodyMetrics, c: ItemPalette): ItemLayer[] {
    const s = this.shaft(m);
    const hand = m.view === "side" ? m.torso.nearHand : m.torso.handRight;
    const w = 2;
    const shaft = [
      // древко с бликом
      `<rect x="${s.x1}" y="${s.y1 - w / 2}" width="${s.len}" height="${w}" rx="${w / 2}" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="${LINE}" transform="rotate(${s.ang} ${s.x1} ${s.y1})"/>`,
      `<rect x="${s.x1 + 2}" y="${s.y1 - w / 2 + 0.45}" width="${s.len - 3}" height="0.5" fill="${lighten(c.secondary, 0.3)}" transform="rotate(${s.ang} ${s.x1} ${s.y1})"/>`,
      // перевязь под наконечником
      `<rect x="${s.x2 + 3.5}" y="${s.y2 - w / 2 - 0.35}" width="2" height="${w + 0.7}" fill="${c.accent}" transform="rotate(${s.ang} ${s.x1} ${s.y1})"/>`,
    ].join("\n  ");
    return [
      ...this.layer("weaponRight", shaft, {
        // копьё двуручное: обе кисти на древке
        handRight: this.pointOnShaft(s, hand.y),
        handLeft: this.pointOnShaft(s, hand.y - 8),
      }),
      ...this.layer(
        "weaponRight",
        [
          `<g transform="rotate(${s.ang} ${s.x2} ${s.y2})">
  <path d="M ${s.x2} ${s.y2 - 7} L ${s.x2 + 2} ${s.y2} L ${s.x2} ${s.y2 + 4} L ${s.x2 - 2} ${s.y2} Z" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>
  <path d="M ${s.x2} ${s.y2 - 5.5} L ${s.x2 + 0.8} ${s.y2 - 0.5} L ${s.x2} ${s.y2 + 2.5} Z" fill="${lighten(c.primary, 0.4)}"/>
</g>`,
          `<circle cx="${s.x1}" cy="${s.y1}" r="1.3" fill="${c.accent}"/>`,
        ].join("\n  "),
      ),
    ];
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.spear(m, c);
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.spear(m, c);
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.spear(m, c);
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
