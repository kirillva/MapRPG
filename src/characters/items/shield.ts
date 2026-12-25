/**
 * Щит: стальной обод, деревянная/кожаная сердцевина, умбон и заклёпки;
 * с тыла — ремни-петли. В профиль щит уже (эллипс-разворот).
 * Предмет левой руки (слот weaponLeft); хват — левая кисть в центре.
 */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { darken, lighten } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Shield extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#b8bec6", secondary: "#6a4a2a", accent: "#8a3a3a" };

  private shield(
    hand: { x: number; y: number },
    c: ItemPalette,
    side: "front" | "back",
    narrow: boolean,
  ): string {
    const rx = narrow ? 4.4 : 7.2;
    const ry = 8.6;
    const { x, y } = hand;
    const parts: string[] = [
      // стальной обод
      `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      // поле щита (тыл — потемнее)
      `<ellipse cx="${x}" cy="${y}" rx="${rx - 1.7}" ry="${ry - 1.8}" fill="${darken(c.secondary, side === "back" ? 0.72 : 0.86)}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
    ];
    if (side === "front") {
      if (!narrow) {
        // доски на поле
        parts.push(
          `<path d="M ${x - 2.3} ${y - ry + 4} V ${y + ry - 4}" stroke="${darken(c.secondary, 0.65)}" stroke-width="${LINE}"/>`,
          `<path d="M ${x + 2.3} ${y - ry + 4} V ${y + ry - 4}" stroke="${darken(c.secondary, 0.65)}" stroke-width="${LINE}"/>`,
        );
      }
      // заклёпки на ободе (залитые точки)
      const rivets = [
        [x, y - ry + 1.4],
        [x, y + ry - 1.4],
        [x - rx + 1.25, y],
        [x + rx - 1.25, y],
      ];
      for (const [px, py] of rivets) {
        parts.push(`<circle cx="${px}" cy="${py}" r="0.85" fill="${darken(c.primary, 0.62)}"/>`);
      }
      // умбон: выпуклая стальная шишка с бликом
      parts.push(
        `<circle cx="${x}" cy="${y}" r="2" fill="${c.primary}"/>`,
        `<circle cx="${x - 0.5}" cy="${y - 0.6}" r="0.75" fill="${lighten(c.primary, 0.45)}"/>`,
      );
      if (!narrow) {
        // цветная полоса-герб под умбоном
        parts.push(
          `<rect x="${x - 1.2}" y="${y + 3.6}" width="2.4" height="2.2" fill="${c.accent}"/>`,
        );
      }
    } else {
      // тыл: кожаные ремни для руки
      parts.push(
        `<rect x="${x - 1.2}" y="${y - 4.6}" width="2.4" height="9.2" rx="0.8" fill="${darken(c.secondary, 0.55)}"/>`,
        `<rect x="${x - rx + 3.2}" y="${y - 1.3}" width="${(rx - 3.2) * 2}" height="2.6" rx="0.8" fill="${c.accent}"/>`,
        `<circle cx="${x}" cy="${y}" r="0.9" fill="${darken(c.primary, 0.62)}"/>`,
      );
    }
    return parts.join("\n  ");
  }

  private profile(m: BodyMetrics, uid: string, c: ItemPalette, side: "front" | "back"): ItemLayer[] {
    const hand = m.view === "side" ? m.torso.nearHand : m.torso.handLeft;
    const narrow = m.view === "side";
    void uid;
    return this.layer("weaponLeft", this.shield(hand, c, side, narrow), {
      handLeft: { x: hand.x, y: hand.y },
    });
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.profile(m, uid, c, "front");
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.profile(m, uid, c, "back");
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.profile(m, uid, c, "front");
  }
  renderRight(_p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.profile(m, uid, c, "back"));
  }
}
