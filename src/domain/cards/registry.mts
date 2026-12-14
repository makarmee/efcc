import { z } from "zod";
import { cardTypeSchema, getEffectiveImageLimits, idSchema, type CardType } from "./card-rules.mts";
import type { TemplateCatalog } from "./catalog.mts";
import { TEXT_FIELDS, type CardTemplate, type TypographySettings } from "./template.mts";

export const cardSelectionSchema = z.strictObject({
  cardType: cardTypeSchema.nullable(),
  seriesId: idSchema.nullable(),
  templateId: idSchema.nullable(),
  frameId: idSchema.nullable(),
});
export type CardSelection = z.infer<typeof cardSelectionSchema>;

export function listCardTypes(): readonly CardType[] {
  return cardTypeSchema.options;
}

export function listSeries(catalog: TemplateCatalog, cardType: CardType) {
  return catalog.series.filter((series) => series.cardType === cardType);
}

export function listTemplates(catalog: TemplateCatalog, seriesId: string) {
  return catalog.templates.filter((template) => template.seriesId === seriesId);
}

export function listTemplatesByCardType(catalog: TemplateCatalog, cardType: CardType) {
  const seriesIds = new Set(listSeries(catalog, cardType).map(({ id }) => id));
  return catalog.templates.filter(({ seriesId }) => seriesIds.has(seriesId));
}

export function resolveTemplate(catalog: TemplateCatalog, templateId: string) {
  return catalog.templates.find(({ id }) => id === templateId);
}

export function resolveCompatibleFrame(catalog: TemplateCatalog, templateId: string, frameId: string) {
  if (!resolveTemplate(catalog, templateId)?.frameIds.includes(frameId)) return undefined;
  return catalog.frames.find(({ id }) => id === frameId);
}

export function resolveSelectedFrame(catalog: TemplateCatalog, templateId: string, frameId: string) {
  const template = resolveTemplate(catalog, templateId);
  if (!template?.frameIds.includes(frameId) && !template?.savedFrameIds?.includes(frameId)) return undefined;
  return catalog.frames.find(({ id }) => id === frameId);
}

export function listCompatibleFrames(catalog: TemplateCatalog, templateId: string) {
  const template = resolveTemplate(catalog, templateId);
  if (!template) return [];
  return template.frameIds.flatMap((id) => {
    const frame = catalog.frames.find((frame) => frame.id === id);
    return frame ? [frame] : [];
  });
}

export function resolveDefaultFrame(catalog: TemplateCatalog, templateId: string) {
  const template = resolveTemplate(catalog, templateId);
  return template && resolveCompatibleFrame(catalog, templateId, template.defaultFrameId);
}

export function resolveImageLimits(catalog: TemplateCatalog, templateId: string) {
  const template = resolveTemplate(catalog, templateId);
  const series = catalog.series.find(({ id }) => id === template?.seriesId);
  return series && template ? getEffectiveImageLimits(series.cardType, template.imageConstraints) : undefined;
}

export function resolveDefaultTypography(template: CardTemplate): TypographySettings {
  const sizes: TypographySettings = {};
  for (const field of TEXT_FIELDS) {
    const typography = template.typography[field];
    if (typography) sizes[field] = typography.fontSize.default;
  }
  return sizes;
}

export function resolveTemplateLayout(catalog: TemplateCatalog, templateId: string) {
  return resolveTemplate(catalog, templateId)?.layout;
}

export function getSelectionIssue(catalog: TemplateCatalog, selection: CardSelection) {
  const { cardType, seriesId, templateId, frameId } = selection;
  if (seriesId !== null && !catalog.series.some((series) => series.id === seriesId && series.cardType === cardType)) {
    return { field: "seriesId", message: "Choose a series that belongs to the selected card type." } as const;
  }
  if (templateId !== null && !catalog.templates.some((template) => template.id === templateId && template.seriesId === seriesId)) {
    return { field: "templateId", message: "Choose a template that belongs to the selected series." } as const;
  }
  if (frameId !== null && (templateId === null || !resolveSelectedFrame(catalog, templateId, frameId))) {
    return { field: "frameId", message: "Choose a frame that is compatible with the selected template." } as const;
  }
  return undefined;
}

export function isSelectionCompatible(catalog: TemplateCatalog, selection: CardSelection): boolean {
  return !getSelectionIssue(catalog, selection);
}

export function resolveDefaultSelection(
  catalog: TemplateCatalog,
  { cardType, seriesId, templateId, frameId }: Partial<CardSelection> = {},
): CardSelection | undefined {
  const requestedTemplate = templateId ? resolveTemplate(catalog, templateId) : undefined;
  const requestedSeries = catalog.series.find(({ id }) => id === (seriesId ?? requestedTemplate?.seriesId));
  const configuredSeries = catalog.series.find(({ id }) => listTemplates(catalog, id).length > 0) ?? catalog.series[0];
  const selectedType = cardType === undefined ? (requestedSeries ?? configuredSeries)?.cardType ?? null : cardType;
  const series = selectedType === null ? [] : listSeries(catalog, selectedType);
  const defaultSeries = series.find(({ id }) => listTemplates(catalog, id).length > 0) ?? series[0];
  const selectedSeries = seriesId === undefined ? requestedTemplate?.seriesId ?? defaultSeries?.id ?? null : seriesId;
  const selectedTemplate = templateId === undefined
    ? (selectedSeries === null ? null : listTemplates(catalog, selectedSeries)[0]?.id ?? null)
    : templateId;
  const selectedFrame = frameId === undefined
    ? (selectedTemplate === null ? null : resolveDefaultFrame(catalog, selectedTemplate)?.id ?? null)
    : frameId;

  const selection = { cardType: selectedType, seriesId: selectedSeries, templateId: selectedTemplate, frameId: selectedFrame };
  return isSelectionCompatible(catalog, selection) ? selection : undefined;
}
