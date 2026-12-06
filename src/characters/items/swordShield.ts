/**
 * Меч + щит: меч в ПРАВОЙ руке персонажа, щит в левой.
 * Кисти — собственные hand-части оружия (з-индекс их задаёт VIEW_ORDER).
 */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { darken } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class SwordShield extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#b8bec6", secondary: "#6a4a2a", accent: "#8a3a3a" };

  private sword(hand: { x: number; y: number }, c: ItemPalette): string {
    return [
      `<rect x="${hand.x - 1.75}" y="${hand.y - 22}" width="3.5" height="18" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      // fuller — борозда клинка
      `<rect x="${hand.x - 0.5}" y="${hand.y - 21}" width="1" height="15" fill="${darken(c.primary, 0.8)}"/>`,
      `<rect x="${hand.x - 4.5}" y="${hand.y - 5}" width="9" height="2.5" fill="${c.accent}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      // навершие — залитая форма без обводки
      `<circle cx="${hand.x}" cy="${hand.y - 1}" r="1.6" fill="${c.accent}"/>`,
    ].join("\n  ");
  }

  private shield(hand: { x: number; y: number }, c: ItemPalette): string {
    return [
      `<ellipse cx="${hand.x}" cy="${hand.y}" rx="6.5" ry="8" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      `<ellipse cx="${hand.x}" cy="${hand.y}" rx="4" ry="5.5" fill="none" stroke="${c.primary}" stroke-width="${LINE}"/>`,
      // босс — залитая форма без обводки
      `<circle cx="${hand.x}" cy="${hand.y}" r="1.6" fill="${c.primary}"/>`,
    ].join("\n  ");
  }

  /** front/back: меч у правой кисти, щит у левой. */
  private frontal(m: BodyMetrics, c: ItemPalette): ItemLayer[] {
    return [
      ...this.layer("weaponL", this.shield(m.torso.handLeft, c)),
      ...this.layer("weaponR", this.sword(m.torso.handRight, c)),
    ];
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.frontal(m, c);
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.frontal(m, c);
  }

  /** Профиль влево: щит спереди, меч за торсом. */
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    const near = m.torso.nearHand;
    return [
      ...this.layer("weaponL", this.shield(near, c)),
      ...this.layer("weaponR", this.sword({ x: m.head.cx, y: near.y }, c)),
    ];
  }

  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
