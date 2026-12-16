import type { CardDimensions } from "../cards/card-rules.mts";
import type { CropShape, ImageCrop } from "../cards/player-image.mts";

export const getCropShape = (crop: ImageCrop): CropShape => crop.shape ?? "rectangle";
export const sameCrop = (a: ImageCrop, b: ImageCrop) => getCropShape(a) === getCropShape(b)
  && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

type Point = { x: number; y: number };
export type CropHandle = { x: -1 | 1; y: -1 | 1 };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function adjustCrop(crop: ImageCrop, source: CardDimensions, delta: Point, handle?: CropHandle): ImageCrop {
  if (!delta.x && !delta.y) return crop;
  if (!handle) {
    const x = clamp(crop.x + delta.x, 0, 1 - crop.width);
    const y = clamp(crop.y + delta.y, 0, 1 - crop.height);
    return x === crop.x && y === crop.y ? crop : { x, y, width: crop.width, height: crop.height };
  }

  const anchorX = handle.x > 0 ? crop.x : crop.x + crop.width;
  const anchorY = handle.y > 0 ? crop.y : crop.y + crop.height;
  const maxWidth = handle.x > 0 ? 1 - anchorX : anchorX;
  const maxHeight = handle.y > 0 ? 1 - anchorY : anchorY;
  const dx = delta.x * handle.x;
  const dy = delta.y * handle.y;
  const width = clamp(crop.width + dx, Math.min(crop.width, 1 / source.width), maxWidth);
  const height = clamp(crop.height + dy, Math.min(crop.height, 1 / source.height), maxHeight);
  if (width === crop.width && height === crop.height) return crop;
  return {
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
