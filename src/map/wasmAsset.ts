import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

/**
 * URL WASM-бинарника sql.js как Vite-ассет.
 * Vite-специфичный импорт `?url` живёт только здесь: чистый Node (tsx,
 * тесты, бенчмарк) этот модуль не импортирует — им передаются готовые байты.
 */
export const SQL_WASM_URL = wasmUrl as string;