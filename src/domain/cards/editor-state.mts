import { z } from "zod";
import { CARD_TYPE_RULES, getEffectiveImageLimits, type CardType } from "./card-rules.mts";
import type { TemplateCatalog } from "./catalog.mts";
import { playerInfoSchema, teamSelectionSchema } from "./player.mts";
import { playerImageSchema } from "./player-image.mts";
import {
  cardSelectionSchema, getSelectionIssue, isSelectionCompatible, resolveCompatibleFrame,
  resolveDefaultSelection, resolveDefaultTypography, resolveTemplate, type CardSelection,
} from "./registry.mts";
import { emptyTeamRegistry, type TeamRegistry } from "./team-registry.mts";
import { isEditableFontSize, isRestorableFontSize, TEXT_FIELDS, typographySettingsSchema, type TypographySettings } from "./template.mts";

export const EDITOR_SCHEMA_VERSION = 1;

const editorDraftSchema = z.strictObject({
  schemaVersion: z.literal(EDITOR_SCHEMA_VERSION),
  selection: cardSelectionSchema,
  player: playerInfoSchema,
  team: teamSelectionSchema.nullable(),
  images: z.array(playerImageSchema),
  typography: typographySettingsSchema,
});
export type EditorState = z.infer<typeof editorDraftSchema>;

export type EditorUiState = {
  selectedImageId: string | null;
  activeTab: string | null;
  previewZoom: number;
  openDialog: string | null;
};

function validateDraftRules(draft: EditorState, catalog: TemplateCatalog, teams: TeamRegistry, ctx: z.RefinementCtx) {
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
  const { selection, typography, player, images, team } = draft;
  const selectionIssue = getSelectionIssue(catalog, selection);
  if (selectionIssue) issue(["selection", selectionIssue.field], selectionIssue.message);
  if (team && !teams.hasSelection(team)) {
    issue(["team", team.kind === "club" ? "clubId" : "nationId"], "Choose a team from the active catalog.");
  }

  const layerIds = new Set<string>();
  const sourceIds = new Set(images.map(({ assetId }) => assetId));
  const maskSources = new Map<string, string>();
  images.forEach(({ id, assetId, maskId }, index) => {
    if (layerIds.has(id)) issue(["images", index, "id"], `Duplicate image layer ID "${id}".`);
    layerIds.add(id);
    if (maskId) {
      const source = maskSources.get(maskId);
      if (sourceIds.has(maskId) || (source && source !== assetId)) {
        issue(["images", index, "maskId"], "The mask must refer to a separate asset for this image source.");
      }
      maskSources.set(maskId, assetId);
    }
  });

  if (player.date !== undefined && (selection.cardType === null || CARD_TYPE_RULES[selection.cardType].date !== "required")) {
    issue(["player", "date"], "Choose a card type that uses a date or clear the date.");
  }
  if (selectionIssue) return;

  const template = selection.templateId === null ? undefined : resolveTemplate(catalog, selection.templateId);
  if (selection.cardType !== null) {
    const { max } = getEffectiveImageLimits(selection.cardType, template?.imageConstraints);
    if (max !== null && images.length > max) {
      issue(["images"], `Use at most ${max} player image${max === 1 ? "" : "s"} for this selection.`);
    }
  }

  for (const field of TEXT_FIELDS) {
    const size = typography[field];
    if (size === undefined) continue;
    const range = template?.typography[field]?.fontSize;
    if (!range) {
      issue(["typography", field], "This font size does not apply to the selected template.");
    } else if (!isRestorableFontSize(range, size)) {
      issue(["typography", field], `Use a font size between ${range.min} and ${range.max}.`);
    }
  }
}

export function validateEditorDraft(input: unknown, catalog: TemplateCatalog, teams = emptyTeamRegistry) {
  return editorDraftSchema.superRefine((draft, ctx) => validateDraftRules(draft, catalog, teams, ctx)).safeParse(input);
}

export function validateCompletedCard(input: unknown, catalog: TemplateCatalog, teams = emptyTeamRegistry) {
  return editorDraftSchema.superRefine((draft, ctx) => {
    validateDraftRules(draft, catalog, teams, ctx);
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    const { selection, player, team, images } = draft;
    const requiredSelections = [
      ["cardType", "Choose a card type."],
      ["seriesId", "Choose a card series."],
      ["templateId", "Choose a card template."],
      ["frameId", "Choose a compatible frame."],
    ] as const;
    for (const [field, message] of requiredSelections) {
      if (selection[field] === null) issue(["selection", field], message);
    }
    if (player.name.trim() === "") issue(["player", "name"], "Enter a player name.");
    if (player.rating === null) issue(["player", "rating"], "Enter an overall rating.");
    if (player.position === null) issue(["player", "position"], "Choose a player position.");
    if (team === null) issue(["team"], "Choose a club or a national team.");
    if (selection.cardType === null) return;

    const rule = CARD_TYPE_RULES[selection.cardType];
    if (rule.date === "required" && player.date === undefined) {
      issue(["player", "date"], `Enter a valid date for this ${rule.name} card.`);
    }
    const template = selection.templateId === null ? undefined : resolveTemplate(catalog, selection.templateId);
    const { min } = getEffectiveImageLimits(selection.cardType, template?.imageConstraints);
    if (images.length < min) {
      issue(["images"], `Add at least ${min} player image${min === 1 ? "" : "s"}.`);
    }
  }).safeParse(input);
}

export function createInitialEditorDraft(catalog: TemplateCatalog): EditorState {
  const selection = resolveDefaultSelection(catalog)
    ?? { cardType: null, seriesId: null, templateId: null, frameId: null };
  const template = selection.templateId === null ? undefined : resolveTemplate(catalog, selection.templateId);
  return {
    schemaVersion: EDITOR_SCHEMA_VERSION,
    selection,
    player: { name: "", rating: null, position: null },
    team: null,
    images: [],
    typography: template ? resolveDefaultTypography(template) : {},
  };
}

export type SelectionChange =
  | { kind: "card-type"; cardType: CardType }
  | { kind: "series"; seriesId: string }
  | { kind: "template"; templateId: string }
  | { kind: "frame"; frameId: string };

export type TransitionConflict =
  | { code: "invalid-selection"; message: string }
  | { code: "image-limit"; maximum: number; message: string }
  | { code: "date-not-applicable"; date: string; message: string }
  | { code: "font-size-not-applicable"; field: keyof TypographySettings; size: number; message: string }
  | { code: "font-size-out-of-range"; field: keyof TypographySettings; size: number; min: number; max: number; message: string };

type SelectionTransition =
  | { status: "applied"; draft: EditorState }
  | { status: "conflict"; conflicts: TransitionConflict[] };

function resolveTransitionSelection(catalog: TemplateCatalog, current: CardSelection, change: SelectionChange) {
  switch (change.kind) {
    case "card-type":
      return change.cardType === current.cardType ? current : resolveDefaultSelection(catalog, { cardType: change.cardType });
    case "series":
      return change.seriesId === current.seriesId ? current : resolveDefaultSelection(catalog, {
        cardType: current.cardType, seriesId: change.seriesId,
      });
    case "template":
      return change.templateId === current.templateId ? current : resolveDefaultSelection(catalog, {
        cardType: current.cardType, templateId: change.templateId,
      });
    case "frame":
      return current.templateId !== null && resolveCompatibleFrame(catalog, current.templateId, change.frameId)
        ? { ...current, frameId: change.frameId } : undefined;
  }
}

export function transitionSelection(catalog: TemplateCatalog, draft: EditorState, change: SelectionChange): SelectionTransition {
  const resolved = resolveTransitionSelection(catalog, draft.selection, change);
  if (!resolved || !isSelectionCompatible(catalog, resolved)) {
    return { status: "conflict", conflicts: [{
      code: "invalid-selection", message: "Choose an option that belongs to the current card hierarchy.",
    }] };
  }
  if (resolved === draft.selection) return { status: "applied", draft };

  const previousTemplate = draft.selection.templateId === null
    ? undefined : resolveTemplate(catalog, draft.selection.templateId);
  const nextTemplate = resolved.templateId === null ? undefined : resolveTemplate(catalog, resolved.templateId);
  const previousFrameId = draft.selection.frameId;
  const keepFrame = change.kind !== "frame" && previousFrameId !== null && nextTemplate
    && resolveCompatibleFrame(catalog, nextTemplate.id, previousFrameId);
  const selection = keepFrame ? { ...resolved, frameId: previousFrameId } : resolved;
  const conflicts: TransitionConflict[] = [];

  if (selection.cardType !== null) {
    const { max } = getEffectiveImageLimits(selection.cardType, nextTemplate?.imageConstraints);
    if (max !== null && draft.images.length > max) {
      conflicts.push({ code: "image-limit", maximum: max, message: `Choose which images to keep before switching. The target allows ${max}.` });
    }
  }
  if (draft.player.date !== undefined && (selection.cardType === null || CARD_TYPE_RULES[selection.cardType].date !== "required")) {
    conflicts.push({ code: "date-not-applicable", date: draft.player.date, message: "The target card does not use a date. Clear it before switching." });
  }

  const typography = nextTemplate?.id === previousTemplate?.id
    ? draft.typography
    : nextTemplate ? resolveDefaultTypography(nextTemplate) : {};
  if (nextTemplate?.id !== previousTemplate?.id) {
    for (const field of TEXT_FIELDS) {
      const size = draft.typography[field];
      if (size === undefined || size === previousTemplate?.typography[field]?.fontSize.default) continue;
      const range = nextTemplate?.typography[field]?.fontSize;
      if (!range) {
        conflicts.push({ code: "font-size-not-applicable", field, size, message: `The target does not use the ${field} font size. Reset it before switching.` });
      } else if (!isEditableFontSize(range, size)) {
        conflicts.push({ code: "font-size-out-of-range", field, size, min: range.min, max: range.max, message: `The target ${field} font size must be between ${range.min} and ${range.max}. Reset it before switching.` });
      } else {
        typography[field] = size;
      }
    }
  }

  return conflicts.length > 0
    ? { status: "conflict", conflicts }
    : { status: "applied", draft: { ...draft, selection, typography } };
}
