# MapMove

2D-карта на Babylon.js 9: ортогональная камера сверху, мир из чанков 100×100 тайлов
(сетка 10×10, всего 1 000 000 тайлов), одновременно рендерится только окно 3×3 чанков
вокруг камеры. Хранилище карты — SQLite (`public/map.db`, не хранится в git).

**После клонирования:** `npm install` затем `npm run generate` — записывает `public/map.db`.

## Команды

| Команда              | Что делает                                       |
| -------------------- | ------------------------------------------------ |
| `npm run dev`        | dev-сервер Vite                                  |
| `npm run generate`   | записать карту в `public/map.db` (SQLite; сид из `MAP_SEED`; можно `-- --seed=42`) |
| `npx tsx scripts/make-svg-tiles.ts` | сгенерировать SVG-тайлы земли в `assets/tiles/` |
| `npm run build-tileset` | собрать `public/tileset.png` из SVG-земли (сетка 8×2 ячеек 32×32, cell = ID тайла) |
| `npx tsx scripts/make-svg-characters.ts` | сгенерировать SVG-персонажей в `assets/characters/` |
| `npx tsx scripts/make-random-characters.ts` | лист случайных персонажей (4 ракурса) → `public/character-sheet.html` |
| `npx tsx scripts/raster-player.ts <variant>` | растеризовать SVG-персонажа в `public/player/` (front/back/side + зеркало) |
| `npm run perf`       | headless-бенчмарк производительности (строка в `perf-history.jsonl`) |
| `npm test`           | юнит-тесты (Vitest, headless NullEngine)         |
| `npm run test:watch` | тесты в режиме наблюдения                         |
| `npm run typecheck`  | проверка типов TypeScript                         |
| `npm run build`      | typecheck + production-сборка в `dist/`          |

## Структура (по этапам разработки)

- `src/main.ts` — точка входа: движок, canvas, рендер-цикл
- `src/scene.ts` — создание сцены (тестируется через NullEngine)
- `src/config.ts` — константы мира (чанки 10×10 по 100×100 тайлов, камера, панорамирование)
- `src/camera/topDownCamera.ts` — ортографическая камера вида сверху
- `src/camera/topDownCameraControls.ts` — управление: стрелки (с инерцией) + перетаскивание мышью
- `src/world/ground.ts` — плоская поверхность (unlit-материал)
- `src/tiles/palette.ts` — палитра типов тайлов (явные ID: земля 0..12, legacy 16..18), без зависимостей от Babylon
- `src/tiles/tileset.ts` — раскладка атласа тайлов (cell = ID тайла)
- `src/tiles/chunk.ts` — данные чанка: TileChunk, валидация, аксессоры
- `src/map/generate.ts` — seeded-генерация случайных чанков (mulberry32 + fmix32)
- `src/map/chunkCoords.ts` — координата мира → чанк сетки (с зажимом в границы)
- `src/map/mapSchema.ts` — схема SQLite map.db (meta / chunks / objects)
- `src/map/mapDbWrite.ts` — запись map.db (node:sqlite, Node-сторона)
- `src/map/mapDb.ts` — чтение map.db (sql.js WASM, браузерная сторона)
- `src/map/wasmAsset.ts` — URL WASM sql.js как Vite-ассет (только приложение)
- `src/chunks/chunkMesh.ts` — слитный меш чанка: 4 вершины на тайл, vertex colors
- `src/chunks/chunkLoader.ts` — загрузка чанков из SQLite
- `src/chunks/chunkManager.ts` — стриминг окна 3×3: загрузка/выгрузка, очередь
- `src/debug/grid.ts` — отладочная сетка: тонкие линии + границы чанков
- `src/debug/hud.ts` — DOM-оверлей: координаты, чанк, число активных чанков
- `src/debug/perf.ts` — рантайм-метрики и панель производительности (клавиша P)
- `scripts/generate-map.ts` — CLI: пишет `public/map.db` (`npm run generate`)
- `scripts/perf-bench.ts` — headless-бенчмарк (`npm run perf`, `perf-history.jsonl`)