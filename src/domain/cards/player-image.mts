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

export const playerImageSchema = z.strictObject({
  id: idSchema,
  assetId: idSchema,
  maskId: idSchema.optional(),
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
