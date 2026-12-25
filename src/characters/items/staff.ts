/** Посох: цилиндр-древко + камень; держат две кисти на оси. */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { lighten } from "../../utils/color";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class Staff extends ItemBase {
  override readonly kind = "weapon";
  override readonly colors: ItemPalette = { primary: "#6a4a2a", secondary: "#8a6a3a", accent: "#3f6472" };

  /** Ось посоха: от кисти до-над-головой; позиция фиксирована относительно фигуры. */
  private shaft(m: BodyMetrics): { x1: number; y1: number; x2: number; y2: number; len: number; ang: number } {
    const hand = m.view === "side" ? m.torso.nearHand : m.torso.handRight;
    const x1 = hand.x + 1.5;
    const y1 = hand.y + 8;
    const x2 = hand.x - 3;
    const y2 = m.torso.topY - 10;
    return {
      x1,
      y1,
      x2,
      y2,
      len: Math.hypot(x2 - x1, y2 - y1),
      ang: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI,
    };
  }



  /** Точка на оси посоха на заданной высоте (кисти держат ось). */
  private pointOnShaft(s: { x1: number; y1: number; x2: number; y2: number }, y: number): { x: number; y: number } {
    const t = (y - s.y1) / (s.y2 - s.y1);
    return { x: s.x1 + (s.x2 - s.x1) * t, y };
  }

  private rod(m: BodyMetrics, c: ItemPalette): ItemLayer[] {
    const s = this.shaft(m);
    const hand = m.view === "side" ? m.torso.nearHand : m.torso.handRight;
    const w = 3;
    const rod = [
      // древко с бликом по оси
      `<rect x="${s.x1}" y="${s.y1 - w / 2}" width="${s.len}" height="${w}" rx="${w / 2}" fill="${c.primary}" stroke="${OUTLINE}" stroke-width="${LINE}" transform="rotate(${s.ang} ${s.x1} ${s.y1})"/>`,
      `<rect x="${s.x1 + 2}" y="${s.y1 - w / 2 + 0.55}" width="${s.len - 3}" height="0.65" fill="${lighten(c.primary, 0.3)}" transform="rotate(${s.ang} ${s.x1} ${s.y1})"/>`,
      // обмотки-перевязи у камня и у навершия
      `<rect x="${s.x1 + s.len - 6}" y="${s.y1 - w / 2 - 0.2}" width="1.4" height="${w + 0.4}" fill="${c.secondary}" transform="rotate(${s.ang} ${s.x1} ${s.y1})"/>`,
      `<rect x="${s.x1 + 1}" y="${s.y1 - w / 2 - 0.2}" width="1.4" height="${w + 0.4}" fill="${c.secondary}" transform="rotate(${s.ang} ${s.x1} ${s.y1})"/>`,
      // камень-навершие с бликом
      `<circle cx="${s.x2}" cy="${s.y2 - 1}" r="2.6" fill="${c.accent}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      `<circle cx="${s.x2 - 0.7}" cy="${s.y2 - 1.8}" r="0.75" fill="${lighten(c.accent, 0.45)}"/>`,
    ].join("\n  ");
    return this.layer("weaponRight", rod, {
        // посох двуручный: обе кисти на оси (нижняя и выше по древку)
        handRight: this.pointOnShaft(s, hand.y),
        handLeft: this.pointOnShaft(s, hand.y - 9),
      },
    );
  }

  renderFront(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.rod(m, c);
  }
  renderBack(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.rod(m, c);
  }
  renderLeft(_p: CharacterParams, m: BodyMetrics, _uid: string, c: ItemPalette): ItemLayer[] {
    return this.rod(m, c);
  }
  renderRight(p: CharacterParams, m: BodyMetrics, uid: string, c: ItemPalette): ItemLayer[] {
    return this.mirror(this.renderLeft(p, m, uid, c));
  }
}
