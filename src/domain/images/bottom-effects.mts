import type { BottomEffects } from "../cards/player-image.mts";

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

export function getBottomLimit(effects?: BottomEffects) {
  return Math.min(effects?.cut.enabled ? effects.cut.position : 1, effects?.fade.enabled ? effects.fade.end : 1);
}

export function bottomMaskImage(effects: BottomEffects) {
  const limit = getBottomLimit(effects);
  const { fade } = effects;
  if (limit === 0) return "linear-gradient(transparent, transparent)";
  if (!fade.enabled || fade.start >= limit) {
    return limit === 1 ? undefined : `linear-gradient(to bottom, black ${limit * 100}%, transparent ${limit * 100}%)`;
  }
  const opacityAtLimit = (fade.end - limit) / (fade.end - fade.start);
  return `linear-gradient(to bottom, black ${fade.start * 100}%, rgba(0, 0, 0, ${opacityAtLimit}) ${limit * 100}%, transparent ${limit * 100}%)`;
}
