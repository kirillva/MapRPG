/**
 * Слой головы: форма-вариант × пол × причёска × вид.
 * Волосы — кепка по клипу силуэта головы; пряди/пучок/задник — по стилю.
 */
import { OUTLINE, type CharacterParams, type HeadShape, type View } from "./params";

/** Контур головы-варианта, залитый указанным цветом. */
function headOutline(shape: HeadShape, fill: string): string {
  const style = `fill="${fill}" stroke="${OUTLINE}" stroke-width="3"`;
  switch (shape) {
    case "round":
      return `<circle cx="32" cy="15" r="11" ${style}/>`;
    case "oval":
      return `<ellipse cx="32" cy="15" rx="9.5" ry="11" ${style}/>`;
    case "square":
      return `<rect x="21.5" y="4" width="21" height="22" rx="5" ${style}/>`;
  }
}

function faceParts(gender: CharacterParams["gender"]): string {
  const browW = gender === "male" ? 2 : 1.2;
  const lashes =
    gender === "female"
      ? `<path d="M 26.8 16.6 l -1.5 -1 M 37.2 16.6 l 1.5 -1" stroke="${OUTLINE}" stroke-width="1"/>`
      : "";
  return [
    `<path d="M 26.5 15.5 h 4 M 33.5 15.5 h 4" stroke="${OUTLINE}" stroke-width="${browW}"/>`,
    `<circle cx="28.5" cy="18" r="1.3" fill="${OUTLINE}"/>`,
    `<circle cx="35.5" cy="18" r="1.3" fill="${OUTLINE}"/>`,
    lashes,
    `<path d="M 30 21.5 h 4" stroke="${OUTLINE}" stroke-width="1.5"/>`,
  ].join("\n  ");
}

/**
 * Профиль (лицом влево): минимализм — один едва заметный глаз и бровь-намёк,
 * без рта; «маска» лица не рисуется широкой пластиной.
 */
function sideFaceParts(gender: CharacterParams["gender"]): string {
  const browW = gender === "male" ? 2 : 1.2;
  return [
    `<path d="M 23 15.5 h 3" stroke="${OUTLINE}" stroke-width="${browW}"/>`,
    `<circle cx="24.5" cy="18" r="1.2" fill="${OUTLINE}"/>`,
  ].join("\n  ");
}

/** Слой головы целиком. */
export function headLayer(p: CharacterParams, view: View, uid: string): string {
  const hair = p.hairColor;
  const style = p.hairStyle;
  const parts: string[] = [];

  const lock = (x: number, h: number): string =>
    `<rect x="${x}" y="12" width="4" height="${h}" rx="2" fill="${hair}" stroke="${OUTLINE}" stroke-width="2"/>`;
  const bun = (cx: number): string =>
    `<circle cx="${cx}" cy="3.5" r="3.5" fill="${hair}" stroke="${OUTLINE}" stroke-width="2"/>`;

  // голова строится как лицо (кожа + черты) — одинаково для лысых и с волосами
  parts.push(headOutline(p.head, p.skin));
  if (view === "front") parts.push(faceParts(p.gender));
  else if (view === "side") parts.push(sideFaceParts(p.gender));

  if (!hair) return parts.join("\n  ");

  if (view === "back") {
    // затылок целиком волосы
    parts.push(headOutline(p.head, hair));
    if (style === "long") {
      parts.push(`<rect x="22" y="23" width="20" height="8" rx="4" fill="${hair}" stroke="${OUTLINE}" stroke-width="2"/>`);
    } else if (style === "bob") {
      parts.push(`<rect x="22" y="21" width="20" height="6" rx="3" fill="${hair}" stroke="${OUTLINE}" stroke-width="2"/>`);
    } else if (style === "bun") {
      parts.push(bun(32));
    }
    return parts.join("\n  ");
  }

  // причёска поверх лица: кепка (линия лба y=12) + задник в профиль, по клипу силуэта
  parts.push(`<clipPath id="${uid}-head">${headOutline(p.head, "#000000")}</clipPath>`);
  const cap = `<rect x="18" y="2" width="28" height="10" fill="${hair}"/>`;

  if (view === "front") {
    parts.push(`<g clip-path="url(#${uid}-head)">${cap}</g>`);
    if (style === "long") {
      parts.push(lock(18.5, 17));
      parts.push(lock(41.5, 17));
    } else if (style === "bob") {
      parts.push(lock(18.5, 11));
      parts.push(lock(41.5, 11));
    } else if (style === "bun") {
      parts.push(bun(32));
    }
  } else {
    const back = `<rect x="33" y="2" width="11" height="26" fill="${hair}"/>`;
    parts.push(`<g clip-path="url(#${uid}-head)">${cap}${back}</g>`);
    if (style === "long") parts.push(lock(37.5, 16));
    else if (style === "bob") parts.push(lock(37.5, 10));
    else if (style === "bun") parts.push(bun(39));
  }
  return parts.join("\n  ");
}
