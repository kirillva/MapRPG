# Правила проекта MapMove

## Графика: только SVG

- Вся новая графика игры (персонажи, торсы, предметы, иконки) генерируется
  как **SVG** проектными скриптами и растеризуется для игры:
  - `src/characters/` — послойная сборка персонажа «параметры → SVG»
    (форма торса/головы-вариант, пол, волосы, одежда
    none/armor/robe/tunic/chainmail, ракурсы `front`/`back`/`side`):
    `params.ts` (типы/палитры/рандом), `torso.ts`, `outfit.ts`, `head.ts`,
    `characterSvg.ts` (композиция слоёв torso→outfit→head);
  - `scripts/make-svg-characters.ts` — пресеты модуля (base/defender/mage/town);
  - `scripts/make-random-characters.ts` — лист случайных персонажей со всеми
    4 ракурсами → `public/character-sheet.html` (визуальная оценка);
  - `scripts/raster-player.ts <variant> [--size=256]` — растеризация в
    `public/player/` (front/back/side + зеркало side для right);
  - растеризатор — `@resvg/resvg-js`.
- **Модельная генерация в этом проекте не используется**: imagegen MCP,
  хромакей-заправки, скилл creative-assets — всё это legacy; модельные
  исходники удалены. `public/tileset.png` собирается только из SVG-земли
  (`scripts/build-tileset.ts`), вода/песок/камень вернутся со слоями как SVG.
- Ракурсы персонажа: четыре (front/back/side + зеркало). Диагонали движения
  мапятся на них правилом «вертикаль приоритетнее» (`poseForStep` в
  `src/game/player.ts`); дополнительные ракурсы не генерируются.

## Контракт стиля SVG-персонажей

- плоские формы + чёрный контур `#1a1a1a`, приглушённая тёплая палитра,
  рубленый пиксель;
- варианты: `base` (манекен), `defender` (сталь+наплечники+пояс),
  `mage` (индиго+воротник+пояс), `town` (олива+пояс);
- вид `side` — лицом влево; правый игровой ракурс — зеркало;
- исходники: `assets/characters/` (единственный формат, PNG не храним).

## Ссылки

- SVG-персонажи: `assets/characters/`;
- SVG-тайлы земли: `assets/tiles/`;
- TODO и план слоёв карты: `TODO.md`;
- метрики производительности: `PERF.md`.