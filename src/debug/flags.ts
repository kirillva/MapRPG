/**
 * Единый флаг отладочной визуализации мира: сетка, контур ГГ, подсветка
 * занятых зон. Переключается одной клавишей O; perf-панель (P) — отдельно.
 */
export const debugFlags = { enabled: true };

export function setDebugEnabled(enabled: boolean): void {
  debugFlags.enabled = enabled;
}
