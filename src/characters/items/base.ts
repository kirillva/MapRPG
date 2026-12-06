/**
 * Базовый класс всех элементов одежды/убора/оружия.
 *
 * Контракт: по одному методу рендера на вид (renderFront/renderBack/
 * renderLeft/renderRight); базовый класс ругается, если метод не
 * переопределён. Общее для элементов — protected-хелперы (пояс, клипы,
 * зеркало); общее внутри элемента — приватные функции производного класса.
 */
import { OUTLINE, type CharacterParams } from "../params";
import { CX, type BodyMetrics } from "../metrics";
import type { ItemKind, ItemLayer, ItemPalette } from "./types";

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

  protected layer(z: ItemLayer["z"], svg: string): ItemLayer[] {
    return svg.trim() === "" ? [] : [{ z, svg }];
  }

  protected belt(c: ItemPalette, m: BodyMetrics): string {
    const w = m.torso.halfAt(m.torso.hipY + 2) * 2 - 2;
    return `<rect x="${CX - w / 2}" y="${m.torso.hipY}" width="${w}" height="5" fill="${c.accent}" stroke="${OUTLINE}" stroke-width="2"/>`;
  }

  protected torsoClip(uid: string, m: BodyMetrics, inner: string): string {
    return `<clipPath id="${uid}-clip"><path d="${m.torso.outline}"/></clipPath><g clip-path="url(#${uid}-clip)">${inner}</g>`;
  }

  protected headCap(uid: string, m: BodyMetrics, color: string): string {
    const rect = `<rect x="${m.head.cx - 14}" y="${m.head.foreheadY - 10}" width="28" height="10" fill="${color}"/>`;
    return `<clipPath id="${uid}-hw">${m.head.contour("#000000")}</clipPath><g clip-path="url(#${uid}-hw)">${rect}</g>`;
  }

  /** Правый вид — зеркало левого (как игровой спрайт). */
  protected mirror(layers: ItemLayer[]): ItemLayer[] {
    return layers.map((l) => ({ z: l.z, svg: `<g transform="translate(64 0) scale(-1 1)">${l.svg}</g>` }));
  }
}
