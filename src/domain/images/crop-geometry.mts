import type { CardDimensions } from "../cards/card-rules.mts";
import type { CropShape, ImageCrop } from "../cards/player-image.mts";

export const getCropShape = (crop: ImageCrop): CropShape => crop.shape ?? "rectangle";
export const sameCrop = (a: ImageCrop, b: ImageCrop) => getCropShape(a) === getCropShape(b)
  && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

type Point = { x: number; y: number };
export type CropHandle = { x: -1 | 1; y: -1 | 1 };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function setCropShape(crop: ImageCrop, shape: CropShape, source: CardDimensions): ImageCrop {
  if (getCropShape(crop) === shape) return crop;
  if (shape === "rectangle") return { x: crop.x, y: crop.y, width: crop.width, height: crop.height };
  if (shape !== "circle") return { ...crop, shape };
  const side = Math.min(crop.width * source.width, crop.height * source.height);
  const width = side / source.width;
  const height = side / source.height;
  return { shape, x: crop.x + (crop.width - width) / 2, y: crop.y + (crop.height - height) / 2, width, height };
}

export function adjustCrop(crop: ImageCrop, source: CardDimensions, delta: Point, handle?: CropHandle): ImageCrop {
  if (!delta.x && !delta.y) return crop;
  if (!handle) return {
    ...crop,
    x: clamp(crop.x + delta.x, 0, 1 - crop.width),
    y: clamp(crop.y + delta.y, 0, 1 - crop.height),
  };

  const anchorX = handle.x > 0 ? crop.x : crop.x + crop.width;
  const anchorY = handle.y > 0 ? crop.y : crop.y + crop.height;
  const maxWidth = handle.x > 0 ? 1 - anchorX : anchorX;
  const maxHeight = handle.y > 0 ? 1 - anchorY : anchorY;
  const dx = delta.x * handle.x;
  const dy = delta.y * handle.y;
  let width, height;
  if (getCropShape(crop) === "circle") {
    const previous = crop.width * source.width;
    const side = clamp(previous + (dx * source.width + dy * source.height) / 2,
      Math.min(1, previous), Math.min(maxWidth * source.width, maxHeight * source.height));
    width = Math.min(maxWidth, side / source.width);
    height = Math.min(maxHeight, side / source.height);
  } else {
    width = clamp(crop.width + dx, Math.min(crop.width, 1 / source.width), maxWidth);
    height = clamp(crop.height + dy, Math.min(crop.height, 1 / source.height), maxHeight);
  }
  return {
    ...crop,
    x: handle.x > 0 ? anchorX : anchorX - width,
    y: handle.y > 0 ? anchorY : anchorY - height,
    width, height,
  };
}

export function cropClipPath(crop: ImageCrop) {
  const { x, y, width, height } = crop;
  const percent = (value: number) => `${value * 100}%`;
  return getCropShape(crop) === "rectangle"
    ? `inset(${percent(y)} ${percent(1 - x - width)} ${percent(1 - y - height)} ${percent(x)})`
    : `ellipse(${percent(width / 2)} ${percent(height / 2)} at ${percent(x + width / 2)} ${percent(y + height / 2)})`;
}
