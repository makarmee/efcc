import type { CardDimensions } from "../cards/card-rules.mts";
import { defaultCutCurvature, type BottomEffects } from "../cards/player-image.mts";

export type BottomEffect = keyof BottomEffects;
export type BottomEffectPosition = "cut" | "curvature" | "start" | "end";

export const bottomPositionLabels = {
  cut: "Cut position",
  curvature: "Curvature",
  start: "Fade start",
  end: "Fade end",
} as const;

export function getBottomPosition(effects: BottomEffects, control: BottomEffectPosition) {
  if (control === "curvature") return effects.cut.curvature ?? defaultCutCurvature;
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
  if (control === "curvature") return { ...effects, cut: { ...effects.cut, curvature: position } };
  return control === "cut"
    ? { ...effects, cut: { ...effects.cut, position } }
    : { ...effects, fade: { ...effects.fade, [control]: position } };
}

export function getBottomLimit(effects?: BottomEffects) {
  return Math.min(effects?.cut.enabled ? effects.cut.position : 1, effects?.fade.enabled ? effects.fade.end : 1);
}

export function getBottomCutArc(cut: BottomEffects["cut"] | undefined, source: CardDimensions) {
  if (!cut?.enabled || !cut.shape || cut.shape === "straight") return;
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
  return {
    cx: 0.5, cy: cut.position - verticalRadius / source.height,
    rx: horizontalRadius / source.width, ry: verticalRadius / source.height,
    start, end: Math.PI - start, edge: cut.position - depth / source.height,
  };
}

export type BottomCutArc = NonNullable<ReturnType<typeof getBottomCutArc>>;
type CutContext = Pick<CanvasRenderingContext2D, "moveTo" | "lineTo" | "ellipse" | "closePath">;

export function traceBottomCut(context: CutContext, arc: BottomCutArc, x: number, y: number, { width, height }: CardDimensions) {
  context.moveTo(x, y);
  context.lineTo(x + width, y);
  context.lineTo(x + width, y + arc.edge * height);
  context.ellipse(x + arc.cx * width, y + arc.cy * height, arc.rx * width, arc.ry * height, 0, arc.start, arc.end);
  context.closePath();
}

export function bottomCutSvgPath(arc: BottomCutArc, clip = false) {
  const edge = `A ${arc.rx} ${arc.ry} 0 0 1 0 ${arc.edge}`;
  return clip ? `M 0 0 H 1 V ${arc.edge} ${edge} Z` : `M 1 ${arc.edge} ${edge}`;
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
