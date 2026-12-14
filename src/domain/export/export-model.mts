import { exportScaleSchema, type CardDimensions, type CardType, type ExportScale } from "../cards/card-rules.mts";
import type { EditorState } from "../cards/editor-state.mts";
import { getTeamArtwork, getTeamFlagGeometry, type NationalFlagGeometry } from "../cards/team-catalog.mts";
import type { CardFrame, CardTemplate } from "../cards/template.mts";
import type { EditorStore, EditorStoreState } from "../../stores/editor-store.mts";

export const DEFAULT_EXPORT_SCALE: ExportScale = 2;
export const DEFAULT_PNG_LIMITS = { maxSide: 4096, maxPixels: 8_000_000 } as const;
export type PngOutput = CardDimensions & { pixelRatio: ExportScale };

export function getPngOutput(card: CardDimensions, requested: unknown, limits: { maxSide: number; maxPixels: number } = DEFAULT_PNG_LIMITS): PngOutput {
  const parsed = exportScaleSchema.safeParse(requested);
  if (!parsed.success) throw new Error("Choose 1×, 2×, or 3× export resolution.");
  const pixelRatio = parsed.data;
  const width = card.width * pixelRatio;
  const height = card.height * pixelRatio;
  if (!Number.isSafeInteger(card.width) || !Number.isSafeInteger(card.height)
    || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) {
    throw new Error("The selected template has invalid dimensions.");
  }
  if (width > limits.maxSide || height > limits.maxSide || width * height > limits.maxPixels) {
    throw new Error("These output dimensions exceed the browser export limit. Choose a smaller resolution.");
  }
  return { width, height, pixelRatio };
}

const MAX_FILENAME_BYTES = 200;
const reserved = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/iu;

export function sanitizePngName(value: string, fallback = "efcc-card"): string {
  const trimEnd = (text: string) => text.replace(/[.\s]+$/gu, "");
  const clean = (text: string) => trimEnd(trimEnd(text.normalize("NFC").trim().replace(/[<>:"/\\|?*\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, "-"))
    .replace(/(?:\.png[.\s]*)+$/iu, ""));
  const candidate = clean(value) || clean(fallback) || "efcc-card";
  const encoder = new TextEncoder();
  let stem = reserved.test(candidate.split(".", 1)[0].trimEnd()) ? "_" : "";
  let bytes = stem.length;
  for (const character of candidate) {
    const size = encoder.encode(character).length;
    if (bytes + size > MAX_FILENAME_BYTES - 4) break;
    stem += character;
    bytes += size;
  }
  return `${trimEnd(stem) || "efcc-card"}.png`;
}

export function defaultPngName(player: string, type: CardType | null) {
  const name = player.trim().replace(/\s+/gu, "-");
  return sanitizePngName(name || type ? ["efcc", name, type].filter(Boolean).join("-") : "efcc-card");
}

export function completedCardIssues(store: EditorStore, state: EditorStoreState) {
  const result = store.selectors.completedValidation(state);
  return result.success ? [] : [...new Set(result.error.issues.map(({ message }) => message))];
}

export type ExportPlan = {
  project: EditorState;
  epoch: number;
  template: CardTemplate;
  frame: CardFrame;
  teamArtwork: string;
  flagGeometry?: NationalFlagGeometry;
  output: PngOutput;
};

export function captureExportPlan(store: EditorStore, scale: unknown): ExportPlan {
  const state = store.getState();
  const issues = completedCardIssues(store, state);
  if (issues.length) throw new Error(issues[0]);
  const template = store.selectors.template(state);
  const frame = store.selectors.frame(state);
  const team = store.selectors.teamEntry(state);
  if (!template || !frame || !team) throw new Error("Choose a template, frame, and team before exporting.");
  return { project: state.project, epoch: store.getProjectEpoch(), template, frame, teamArtwork: getTeamArtwork(team).path,
    flagGeometry: getTeamFlagGeometry(team),
    output: getPngOutput(template.dimensions, scale) };
}

export function matchesExportProject(store: EditorStore, plan: ExportPlan) {
  return store.getState().project === plan.project && store.getProjectEpoch() === plan.epoch;
}
