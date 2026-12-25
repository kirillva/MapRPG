import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";

/** Сколько кадров храним в скользящем окне статистики. */
const SAMPLES = 60;

const now = (): number => performance.now();

export interface PhaseStats {
  avg: number;
  p95: number;
  max: number;
}

export interface PerfStats {
  /** Реальный FPS по интервалам между кадрами (rAF), а не по CPU-времени. */
  fps: number;
  /** CPU-время работы в кадре (beginFrame..endFrame), мс. */
  frameAvgMs: number;
  frameP95Ms: number;
  frameMaxMs: number;
  /** Реальные интервалы между кадрами (включая ожидание vsync), мс. */
  intervalAvgMs: number;
  intervalP95Ms: number;
  intervalMaxMs: number;
  /** p95 длительностей фаз кадра, мс, по имени фазы. */
  phases: Record<string, PhaseStats>;
  /** Счётчик блокировок main thread > 50 мс (PerformanceObserver longtask). */
  longTasks: number;
  /** JS heap в байтах или null, если API нет (не Chrome). */
  heapUsedBytes: number | null;
}

function summarize(samples: number[]): PhaseStats {
  if (samples.length === 0) {
    return { avg: 0, p95: 0, max: 0 };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const avg = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  return { avg, p95, max: sorted[sorted.length - 1] };
}

/**
 * Сборщик рантайм-метрик: время кадра, фазы кадра, longtask-счётчик, JS heap.
 * Вызывается из рендер-цикла: beginFrame → beginPhase/endPhase → endFrame.
 */
export class PerfMonitor {
  private readonly frameTimes: number[] = [];
  private readonly frameIntervals: number[] = [];
  private readonly phaseSamples = new Map<string, number[]>();
  private frameStart = 0;
  private lastFrameStart: number | null = null;
  private readonly phaseStart = new Map<string, number>();
  private longTasks = 0;
  private readonly observer: PerformanceObserver | null = null;

  constructor() {
    if (typeof PerformanceObserver !== "undefined") {
      this.observer = new PerformanceObserver((list) => {
        this.longTasks += list.getEntries().length;
      });
      this.observer.observe({ entryTypes: ["longtask"] });
    }
  }

  beginFrame(): void {
    const t = now();
    if (this.lastFrameStart !== null) {
      this.frameIntervals.push(t - this.lastFrameStart);
      if (this.frameIntervals.length > SAMPLES) this.frameIntervals.shift();
    }
    this.lastFrameStart = t;
    this.frameStart = t;
    this.phaseStart.clear();
  }

  beginPhase(name: string): void {
    this.phaseStart.set(name, now());
  }

  endPhase(name: string): void {
    const start = this.phaseStart.get(name);
    if (start === undefined) {
      return;
    }
    this.phaseStart.delete(name);
    let samples = this.phaseSamples.get(name);
    if (!samples) {
      samples = [];
      this.phaseSamples.set(name, samples);
    }
    samples.push(now() - start);
    if (samples.length > SAMPLES) {
      samples.shift();
    }
  }

  endFrame(): void {
    this.frameTimes.push(now() - this.frameStart);
    if (this.frameTimes.length > SAMPLES) {
      this.frameTimes.shift();
    }
  }

  getStats(): PerfStats {
    const frame = summarize(this.frameTimes);
    const interval = summarize(this.frameIntervals);
    const phases: Record<string, PhaseStats> = {};
    for (const [name, samples] of this.phaseSamples) {
      phases[name] = summarize(samples);
    }
    const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const fpsNumerator = interval.avg > 0 ? interval.avg : frame.avg;
    return {
      fps: fpsNumerator > 0 ? 1000 / fpsNumerator : 0,
      frameAvgMs: frame.avg,
      frameP95Ms: frame.p95,
      frameMaxMs: frame.max,
      intervalAvgMs: interval.avg,
      intervalP95Ms: interval.p95,
      intervalMaxMs: interval.max,
      phases,
      longTasks: this.longTasks,
      heapUsedBytes: memory ? memory.usedJSHeapSize : null,
    };
  }

  dispose(): void {
    this.observer?.disconnect();
  }
}

/**
 * Байты геометрии меша: вершинные буферы + индексный.
 * Точный детерминированный прокси GPU-памяти: буферы собирает наш код,
 * значит ожидаемый объём известен формулой.
 */
export function meshGeometryBytes(mesh: AbstractMesh): number {
  // Без копирования вершин: размеры берём у GPU-буферов (getVerticesData
  // аллоцировал бы мегабайты копий на каждый вызов).
  const vertices = mesh.getTotalVertices();
  let bytes = 0;
  for (const kind of ["position", "normal", "color", "uv"] as const) {
    const buffer = mesh.getVertexBuffer(kind);
    if (buffer) bytes += vertices * buffer.getSize(true);
  }
  const geometry = mesh.geometry as unknown as {
    _indices?: ArrayLike<number> & { BYTES_PER_ELEMENT?: number };
  } | null;
  const indices = geometry?._indices;
  if (indices) bytes += indices.length * (indices.BYTES_PER_ELEMENT ?? 4);
  return bytes;
}

/** Суммарная геометрия мешей сцены (с фильтром, если нужен). */
export function sceneGeometryBytes(scene: Scene, filter?: (mesh: AbstractMesh) => boolean): number {
  let total = 0;
  for (const mesh of scene.meshes) {
    if (filter && !filter(mesh)) {
      continue;
    }
    total += meshGeometryBytes(mesh);
  }
  return total;
}

export const PERF_PANEL_ID = "perf";

export interface PerfPanelExtras {
  drawCalls: number | null;
  activeMeshes: number;
  geomBytes: number;
  heapUsedBytes: number | null;
  chunksActive: number;
  chunksPending: number;
  /** Задержки последней загрузки чанка, мс. */
  load: { fetchParseMs: number; buildMs: number; totalMs: number } | null;
}

export interface PerfPanel {
  toggle(): void;
  setVisible(visible: boolean): void;
  update(stats: PerfStats, extras: PerfPanelExtras): void;
  dispose(): void;
  readonly visible: boolean;
}

const mb = (bytes: number): string => (bytes / 1024 / 1024).toFixed(2);

/**
 * Отладочная панель метрик (правый верхний угол).
 * Открыта вместе с отладкой (defaultOpen), переключается клавишей P.
 */
export function createPerfPanel(
  parent: HTMLElement,
  options: { defaultOpen?: boolean } = {},
): PerfPanel {
  const element = document.createElement("div");
  element.id = PERF_PANEL_ID;
  element.style.display = options.defaultOpen ? "block" : "none";
  parent.appendChild(element);

  let visible = Boolean(options.defaultOpen);

  return {
    get visible(): boolean {
      return visible;
    },
    toggle(): void {
      visible = !visible;
      element.style.display = visible ? "block" : "none";
    },
    setVisible(next: boolean): void {
      if (next === visible) return;
      visible = next;
      element.style.display = visible ? "block" : "none";
    },
    update(stats: PerfStats, extras: PerfPanelExtras): void {
      if (!visible) {
        return;
      }
      const phase = (name: string): string => {
        const value = stats.phases[name];
        return value ? value.p95.toFixed(1) : "—";
      };
      const load = extras.load
        ? `f/p ${extras.load.fetchParseMs.toFixed(1)} build ${extras.load.buildMs.toFixed(1)} total ${extras.load.totalMs.toFixed(1)} ms`
        : "—";
      element.textContent = [
        `fps ${stats.fps.toFixed(1)} · interval p95 ${stats.intervalP95Ms.toFixed(1)} / max ${stats.intervalMaxMs.toFixed(1)} ms`,
        `work p95 ${stats.frameP95Ms.toFixed(1)} / max ${stats.frameMaxMs.toFixed(1)} ms · phases manager ${phase("manager")} · render ${phase("render")} · hud ${phase("hud")}`,
        `draw ${extras.drawCalls ?? "—"} · meshes ${extras.activeMeshes} · geom ${mb(extras.geomBytes)} MB`,
        `heap ${extras.heapUsedBytes !== null ? mb(extras.heapUsedBytes) + " MB" : "—"} · longtasks ${stats.longTasks}`,
        `chunks ${extras.chunksActive} · pending ${extras.chunksPending} · load ${load}`,
      ].join("\n");
    },
    dispose(): void {
      element.remove();
    },
  };
}