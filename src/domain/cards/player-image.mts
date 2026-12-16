import { z } from "zod";
import { idSchema, type CardDimensions } from "./card-rules.mts";

export const cropShapes = ["rectangle", "circle", "ellipse"] as const;
export type CropShape = (typeof cropShapes)[number];

export const imageCropSchema = z.strictObject({
  x: z.number().min(0).lt(1),
  y: z.number().min(0).lt(1),
  width: z.number().positive().max(1),
  height: z.number().positive().max(1),
  shape: z.enum(cropShapes).optional(),
})
  .refine(({ x, width }) => x + width <= 1, {
    path: ["width"], message: "Keep the right crop edge inside the source image.",
  })
  .refine(({ y, height }) => y + height <= 1, {
    path: ["height"], message: "Keep the bottom crop edge inside the source image.",
  });
export type ImageCrop = z.infer<typeof imageCropSchema>;
export const fullImageCrop: Readonly<ImageCrop> = Object.freeze({ x: 0, y: 0, width: 1, height: 1 });

export const imageTransformSchema = z.strictObject({
  x: z.number(),
  y: z.number(),
  scale: z.number().positive("Use a scale greater than zero."),
  rotation: z.number(),
  flipped: z.boolean(),
  crop: imageCropSchema,
});
export type ImageTransform = z.infer<typeof imageTransformSchema>;

const imageHeightFraction = z.number().min(0).max(1);
export const bottomCutShapes = ["straight", "circle", "ellipse"] as const;
export type BottomCutShape = (typeof bottomCutShapes)[number];
export const defaultCutCurvature = 0.5;
const cutCenter = { x: z.number(), y: z.number() };
const cutGeometrySchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("circle"), ...cutCenter, radius: z.number().positive() }),
  z.strictObject({ kind: z.literal("ellipse"), ...cutCenter, width: z.number().positive(), height: z.number().positive() }),
]);
export type BottomCutGeometry = z.infer<typeof cutGeometrySchema>;
export const bottomEffectsSchema = z.strictObject({
  cut: z.strictObject({
    enabled: z.boolean(), position: imageHeightFraction,
    shape: z.enum(bottomCutShapes).optional(), curvature: imageHeightFraction.optional(), geometry: cutGeometrySchema.optional(),
  }).refine(({ shape, geometry }) => !geometry || geometry.kind === shape, { path: ["geometry"], message: "Cut geometry must match the selected shape." }),
  fade: z.strictObject({ enabled: z.boolean(), start: imageHeightFraction, end: imageHeightFraction })
    .refine(({ start, end }) => start < end, { path: ["end"], message: "Keep the fade end below the fade start." }),
});
export type BottomEffects = z.infer<typeof bottomEffectsSchema>;
export const defaultBottomEffects: Readonly<BottomEffects> = Object.freeze({
  cut: Object.freeze({ enabled: false, position: 0.75 }),
  fade: Object.freeze({ enabled: false, start: 0.65, end: 1 }),
});

export function sameBottomEffects(first = defaultBottomEffects, second = defaultBottomEffects) {
  const a = first.cut.geometry, b = second.cut.geometry;
  const sameGeometry = a === b || Boolean(a && b && a.x === b.x && a.y === b.y
    && (a.kind === "circle" && b.kind === "circle" ? a.radius === b.radius
      : a.kind === "ellipse" && b.kind === "ellipse" && a.width === b.width && a.height === b.height));
  return first.cut.enabled === second.cut.enabled && first.cut.position === second.cut.position
    && (first.cut.shape ?? "straight") === (second.cut.shape ?? "straight")
    && (first.cut.curvature ?? defaultCutCurvature) === (second.cut.curvature ?? defaultCutCurvature)
    && sameGeometry
    && first.fade.enabled === second.fade.enabled && first.fade.start === second.fade.start && first.fade.end === second.fade.end;
}

export const playerImageSchema = z.strictObject({
  id: idSchema,
  assetId: idSchema,
  maskId: idSchema.optional(),
  bottomEffects: bottomEffectsSchema.optional(),
  transform: imageTransformSchema,
});
export type PlayerImage = z.infer<typeof playerImageSchema>;

export function imageAssetIds(images: readonly PlayerImage[]) {
  return new Set(images.flatMap(({ assetId, maskId }) => maskId ? [assetId, maskId] : [assetId]));
}

export function createDefaultImageTransform({ width, height }: CardDimensions, anchor?: { x: number; y: number }): ImageTransform {
  return {
    x: anchor?.x ?? width / 2,
    y: anchor?.y ?? height / 2,
    scale: 1,
    rotation: 0,
    flipped: false,
    crop: { ...fullImageCrop },
  };
}
