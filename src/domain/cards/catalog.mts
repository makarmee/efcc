import { z } from "zod";
import { CARD_TYPE_RULES, getEffectiveImageLimits } from "./card-rules.mts";
import { BASE_RENDERING_LAYERS, cardFrameSchema, cardSeriesSchema, cardTemplateSchema } from "./template.mts";

export const catalogStructureSchema = z.strictObject({
  series: z.array(cardSeriesSchema).readonly(),
  templates: z.array(cardTemplateSchema).readonly(),
  frames: z.array(cardFrameSchema).readonly(),
});
export type TemplateCatalog = z.infer<typeof catalogStructureSchema>;

function validateUniqueIds(items: readonly { id: string }[], collection: string, ctx: z.RefinementCtx) {
  const seen = new Set<string>();
  items.forEach(({ id }, index) => {
    if (seen.has(id)) {
      ctx.addIssue({ code: "custom", path: [collection, index, "id"], message: `Duplicate ID "${id}".` });
    }
    seen.add(id);
  });
}

export const templateCatalogSchema = catalogStructureSchema.superRefine((catalog, ctx) => {
  validateUniqueIds(catalog.series, "series", ctx);
  validateUniqueIds(catalog.templates, "templates", ctx);
  validateUniqueIds(catalog.frames, "frames", ctx);
  const seriesById = new Map(catalog.series.map((series) => [series.id, series]));
  const framesById = new Map(catalog.frames.map((frame) => [frame.id, frame]));

  catalog.templates.forEach((template, index) => {
    const issue = (path: (string | number)[], message: string) => {
      ctx.addIssue({ code: "custom", path: ["templates", index, ...path], message });
    };

    const series = seriesById.get(template.seriesId);
    if (!series) issue(["seriesId"], `Unknown series "${template.seriesId}".`);

    if (!template.frameIds.includes(template.defaultFrameId)) {
      issue(["defaultFrameId"], "Choose the default frame from this template's compatible frames.");
    }

    const starMode = template.stars.mode;
    const expectedEmbeddedStars = starMode === "embedded" ? 5 : 0;
    const seenFrames = new Set<string>();
    function checkFrame(id: string, frameIndex: number, frameList: "frameIds" | "savedFrameIds") {
      const path = [frameList, frameIndex];
      const frame = framesById.get(id);
      if (seenFrames.has(id)) issue(path, `Duplicate frame reference "${id}".`);
      if (!frame) {
        issue(path, `Unknown frame "${id}".`);
      } else if (starMode !== "frame-fallback" && frame.embeddedStars !== expectedEmbeddedStars) {
        issue(path, expectedEmbeddedStars === 5
          ? "This template needs a frame with five embedded stars."
          : "Choose a frame without embedded stars for a template with a fixed star element.");
      }
      seenFrames.add(id);
    }
    template.frameIds.forEach((id, index) => checkFrame(id, index, "frameIds"));
    template.savedFrameIds?.forEach((id, index) => checkFrame(id, index, "savedFrameIds"));

    const order = new Set(template.renderOrder);
    if (order.size !== template.renderOrder.length) {
      issue(["renderOrder"], "List each rendering layer only once.");
    }
    if (template.renderOrder[0] !== "background") {
      issue(["renderOrder", 0], "Place the background first.");
    }
    for (const layer of BASE_RENDERING_LAYERS) {
      if (!order.has(layer)) issue(["renderOrder"], `Add the required "${layer}" layer.`);
    }
    if (order.has("stars") !== (starMode !== "embedded")) {
      issue(["renderOrder"], "Include the stars layer when the template defines separate star artwork.");
    }
    if (!series) return;

    const rule = CARD_TYPE_RULES[series.cardType];
    const hasDate = rule.date === "required";
    if (Boolean(template.typography.date) !== hasDate) {
      issue(["typography", "date"], hasDate
        ? `Add date typography for ${rule.name}.`
        : `${rule.name} does not use date typography.`);
    }
    if (order.has("date") !== hasDate) {
      issue(["renderOrder"], hasDate ? `Add the date layer for ${rule.name}.` : `${rule.name} does not use a date layer.`);
    }

    const { max } = template.imageConstraints;
    if (rule.maxImages !== null && max !== undefined && max > rule.maxImages) {
      issue(["imageConstraints", "max"], `Use at most ${rule.maxImages} image for ${rule.name}.`);
    }
    const limits = getEffectiveImageLimits(series.cardType, template.imageConstraints);
    if (limits.max !== null && limits.min > limits.max) {
      issue(["imageConstraints", "min"], "Use a minimum within the effective image limit.");
    }
  });
});
