/** Пустой элемент для id "none": ничего не рисует; кисти даёт композиция. */
import type { CharacterParams } from "../params";
import type { BodyMetrics } from "../metrics";
import { ItemBase } from "./base";
import type { ItemLayer, ItemPalette } from "./types";

export class NoneItem extends ItemBase {
  override readonly kind = "outfit";

  renderFront(_p: CharacterParams, _m: BodyMetrics, _uid: string, _c: ItemPalette): ItemLayer[] {
    return [];
  }
  renderBack(_p: CharacterParams, _m: BodyMetrics, _uid: string, _c: ItemPalette): ItemLayer[] {
    return [];
  }
  renderLeft(_p: CharacterParams, _m: BodyMetrics, _uid: string, _c: ItemPalette): ItemLayer[] {
    return [];
  }
  renderRight(_p: CharacterParams, _m: BodyMetrics, _uid: string, _c: ItemPalette): ItemLayer[] {
    return [];
  }
}
