import { CARD_TYPE_RULES } from "../../domain/cards/card-rules.mts";
import type { TemplateCatalog } from "../../domain/cards/catalog.mts";
import type { EditorState, SelectionChange, TransitionConflict } from "../../domain/cards/editor-state.mts";
import { resolveTemplate } from "../../domain/cards/registry.mts";
import type { TypographySettings } from "../../domain/cards/template.mts";
import type { TransitionResolution } from "../../stores/editor-store.mts";

export const TEXT_FIELD_LABELS = {
  name: "Player name",
  rating: "Overall rating",
  position: "Position",
  date: "Date",
} satisfies Record<keyof TypographySettings, string>;

export function getThumbnailSources(asset: string, thumbnail?: string): string[] {
  return thumbnail && thumbnail !== asset ? [thumbnail, asset] : [asset];
}

export function getSelectionTargetName(catalog: TemplateCatalog, change: SelectionChange): string | undefined {
  switch (change.kind) {
    case "card-type": return CARD_TYPE_RULES[change.cardType].name;
    case "series": return catalog.series.find(({ id }) => id === change.seriesId)?.name;
    case "template": return resolveTemplate(catalog, change.templateId)?.name;
    case "frame": return catalog.frames.find(({ id }) => id === change.frameId)?.name;
  }
}

export function getConfirmedResolution(
  conflicts: readonly TransitionConflict[],
  images: EditorState["images"],
  choices: TransitionResolution,
): TransitionResolution | null {
  const removeImageIds = choices.removeImageIds ?? [];
  const resetFontSizes = choices.resetFontSizes ?? [];
  const selectedImages = new Set(removeImageIds);
  const fontFields = new Set(resetFontSizes);
  const imageLimit = conflicts.find((item) => item.code === "image-limit");
  const hasDate = conflicts.some((item) => item.code === "date-not-applicable");
  const fontConflicts = conflicts.filter((item) => "field" in item);

  if (conflicts.some((item) => item.code === "invalid-selection")) return null;
  if (imageLimit) {
    if (selectedImages.size !== removeImageIds.length || removeImageIds.some((id) => !images.some((image) => image.id === id))
      || images.length - selectedImages.size > imageLimit.maximum) return null;
  } else if (removeImageIds.length > 0) {
    return null;
  }
  if (hasDate !== (choices.clearDate === true)) return null;
  if (fontFields.size !== fontConflicts.length || fontFields.size !== resetFontSizes.length
    || fontConflicts.some(({ field }) => !fontFields.has(field))) return null;

  return {
    ...(imageLimit ? { removeImageIds: images.filter(({ id }) => selectedImages.has(id)).map(({ id }) => id) } : {}),
    ...(hasDate ? { clearDate: true as const } : {}),
    ...(fontConflicts.length ? { resetFontSizes } : {}),
  };
}
