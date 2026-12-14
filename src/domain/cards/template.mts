import { z } from "zod";
import { cardDimensionsSchema, cardTypeSchema, idSchema } from "./card-rules.mts";

const assetKindSchema = z.enum([
  "background", "frame", "template-thumbnail", "frame-thumbnail", "font", "club-logo",
  "national-flag", "decoration",
]);
const publicAssetPath = /^\/assets\/(?:[a-zA-Z0-9][a-zA-Z0-9._-]*\/)*[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
export const assetReferenceSchema = z.strictObject({
  kind: assetKindSchema,
  path: z.string().regex(publicAssetPath, "Use a local public path under /assets/."),
});
export type AssetReference = z.infer<typeof assetReferenceSchema>;

function assetOf<Kind extends AssetReference["kind"]>(kind: Kind) {
  return assetReferenceSchema.extend({ kind: z.literal(kind) });
}

const suppliedArtworkPath = /^\/(?:backgrounds|frames)\/[a-zA-Z0-9][a-zA-Z0-9_-]*(?: \([0-9]+\))?\.(?:webp|png|jpe?g)$/;
const suppliedFontPath = /^\/(?:fonts\/)?eFootball(?:Sans|Stencil)-[a-zA-Z]+\.(?:woff2?|ttf)$/;
const localFontPath = z.string().regex(new RegExp(`${publicAssetPath.source}|${suppliedFontPath.source}`));

function cardArtwork<Kind extends "background" | "frame">(kind: Kind) {
  return assetOf(kind).extend({
    id: idSchema.optional(),
    path: z.string().regex(new RegExp(`${publicAssetPath.source}|${suppliedArtworkPath.source}`)),
  });
}

const fontAssetSchema = assetOf("font").extend({
  path: localFontPath,
  fallbackPaths: z.array(localFontPath).readonly().optional(),
  unicodeRange: z.string().regex(/^U\+[0-9A-F]{1,6}(?:-[0-9A-F]{1,6})?(?:, U\+[0-9A-F]{1,6}(?:-[0-9A-F]{1,6})?)*$/).optional(),
});

export const cardSeriesSchema = z.strictObject({
  id: idSchema,
  name: z.string().trim().min(1),
  cardType: cardTypeSchema,
});
export type CardSeries = z.infer<typeof cardSeriesSchema>;

export const cardFrameSchema = z.strictObject({
  id: idSchema,
  name: z.string().trim().min(1),
  asset: cardArtwork("frame"),
  thumbnail: assetOf("frame-thumbnail").optional(),
  embeddedStars: z.literal([0, 5]),
  boosterLabel: z.string().trim().min(1).optional(),
  playerOrder: z.enum(["above", "below"]).optional(),
});
export type CardFrame = z.infer<typeof cardFrameSchema>;

const pointSchema = z.strictObject({ x: z.number(), y: z.number() });
const rectangleSchema = pointSchema.extend(cardDimensionsSchema.shape);
const textBounds = pointSchema.extend({
  align: z.enum(["left", "center", "right"]),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
});

export const textLayoutSchema = z.discriminatedUnion("orientation", [
  textBounds.extend({ orientation: z.literal("horizontal"), rotation: z.literal(0) }),
  textBounds.extend({
    orientation: z.literal("rotated"),
    rotation: z.number().refine((rotation) => rotation % 360 !== 0, "Use a nonzero angle for rotated text."),
  }),
]);
export type TextLayout = z.infer<typeof textLayoutSchema>;

const fontSizeRangeSchema = z.strictObject({
  min: z.number().positive(),
  max: z.number().positive(),
}).refine(({ min, max }) => max >= min, {
  path: ["max"], message: "The maximum font size must be at least the minimum.",
});

const fontSizesSchema = fontSizeRangeSchema.safeExtend({
  default: z.number().positive(),
  step: z.literal(1).optional(),
  legacyRange: fontSizeRangeSchema.optional(),
  legacyWholePixelRange: fontSizeRangeSchema.optional(),
})
  .refine(({ min, max, default: size }) => size >= min && size <= max, {
    path: ["default"], message: "The default font size must be within the allowed range.",
  })
  .refine(({ min, max, default: size, step }) => !step || [min, max, size].every(Number.isInteger), {
    message: "Use whole-pixel limits and default with a one-pixel step.",
  });

type FontSizes = z.infer<typeof fontSizesSchema>;

export function isEditableFontSize(limits: FontSizes, size: number) {
  return size >= limits.min && size <= limits.max && (!limits.step || Number.isInteger(size));
}

export function isRestorableFontSize(limits: FontSizes, size: number) {
  const { legacyRange, legacyWholePixelRange } = limits;
  return isEditableFontSize(limits, size)
    || (legacyRange !== undefined && size >= legacyRange.min && size <= legacyRange.max)
    || (legacyWholePixelRange !== undefined && Number.isInteger(size)
      && size >= legacyWholePixelRange.min && size <= legacyWholePixelRange.max);
}

const hexColor = z.string().regex(/^#(?:[a-fA-F0-9]{6}|[a-fA-F0-9]{8})$/, "Use a 6- or 8-digit hex color.");
const outlineSchema = z.strictObject({ color: hexColor, width: z.number().nonnegative() });
const shadowSchema = z.strictObject({
  color: hexColor, opacity: z.number().min(0).max(1), blur: z.number().nonnegative(),
  offsetX: z.number(), offsetY: z.number(),
});

const textStyleSchema = z.strictObject({
  fontFamily: z.string().trim().min(1),
  fontAsset: fontAssetSchema.optional(),
  fontWeight: z.number().int().min(1).max(1000),
  color: hexColor,
  stroke: outlineSchema.optional(),
  shadow: shadowSchema.optional(),
  fontSize: fontSizesSchema,
  layout: textLayoutSchema,
});

export const templateTypographySchema = z.strictObject({
  name: textStyleSchema,
  rating: textStyleSchema,
  position: textStyleSchema,
  date: textStyleSchema.optional(),
});
export type TemplateTypography = z.infer<typeof templateTypographySchema>;
export const TEXT_FIELDS = Object.keys(templateTypographySchema.shape) as (keyof TemplateTypography)[];

export const typographySettingsSchema = z.strictObject({
  name: z.number().positive().optional(),
  rating: z.number().positive().optional(),
  position: z.number().positive().optional(),
  date: z.number().positive().optional(),
});
export type TypographySettings = z.infer<typeof typographySettingsSchema>;

const artworkAlignmentSchema = z.strictObject({
  align: z.enum(["left", "center", "right"]).optional(),
  verticalAlign: z.enum(["top", "center", "bottom"]).optional(),
});
const containedArtworkSchema = rectangleSchema.extend(artworkAlignmentSchema.shape);
export type ContainedArtwork = z.infer<typeof containedArtworkSchema>;

const teamMarkLayoutSchema = containedArtworkSchema.extend({
  rotation: z.number().optional(),
  flagBorder: outlineSchema.optional(),
  crestBorder: outlineSchema.optional(),
  flagAlignment: artworkAlignmentSchema.optional(),
  crestAlignment: artworkAlignmentSchema.optional(),
  crestSlot: rectangleSchema.optional(),
});
export type TeamMarkLayout = z.infer<typeof teamMarkLayoutSchema>;

export function getTeamMarkSlot(layout: TeamMarkLayout, kind?: "nation" | "club"): TeamMarkLayout {
  return kind === "club" && layout.crestSlot ? { ...layout, ...layout.crestSlot } : layout;
}

const contentClipSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("frame") }),
  pointSchema.extend({
    mode: z.literal("bounds"),
    width: z.number().positive(),
    height: z.number().positive(),
    radius: z.number().nonnegative().optional(),
  }),
]).refine((clip) => clip.mode !== "bounds" || (clip.radius ?? 0) <= Math.min(clip.width, clip.height) / 2, {
  path: ["radius"], message: "The mask radius cannot exceed half the shorter bound.",
});

export const templateLayoutSchema = z.strictObject({
  teamMark: teamMarkLayoutSchema,
  imageFit: cardDimensionsSchema,
  imageAnchor: pointSchema.optional(),
  backgroundFit: containedArtworkSchema.optional(),
  frameFit: containedArtworkSchema.optional(),
  contentClip: contentClipSchema.optional(),
});
export type TemplateLayout = z.infer<typeof templateLayoutSchema>;

export const BASE_RENDERING_LAYERS = ["background", "player-images", "frame", "team", "rating", "position", "name"] as const;
export const renderingLayerSchema = z.enum([...BASE_RENDERING_LAYERS, "stars", "date"]);
export type RenderingLayer = z.infer<typeof renderingLayerSchema>;

const starsSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("embedded") }),
  z.strictObject({
    mode: z.enum(["fixed", "frame-fallback"]),
    count: z.literal(5),
    asset: assetOf("decoration"),
    layout: rectangleSchema,
  }),
]);

const imageConstraintsSchema = z.strictObject({
  min: z.number().int().positive().optional(),
  max: z.number().int().positive().optional(),
}).refine(({ min, max }) => min === undefined || max === undefined || max >= min, {
  path: ["max"], message: "The image maximum must be at least the minimum.",
});

export const cardTemplateSchema = z.strictObject({
  id: idSchema,
  name: z.string().trim().min(1),
  seriesId: idSchema,
  dimensions: cardDimensionsSchema,
  cornerRadius: z.number().nonnegative().optional(),
  background: cardArtwork("background"),
  provisional: z.literal(true).optional(),
  archived: z.literal(true).optional(),
  frameIds: z.array(idSchema).min(1).readonly(),
  savedFrameIds: z.array(idSchema).readonly().optional(),
  defaultFrameId: idSchema,
  imageConstraints: imageConstraintsSchema,
  typography: templateTypographySchema,
  layout: templateLayoutSchema,
  renderOrder: z.array(renderingLayerSchema).min(1).readonly(),
  stars: starsSchema,
  thumbnail: assetOf("template-thumbnail").optional(),
}).refine(({ dimensions, cornerRadius }) => cornerRadius === undefined
  || cornerRadius <= Math.min(dimensions.width, dimensions.height) / 2, {
  path: ["cornerRadius"], message: "The corner radius cannot exceed half the shorter card side.",
});
export type CardTemplate = z.infer<typeof cardTemplateSchema>;
