/**
 * Базовый класс всех элементов одежды/убора/оружия.
 *
 * Контракт: по одному методу рендера на вид (renderFront/renderBack/
 * renderLeft/renderRight); базовый класс ругается, если метод не
 * переопределён. Общее для элементов — protected-хелперы (пояс, клипы,
 * зеркало); общее внутри элемента — приватные функции производного класса.
 */
import { LINE, OUTLINE, type CharacterParams } from "../params";
import { CX, type BodyMetrics } from "../metrics";
import type { ItemGrips, ItemKind, ItemLayer, ItemPalette, ItemPart } from "./types";

export abstract class ItemBase {
  abstract readonly kind: ItemKind;

  /** Палитра по умолчанию; колонки CSV её переопределяют. */
  readonly colors: ItemPalette = { primary: "#000000", secondary: "#000000", accent: "#000000" };

  renderFront(_p: CharacterParams, _m: BodyMetrics, _uid: string, _c: ItemPalette): ItemLayer[] {
    throw new Error(`renderFront не переопределён (${this.kind})`);
  }
  renderBack(_p: CharacterParams, _m: BodyMetrics, _uid: string, _c: ItemPalette): ItemLayer[] {
    throw new Error(`renderBack не переопределён (${this.kind})`);
  }
  renderLeft(_p: CharacterParams, _m: BodyMetrics, _uid: string, _c: ItemPalette): ItemLayer[] {
    throw new Error(`renderLeft не переопределён (${this.kind})`);
  }
  renderRight(_p: CharacterParams, _m: BodyMetrics, _uid: string, _c: ItemPalette): ItemLayer[] {
    throw new Error(`renderRight не переопределён (${this.kind})`);
  }

  /** Залп торса (используется композицией для kind=outfit). */
  torsoFill(p: CharacterParams, _c: ItemPalette): string {
    return p.skin;
  }

  // ---- общие принципы привязки к телу ----

  protected layer(part: ItemPart, svg: string, grips?: ItemGrips): ItemLayer[] {
    return svg.trim() === "" ? [] : [{ part, svg, grips }];
  }

  protected belt(c: ItemPalette, m: BodyMetrics): string {
    const w = m.torso.halfAt(m.torso.hipY + 2) * 2 - 2;
    const band = `<rect x="${CX - w / 2}" y="${m.torso.hipY}" width="${w}" height="5" fill="${c.accent}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
    // пряжка — залитая форма без обводки (мелкая деталь)
    const buckle = `<rect x="${CX - 1.5}" y="${m.torso.hipY + 1}" width="3" height="3" fill="${c.secondary}"/>`;
    return `${band}\n${buckle}`;
  }

  protected torsoClip(uid: string, m: BodyMetrics, inner: string): string {
    return `<clipPath id="${uid}-clip"><path d="${m.torso.outline}"/></clipPath><g clip-path="url(#${uid}-clip)">${inner}</g>`;
  }

  protected headCap(uid: string, m: BodyMetrics, color: string): string {
    const rect = `<rect x="${m.head.cx - 14}" y="${m.head.foreheadY - 10}" width="28" height="10" fill="${color}"/>`;
    return `<clipPath id="${uid}-hw">${m.head.contour("#000000")}</clipPath><g clip-path="url(#${uid}-hw)">${rect}</g>`;
  }

  /**
   * Правый вид — зеркало левого: и SVG, и точки хвата отражаются вокруг
   * середины viewBox (x' = 64 − x), part-ы сохраняются, порядок задаёт VIEW_ORDER.
   */
  protected mirror(layers: ItemLayer[]): ItemLayer[] {
    return layers.map((l) => ({
      part: l.part,
      svg: `<g transform="translate(64 0) scale(-1 1)">${l.svg}</g>`,
      grips: l.grips
        ? (Object.fromEntries(
            Object.entries(l.grips).map(([slot, g]) => [slot, { x: 64 - g!.x, y: g!.y }]),
          ) as ItemGrips)
        : undefined,
    }));
  }
}
