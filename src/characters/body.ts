/**
 * Слой тела: торс + голова + кисти.
 *
 * Голова строится как лицо (кожа + черты) — одинаково для лысых и с волосами;
 * причёска накладывается поверх. Кисти — с окантовкой, есть всегда.
 */
import { LINE, OUTLINE, type CharacterParams } from "./params";
import { CX, type BodyMetrics, type Point } from "./metrics";
import { darken } from "../utils/color";

/** Цвета шахматного основания под торсом (единые для всех фигур). */
const PEDESTAL_TOP = "#7a684e";
const PEDESTAL_RIM = "#4a3d30";
const PEDESTAL_TRIM = "#9c8864";

/** Лицо: точки-глаза + бровь/рот одной толщиной LINE (упрощённые черты). */
function faceParts(): string {
  return [
    `<path d="M 26.5 15.5 h 4 M 33.5 15.5 h 4" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
    `<circle cx="28.5" cy="18" r="1.3" fill="${OUTLINE}"/>`,
    `<circle cx="35.5" cy="18" r="1.3" fill="${OUTLINE}"/>`,
    `<path d="M 30 21.5 h 4" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
  ].join("\n  ");
}

/** Профиль (лицом влево): глаз, бровь, нос и рот. */
function sideFaceParts(): string {
  return [
    `<path d="M 23 15.5 h 3" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
    `<circle cx="24.5" cy="18" r="1.2" fill="${OUTLINE}"/>`,
    `<path d="M 22.5 18.5 l -1.6 2 h 2" fill="none" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
    `<path d="M 23.5 22 h 2.8" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
  ].join("\n  ");
}

/** Слой торса (залп задаёт caller через fill): силуэт + плоская тень снизу. */
export function torsoLayer(fill: string, m: BodyMetrics, uid = "sh"): string {
  const shade = darken(fill, 0.72);
  return [
    `<path d="${m.torso.outline}" fill="${fill}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
    `<clipPath id="${uid}-tshade"><path d="${m.torso.outline}"/></clipPath>`,
    `<g clip-path="url(#${uid}-tshade)"><rect x="14" y="${m.torso.hipY + 3}" width="36" height="12" fill="${shade}"/></g>`,
  ].join("\n  ");
}

/**
 * Шахматное основание-подиум под торсом (общее для всех персонажей):
 * толстый нижний буртик + выпуклая верхняя площадка с ободом и заклёпками.
 * Слой рисуется ПОВЕРХ низа торса/одежды (часть фигуры «уходит» в базу),
 * но под кистями/оружием/головой — как фигурка на круглой подставке.
 */
export function pedestalLayer(m: BodyMetrics): string {
  const cx = CX;
  const rx = Math.max(13, Math.min(18, m.torso.halfAt(m.torso.hipY) + 4.5));
  const rimY = m.torso.bottomY + 2.3;
  const topY = m.torso.bottomY - 1.2;
  const rimRy = 4.2;
  const topRy = 4.0;
  const studs: string[] = [];
  for (const t of [-0.72, -0.36, 0, 0.36, 0.72]) {
    const sx = cx + rx * t;
    const sy = rimY + 1.6 * Math.sqrt(Math.max(0, 1 - t * t));
    studs.push(`<circle cx="${sx}" cy="${sy}" r="1.1" fill="${PEDESTAL_TRIM}"/>`);
  }
  return [
    // нижний толстый буртик
    `<ellipse cx="${cx}" cy="${rimY}" rx="${rx}" ry="${rimRy}" fill="${PEDESTAL_RIM}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
    // выпуклая верхняя площадка (съедает низ торса)
    `<ellipse cx="${cx}" cy="${topY}" rx="${rx - 0.8}" ry="${topRy}" fill="${PEDESTAL_TOP}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
    // фаска-обод на площадке (мелкая деталь без обводки)
    `<ellipse cx="${cx}" cy="${topY + 0.25}" rx="${rx - 3.2}" ry="2.35" fill="${darken(PEDESTAL_TOP, 0.86)}"/>`,
    ...studs,
  ].join("\n  ");
}

/**
 * Кисть — кружок с окантовкой. Позиции задают предметы через grips
 * (или дефолтные якоря метрик, если предмет хват не задал).
 */
export function handCircle(pt: Point, p: CharacterParams, r = 2.5): string {
  return `<circle cx="${pt.x}" cy="${pt.y}" r="${r}" fill="${p.skin}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
}

/** Голова без волос: уши, контур, черты лица. */
export function headBaseLayer(p: CharacterParams, m: BodyMetrics): string {
  const h = m.head;
  const parts: string[] = [];
  // под шлемом/шляпой/капюшоном уши скрыты головным убором
  const covered = p.headwear === "helm" || p.headwear === "hat" || p.headwear === "hood";

  // уши видны из-под контура головы (для профиля — одно, у затылка)
  if (!covered) {
    if (m.view === "side") {
      parts.push(
        `<ellipse cx="${h.cx + h.rx * 0.28}" cy="${h.cy + 1}" rx="1.9" ry="2.9" fill="${p.skin}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      );
    } else {
      parts.push(
        `<ellipse cx="${h.cx - h.rx + 0.4}" cy="${h.cy + 1}" rx="1.9" ry="2.9" fill="${p.skin}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
        `<ellipse cx="${h.cx + h.rx - 0.4}" cy="${h.cy + 1}" rx="1.9" ry="2.9" fill="${p.skin}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
      );
    }
  }

  parts.push(h.contour(p.skin));
  if (m.view === "front") parts.push(faceParts());
  else if (m.view === "side") parts.push(sideFaceParts());
  return parts.join("\n  ");
}

/**
 * Причёска (только волосы; рисовалась бы поверх головы). `covered` в params
 * скрывает шиньон под головным убором. Возвращает пустую строку без волос.
 */
export function hairLayer(p: CharacterParams, m: BodyMetrics, uid: string): string {
  const hair = p.hairColor;
  if (!hair) return "";
  const style = p.hairStyle;
  const h = m.head;
  const parts: string[] = [];
  const covered = p.headwear === "helm" || p.headwear === "hat" || p.headwear === "hood";

  const lock = (x: number, height: number): string =>
    `<rect x="${x}" y="${h.foreheadY}" width="4" height="${height}" rx="2" fill="${hair}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
  const bun = (cx: number): string =>
    `<circle cx="${cx}" cy="${h.cy - h.ry - 2}" r="3.5" fill="${hair}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;

  if (m.view === "back") {
    // затылок целиком волосы
    parts.push(h.contour(hair));
    if (style === "long") {
      parts.push(`<rect x="${h.cx - 10}" y="${h.cy + h.ry - 2}" width="20" height="8" rx="4" fill="${hair}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`);
    } else if (style === "bob") {
      parts.push(`<rect x="${h.cx - 10}" y="${h.cy + h.ry - 4}" width="20" height="6" rx="3" fill="${hair}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`);
    } else if (style === "bun" && !covered) {
      parts.push(bun(h.cx));
    }
    return parts.join("\n  ");
  }

  // причёска поверх лица: кепка по клипу силуэта, линия лба = foreheadY
  parts.push(`<clipPath id="${uid}-head">${h.contour("#000000")}</clipPath>`);
  const cap = `<rect x="${h.cx - 14}" y="${h.foreheadY - 10}" width="28" height="10" fill="${hair}"/>`;

  if (m.view === "front") {
    parts.push(`<g clip-path="url(#${uid}-head)">${cap}</g>`);
    if (style === "long") {
      parts.push(lock(h.cx - h.rx - 2.5, 17));
      parts.push(lock(h.cx + h.rx - 1.5, 17));
    } else if (style === "bob") {
      parts.push(lock(h.cx - h.rx - 2.5, 11));
      parts.push(lock(h.cx + h.rx - 1.5, 11));
    } else if (style === "bun" && !covered) {
      parts.push(bun(h.cx));
    }
  } else {
    // профиль: кепка + задник волос за ухом
    const back = `<rect x="${h.cx + 1}" y="${h.cy - h.ry - 1}" width="${h.rx}" height="${2 * h.ry + 2}" fill="${hair}"/>`;
    parts.push(`<g clip-path="url(#${uid}-head)">${cap}${back}</g>`);
    if (style === "long") parts.push(lock(h.cx + h.rx - 5.5, 16));
    else if (style === "bob") parts.push(lock(h.cx + h.rx - 5.5, 10));
    else if (style === "bun" && !covered) parts.push(bun(h.cx + 7));
  }
  return parts.join("\n  ");
}

/** Слой головы целиком (база + волосы) — для SVG-редактора/скриптов. */
export function headLayer(p: CharacterParams, m: BodyMetrics, uid: string): string {
  const hair = hairLayer(p, m, uid);
  return hair ? `${headBaseLayer(p, m)}\n  ${hair}` : headBaseLayer(p, m);
}
