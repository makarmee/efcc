import { templateCatalogSchema, type TemplateCatalog } from "../../domain/cards/catalog.mts";
import { getEffectiveImageLimits } from "../../domain/cards/card-rules.mts";
import { createDefaultImageTransform, type PlayerImage } from "../../domain/cards/player-image.mts";
import { type CardTemplate, type RenderingLayer } from "../../domain/cards/template.mts";
import { getPngOutput } from "../../domain/export/export-model.mts";

export function validateCalibration(original: CardTemplate, draft: CardTemplate, catalog: TemplateCatalog) {
  if (original.id !== draft.id || original.seriesId !== draft.seriesId
    || original.background.id !== draft.background.id || original.background.path !== draft.background.path
    || original.defaultFrameId !== draft.defaultFrameId
    || JSON.stringify(original.frameIds) !== JSON.stringify(draft.frameIds)) {
    return { issues: ["Keep the template, background and frame references unchanged while calibrating."], template: undefined };
  }
  const parsed = templateCatalogSchema.safeParse({ ...catalog, templates: [draft] });
  if (!parsed.success) {
    return { issues: parsed.error.issues.map(({ message }) => message), template: undefined };
  }
  try {
    getPngOutput(draft.dimensions, 1);
  } catch (error) {
    return { issues: [error instanceof Error ? error.message : "The canvas dimensions are invalid."], template: undefined };
  }
  return { template: parsed.data.templates[0], issues: [] };
}

export function createCalibration(original: CardTemplate) {
  return { draft: structuredClone(original), preview: original, issues: [] as string[] };
}

export function updateCalibration(
  state: ReturnType<typeof createCalibration>, draft: CardTemplate, original: CardTemplate, catalog: TemplateCatalog,
) {
  const { template, issues } = validateCalibration(original, draft, catalog);
  return { draft, preview: template ?? state.preview, issues };
}

export const serializeCalibration = (template: CardTemplate) => JSON.stringify(template, null, 2);

export function moveCalibrationLayer(order: readonly RenderingLayer[], layer: RenderingLayer, offset: -1 | 1) {
  const index = order.indexOf(layer);
  const target = index + offset;
  if (index < 1 || target < 1 || target >= order.length) return order;
  const result = [...order];
  [result[index], result[target]] = [result[target], result[index]];
  return result;
}

export function calibrationPlayers(template: CardTemplate, catalog: TemplateCatalog, pair: boolean): PlayerImage[] {
  const series = catalog.series.find(({ id }) => id === template.seriesId);
  const limits = series && getEffectiveImageLimits(series.cardType, template.imageConstraints);
  const first = createDefaultImageTransform(template.dimensions, template.layout.imageAnchor);
  const second = {
    ...first, x: first.x + 62, y: first.y + 12, scale: 0.78, rotation: 12, flipped: true,
    crop: { x: 0.06, y: 0.04, width: 0.88, height: 0.9 },
  };
  const transforms = pair && limits?.max !== 1 ? [second, first] : [first];
  return transforms.map((transform, index) => ({ id: `lab-player-${index}`, assetId: `lab-player-${index}`, transform }));
}
