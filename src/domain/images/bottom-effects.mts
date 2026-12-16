import type { CardDimensions } from "../cards/card-rules.mts";
import { defaultCutCurvature, type BottomCutGeometry, type BottomCutShape, type BottomEffects } from "../cards/player-image.mts";

export type BottomEffect = keyof BottomEffects;
export type BottomEffectPosition = "cut" | "start" | "end";

export const bottomPositionLabels = {
  cut: "Cut position",
  start: "Fade start",
  end: "Fade end",
} as const;

export function getBottomPosition(effects: BottomEffects, control: BottomEffectPosition) {
  return control === "cut" ? effects.cut.position : effects.fade[control];
}

export function getBottomPositionRange(effects: BottomEffects, control: BottomEffectPosition) {
  // UI positions step by a tenth of a percent. Keep at least one step between fade handles.
  const min = control === "end" ? (Math.floor(effects.fade.start * 1000 + 1e-9) + 1) / 1000 : 0;
  const max = control === "start" ? (Math.ceil(effects.fade.end * 1000 - 1e-9) - 1) / 1000 : 1;
  return { min: Math.min(1, min), max: Math.max(0, max) };
}

export function updateBottomPosition(effects: BottomEffects, control: BottomEffectPosition, value: number): BottomEffects {
  if (!Number.isFinite(value)) return effects;
  const { min, max } = getBottomPositionRange(effects, control);
  const position = Math.max(min, Math.min(max, Math.round(value * 1000) / 1000));
  return control === "cut"
    ? { ...effects, cut: { ...effects.cut, position } }
    : { ...effects, fade: { ...effects.fade, [control]: position } };
}

export function getBottomLimit(effects?: BottomEffects, arc?: BottomCutArc) {
  const cut = arc ? Math.max(0, Math.min(1, arc.bottom)) : effects?.cut.enabled ? effects.cut.position : 1;
  return Math.min(cut, effects?.fade.enabled ? effects.fade.end : 1);
}

type Cut = BottomEffects["cut"];

function legacyCutGeometry(cut: Cut, source: CardDimensions): BottomCutGeometry | undefined {
  if (!cut.shape || cut.shape === "straight") return;
  const curvature = cut.curvature ?? defaultCutCurvature;
  if (!curvature || !cut.position) return;
  const halfWidth = source.width / 2;
  const maximumDepth = cut.shape === "circle" ? Math.min(halfWidth, source.height / 2) : source.height * 0.45;
  const depth = Math.min(cut.position * source.height, maximumDepth) * curvature;
  if (depth < 1e-8) return;
  const horizontalRadius = cut.shape === "circle" ? (halfWidth ** 2 + depth ** 2) / (2 * depth) : halfWidth * 1.25;
  const ratio = Math.min(1, halfWidth / horizontalRadius);
  const start = Math.acos(ratio);
  const verticalRadius = cut.shape === "circle" ? horizontalRadius : depth / (1 - Math.sin(start));
  const center = { x: halfWidth, y: cut.position * source.height - verticalRadius };
  return cut.shape === "circle" ? { kind: "circle", ...center, radius: horizontalRadius }
    : { kind: "ellipse", ...center, width: horizontalRadius * 2, height: verticalRadius * 2 };
}

export function getCutRadii(geometry: BottomCutGeometry): { x: number; y: number } {
  return geometry.kind === "circle" ? { x: geometry.radius, y: geometry.radius }
    : { x: geometry.width / 2, y: geometry.height / 2 };
}

export type CutGeometryControl = "x" | "y" | "radius" | "width" | "height";

export function getCutGeometryControl(geometry: BottomCutGeometry, field: CutGeometryControl, source: CardDimensions) {
  if (field === "x") return { min: 0, max: source.width, value: geometry.x };
  const radii = getCutRadii(geometry);
  if (field === "y") return { min: Math.floor(Math.min(-source.height - radii.y, geometry.y)), max: source.height, value: geometry.y };
  const value = field === "radius" ? radii.x : radii[field === "width" ? "x" : "y"] * 2;
  return { min: 1, max: Math.max(Math.ceil(value), 2 * Math.max(source.width, source.height)), value };
}

export function updateCutGeometry(geometry: BottomCutGeometry, field: CutGeometryControl, value: number, source: CardDimensions): BottomCutGeometry {
  if (!Number.isFinite(value) || !(field in geometry)) return geometry;
  const range = getCutGeometryControl(geometry, field, source);
  if (Math.abs(value - range.value) < 0.5) return geometry;
  const next = Math.max(range.min, Math.min(range.max, Math.round(value)));
  return next === range.value ? geometry : { ...geometry, [field]: next };
}

function defaultCutGeometry(shape: Exclude<BottomCutShape, "straight">, position: number, source: CardDimensions): BottomCutGeometry {
  const x = source.width / 2;
  if (shape === "circle") {
    const radius = Math.max(1, Math.min(source.width, source.height) / 2);
    return { kind: shape, x, y: position * source.height - radius, radius };
  }
  const height = Math.max(2, source.height / 2);
  return { kind: shape, x, y: position * source.height - height / 2, width: source.width, height };
}

export function getEditableCutGeometry(cut: Cut, source: CardDimensions) {
  if (!cut.shape || cut.shape === "straight") return;
  return cut.geometry ?? legacyCutGeometry(cut, source) ?? defaultCutGeometry(cut.shape, cut.position, source);
}

export function withCutGeometry(effects: BottomEffects, geometry: BottomCutGeometry): BottomEffects {
  const { curvature: _legacy, ...cut } = effects.cut;
  return { ...effects, cut: { ...cut, shape: geometry.kind, geometry } };
}

export function changeCutShape(effects: BottomEffects, shape: BottomCutShape, source: CardDimensions): BottomEffects {
  if ((effects.cut.shape ?? "straight") === shape) return effects;
  if (shape === "straight") return { ...effects, cut: { enabled: effects.cut.enabled, position: effects.cut.position } };
  const previous = getEditableCutGeometry(effects.cut, source);
  if (!previous) return withCutGeometry(effects, defaultCutGeometry(shape, effects.cut.position, source));
  const radii = getCutRadii(previous);
  if (shape === "ellipse") {
    return withCutGeometry(effects, { kind: shape, x: previous.x, y: previous.y, width: radii.x * 2, height: radii.y * 2 });
  }
  const radius = Math.min(radii.x, radii.y);
  return withCutGeometry(effects, { kind: shape, x: previous.x, y: previous.y + radii.y - radius, radius });
}

export function getBottomCutArc(cut: Cut | undefined, source: CardDimensions) {
  if (!cut?.enabled) return;
  const geometry = cut.geometry ?? legacyCutGeometry(cut, source);
  if (!geometry) return;
  const radii = getCutRadii(geometry);
  const cx = geometry.x / source.width, cy = geometry.y / source.height;
  const rx = radii.x / source.width, ry = radii.y / source.height;
  const left = Math.max(0, Math.min(1, cx - rx)), right = Math.max(0, Math.min(1, cx + rx));
  const angle = (x: number) => Math.acos(Math.max(-1, Math.min(1, (x - cx) / rx)));
  const start = angle(right), end = angle(left);
  return {
    cx, cy, rx, ry, left, right, start, end,
    leftY: left > 0 ? cy : cy + ry * Math.sin(end),
    rightY: right < 1 ? cy : cy + ry * Math.sin(start),
    bottom: cy + ry * Math.sin(Math.max(start, Math.min(end, Math.PI / 2))),
    edge: cy + ry * Math.sin(start),
  };
}

export type BottomCutArc = NonNullable<ReturnType<typeof getBottomCutArc>>;
type CutContext = Pick<CanvasRenderingContext2D, "moveTo" | "lineTo" | "ellipse" | "closePath">;

export function traceBottomCut(context: CutContext, arc: BottomCutArc, x: number, y: number, { width, height }: CardDimensions) {
  const top = y + Math.min(0, arc.cy) * height;
  context.moveTo(x, top);
  context.lineTo(x + width, top);
  context.lineTo(x + width, y + arc.rightY * height);
  context.lineTo(x + arc.right * width, y + arc.rightY * height);
  context.ellipse(x + arc.cx * width, y + arc.cy * height, arc.rx * width, arc.ry * height, 0, arc.start, arc.end);
  context.lineTo(x, y + arc.leftY * height);
  context.closePath();
}

export function bottomCutSvgPath(arc: BottomCutArc, clip = false) {
  const edge = `H ${arc.right} A ${arc.rx} ${arc.ry} 0 0 1 ${arc.left} ${arc.leftY} H 0`;
  return clip ? `M 0 ${Math.min(0, arc.cy)} H 1 V ${arc.rightY} ${edge} Z` : `M 1 ${arc.rightY} ${edge}`;
}

export function bottomMaskImage(effects: BottomEffects, hasCutArc = false) {
  const limit = hasCutArc ? (effects.fade.enabled ? effects.fade.end : 1) : getBottomLimit(effects);
  const { fade } = effects;
  if (limit === 0) return "linear-gradient(transparent, transparent)";
  if (!fade.enabled || fade.start >= limit) {
    return limit === 1 ? undefined : `linear-gradient(to bottom, black ${limit * 100}%, transparent ${limit * 100}%)`;
  }
  const opacityAtLimit = (fade.end - limit) / (fade.end - fade.start);
  return `linear-gradient(to bottom, black ${fade.start * 100}%, rgba(0, 0, 0, ${opacityAtLimit}) ${limit * 100}%, transparent ${limit * 100}%)`;
}
