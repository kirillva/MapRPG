/** Щит: предмет ЛЕВОЙ руки (слот weaponLeft); тыл — одноцветный. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Shield extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#b8bec6", secondary: "#6a4a2a", accent: "#8a3a3a" };

  /** Сторона «front» — с каймой и боссом; «back» — одноцветный тыл. */
  private shield(hand: { x: number; y: number }, c: ItemPalette, side: "front" | "back"): string {
    const body = `<ellipse cx="${hand.x}" cy="${hand.y}" rx="6.5" ry="8" fill="${c.secondary}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
    if (side === "back") return body;
    return [
      body,
      `<ellipse cx="${hand.x}" cy="${hand.y}" rx="4" ry="5.5" fill="none" stroke="${c.primary}" stroke-width="${LINE}"/>`,
      // босс — залитая форма без обводки
      `<circle cx="${hand.x}" cy="${hand.y}" r="1.6" fill="${c.primary}"/>`,
    ].join("\n  ");
  }

  private profile(m: BodyMetrics, c: ItemPalette, side: "front" | "back"): ItemLayer[] {
    const hand = m.view === "side" ? m.torso.nearHand : m.torso.handLeft;
    return this.layer("weaponLeft", this.shield(hand, c, side), {
      handLeft: { x: hand.x, y: hand.y },
    });
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.profile(m, c, "front");
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.profile(m, c, "back");
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.profile(m, c, "front");
  }
  renderRight(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.profile(m, c, "back"));
  }
}
