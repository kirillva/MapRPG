/**
 * Редактор персонажа (страница editor.html): переключение всех элементов
 * и вида; режимы редактирования — перетаскивание оружия и кистей, кнопка
 * «отразить», сохранение офсетов в localStorage (композиция их применяет).
 */
import { characterSvg, DRAG_BOUNDS } from "../characters/characterSvg";
import { saveParams } from "../characters/runtime";
import { buildCatalog, VISUALS, type CatalogEntry } from "../characters/items";
import { bodyMetrics } from "../characters/metrics";
import {
  HAIR_STYLES,
  HEAD_SHAPES,
  SKIN_TONES,
  HAIR_TONES,
  TORSO_SHAPES,
  type CharacterParams,
  type View,
} from "../characters/params";
import {
  resetViewOverrides,
  setViewOverrides,
  viewOverrides,
  type Offsets,
  type ViewOverrides,
} from "../characters/overrides";

const SIZE = 448;

type Mode = "none" | "weaponLeft" | "weaponRight" | "hands";
type HandKey = "handLeft" | "handRight";

const state = {
  params: {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "tunic",
    skin: SKIN_TONES[0],
    hairColor: HAIR_TONES[0],
    hairStyle: "short",
    headwear: "none",
    weapon: "sword",
    shield: "none",
  } as CharacterParams,
  view: "front" as View,
  mode: "none" as Mode,
  draft: viewOverrides("front", "none", "none") as ViewOverrides,
  pickedHand: null as HandKey | null,
};

/** Черновик офсетов текущего набора (вид + оружие + щит). */
function loadDraft(): void {
  state.draft = viewOverrides(state.view, state.params.weapon, state.params.shield);
}
loadDraft();

let catalog: Map<string, CatalogEntry> = buildCatalog("");
fetch("/data/items.csv")
  .then((r) => r.text())
  .then((text) => {
    catalog = buildCatalog(text);
    refresh();
  })
  .catch(() => refresh());

const controls = document.querySelector<HTMLDivElement>("#controls")!;
const stage = document.querySelector<HTMLDivElement>("#stage")!;
const status = document.querySelector<HTMLDivElement>("#status")!;

// ---------- controls ----------

function select(label: string, options: readonly string[], value: string, onChange: (v: string) => void): HTMLElement {
  const lab = document.createElement("label");
  lab.append(document.createTextNode(label));
  const sel = document.createElement("select");
  for (const opt of options) {
    const o = document.createElement("option");
    o.value = opt;
    o.textContent = opt;
    sel.append(o);
  }
  sel.value = value;
  sel.onchange = () => onChange(sel.value);
  lab.append(sel);
  return lab;
}

function button(text: string, onClick: () => void, active = false): HTMLElement {
  const btn = document.createElement("button");
  btn.textContent = text;
  if (active) btn.classList.add("active");
  btn.onclick = onClick;
  return btn;
}

function buildControls(): void {
  controls.innerHTML = "";
  const p = state.params;

  controls.append(el("h3", "Body"));
  controls.append(
    select("torso", TORSO_SHAPES, p.torso, (v) => patch({ torso: v as CharacterParams["torso"] })),
    select("head", HEAD_SHAPES, p.head, (v) => patch({ head: v as CharacterParams["head"] })),
    select("gender", ["male", "female"], p.gender, (v) => patch({ gender: v as CharacterParams["gender"] })),
    select("skin", SKIN_TONES, p.skin, (v) => patch({ skin: v })),
  );

  controls.append(el("h3", "Hair"));
  controls.append(
    select("style", [...HAIR_STYLES, "none"], p.hairColor ? p.hairStyle : "none", (v) =>
      patch(v === "none" ? { hairColor: null } : { hairStyle: v as CharacterParams["hairStyle"], hairColor: p.hairColor ?? HAIR_TONES[0] }),
    ),
    select("color", [...HAIR_TONES, "none"], p.hairColor ?? "none", (v) =>
      patch({ hairColor: v === "none" ? null : v }),
    ),
  );

  controls.append(el("h3", "Items"));
  controls.append(
    select("outfit", Object.keys(VISUALS.outfit), p.outfit, (v) => patch({ outfit: v as CharacterParams["outfit"] })),
    select("headwear", Object.keys(VISUALS.headwear), p.headwear, (v) => patch({ headwear: v as CharacterParams["headwear"] })),
    select("weapon", Object.keys(VISUALS.weapon), p.weapon, (v) => patch({ weapon: v as CharacterParams["weapon"] })),
    select("shield", Object.keys(VISUALS.shield), p.shield, (v) => patch({ shield: v as CharacterParams["shield"] })),
  );

  controls.append(el("h3", "View"));
  const views = el("div", "", "row");
  for (const [v, label] of [
    ["front", "front"],
    ["back", "back"],
    ["side", "left"],
    ["right", "right"],
  ] as [View, string][]) {
    views.append(button(label, () => setView(v), state.view === v));
  }
  controls.append(views);

  controls.append(el("h3", "Edit"));
  const modes = el("div", "", "row");
  modes.append(button("weapon left", () => setMode("weaponLeft"), state.mode === "weaponLeft"));
  modes.append(button("weapon right", () => setMode("weaponRight"), state.mode === "weaponRight"));
  modes.append(button("hands", () => setMode("hands"), state.mode === "hands"));
  controls.append(modes);
  const actions = el("div", "", "row");
  actions.append(button("mirror", mirror));
  actions.append(button("save", save));
  actions.append(button("reset", reset));
  controls.append(actions);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

// ---------- state helpers ----------

function patch(part: Partial<CharacterParams>): void {
  Object.assign(state.params, part);
  // у каждого оружия свои офсеты: при смене оружия/щита — свой черновик
  if ("weapon" in part || "shield" in part) loadDraft();
  saveParams(state.params);
  refresh();
}

function setView(v: View): void {
  state.view = v;
  loadDraft();
  state.pickedHand = null;
  refresh();
}

function setMode(mode: Mode): void {
  state.mode = state.mode === mode ? "none" : mode;
  state.pickedHand = null;
  refresh();
}

function mirror(): void {
  if (state.mode === "weaponLeft") state.draft.weaponLeft = flip(state.draft.weaponLeft);
  else if (state.mode === "weaponRight") state.draft.weaponRight = flip(state.draft.weaponRight);
  else if (state.mode === "hands") {
    if (state.pickedHand) state.draft[state.pickedHand] = flip(state.draft[state.pickedHand]);
    else {
      state.draft.handLeft = flip(state.draft.handLeft);
      state.draft.handRight = flip(state.draft.handRight);
    }
  }
  renderStage();
  renderStatus();
}

function flip(o: Offsets): Offsets {
  return { dx: -o.dx, dy: o.dy };
}

function save(): void {
  setViewOverrides(state.view, state.params.weapon, state.params.shield, state.draft);
  renderStatus();
}

function reset(): void {
  resetViewOverrides(state.view, state.params.weapon, state.params.shield);
  loadDraft();
  refresh();
}

// ---------- render ----------

function refresh(): void {
  buildControls();
  renderStage();
  renderStatus();
}

function renderStage(): void {
  // draft-офсеты передаём в рендер: перетаскивание видно сразу, до save;
  // пунктирный квадрат — границы, за которые элементы не уходят
  stage.innerHTML = characterSvg(state.params, state.view, {
    size: SIZE,
    catalog,
    overrides: state.draft,
    bounds: true,
  });
}

function renderStatus(): void {
  const d = state.draft;
  status.textContent =
    `view: ${state.view} · mode: ${state.mode}` +
    ` · weaponLeft: (${d.weaponLeft.dx}, ${d.weaponLeft.dy})` +
    ` · weaponRight: (${d.weaponRight.dx}, ${d.weaponRight.dy})` +
    ` · handLeft: (${d.handLeft.dx}, ${d.handLeft.dy})` +
    ` · handRight: (${d.handRight.dx}, ${d.handRight.dy})`;
}

// ---------- drag ----------

let drag: null | {
  startX: number;
  startY: number;
  base: Offsets;
  target: Offsets | null;
  anchor: { x: number; y: number };
} = null;

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

function toViewBox(ev: PointerEvent): { x: number; y: number } {
  const rect = stage.querySelector("svg")!.getBoundingClientRect();
  return { x: ((ev.clientX - rect.left) / rect.width) * 64, y: ((ev.clientY - rect.top) / rect.height) * 64 };
}

stage.addEventListener("pointerdown", (ev) => {
  if (state.mode === "none") return;
  const at = toViewBox(ev);
  const m = bodyMetrics(state.params, state.view);
  const sideAnchor = m.view === "side" ? m.torso.nearHand : null;
  let target: Offsets | null = null;
  let anchor = { x: 0, y: 0 };
  if (state.mode === "weaponLeft") {
    target = state.draft.weaponLeft;
    anchor = sideAnchor ?? m.torso.handLeft;
  } else if (state.mode === "weaponRight") {
    target = state.draft.weaponRight;
    anchor = sideAnchor ?? m.torso.handRight;
  } else {
    const m = bodyMetrics(state.params, state.view);
    const l = m.torso.handLeft;
    const r = m.torso.handRight;
    // выбранная кисть — та, что ближе к курсору в текущей (со смещениями) позиции
    const wl = state.draft.weaponLeft;
    const wr = state.draft.weaponRight;
    const hl = state.draft.handLeft;
    const hr = state.draft.handRight;
    const dl = Math.hypot(at.x - (l.x + wl.dx + hl.dx), at.y - (l.y + wl.dy + hl.dy));
    const dr = Math.hypot(at.x - (r.x + wr.dx + hr.dx), at.y - (r.y + wr.dy + hr.dy));
    state.pickedHand = dl <= dr ? "handLeft" : "handRight";
    target = state.draft[state.pickedHand];
    anchor = state.pickedHand === "handLeft" ? (sideAnchor ?? m.torso.handLeft) : (sideAnchor ?? m.torso.handRight);
  }
  drag = { startX: ev.clientX, startY: ev.clientY, base: { ...target! }, target, anchor };
  try {
    stage.setPointerCapture(ev.pointerId);
  } catch {
    // синтетические события (тесты): capture не обязателен
  }
  renderStatus();
});

stage.addEventListener("pointermove", (ev) => {
  if (!drag || !drag.target) return;
  const rect = stage.querySelector("svg")!.getBoundingClientRect();
  const rawX = drag.base.dx + ((ev.clientX - drag.startX) / rect.width) * 64;
  const rawY = drag.base.dy + ((ev.clientY - drag.startY) / rect.height) * 64;
  // якорь элемента не выходит за квадрат-границу
  drag.target.dx = clamp(rawX, DRAG_BOUNDS.x - drag.anchor.x, DRAG_BOUNDS.x + DRAG_BOUNDS.w - drag.anchor.x);
  drag.target.dy = clamp(rawY, DRAG_BOUNDS.y - drag.anchor.y, DRAG_BOUNDS.y + DRAG_BOUNDS.h - drag.anchor.y);
  renderStage();
  renderStatus();
});

stage.addEventListener("pointerup", () => {
  drag = null;
});

// отладка/тесты из консоли и playwright
(window as unknown as { __editor: unknown }).__editor = { state, setMode, setView, save, mirror, reset };

refresh();
