import type { CardDimensions } from "../cards/card-rules.mts";
import { imageCropSchema, type ImageCrop, type ImageTransform } from "../cards/player-image.mts";
import type { ImageHitMask } from "./browser-image.mts";

export type ImageBounds = { x: number; y: number; width: number; height: number };
type ImagePoint = Pick<ImageBounds, "x" | "y">;
type ImagePose = Pick<ImageTransform, "x" | "y" | "scale" | "rotation">;

export function getImageBoundsOffset(bounds: ImageBounds, base: CardDimensions, flipped: boolean): ImagePoint {
  return {
    x: (bounds.x + bounds.width / 2 - 0.5) * base.width * (flipped ? -1 : 1),
    y: (bounds.y + bounds.height / 2 - 0.5) * base.height,
  };
}

function moveByImageOffset(pose: ImagePose, offset: ImagePoint, direction: 1 | -1) {
  const radians = pose.rotation / 180 * Math.PI;
  const cos = Math.cos(radians), sin = Math.sin(radians);
  return {
    x: pose.x + direction * pose.scale * (offset.x * cos - offset.y * sin),
    y: pose.y + direction * pose.scale * (offset.x * sin + offset.y * cos),
  };
}

export function getVisibleImagePosition(pose: ImagePose, offset: ImagePoint) {
  return moveByImageOffset(pose, offset, 1);
}

export function getOriginalImagePosition(pose: ImagePose, offset: ImagePoint) {
  return moveByImageOffset(pose, offset, -1);
}

export function fitPlayerImage(image: CardDimensions, fit: CardDimensions): CardDimensions {
  const scale = Math.min(fit.width / image.width, fit.height / image.height);
  return { width: image.width * scale, height: image.height * scale };
}

export function getPlayerImageGeometry(source: CardDimensions, base: CardDimensions, transform: ImageTransform) {
  const { crop, flipped } = transform;
  const direction = flipped ? -1 : 1;
  return {
    x: direction * (crop.x - 0.5) * base.width,
    y: (crop.y - 0.5) * base.height,
    width: base.width * crop.width,
    height: base.height * crop.height,
    scaleX: direction,
    crop: { x: crop.x * source.width, y: crop.y * source.height, width: crop.width * source.width, height: crop.height * source.height },
  };
}

export function getVisibleHitRects(mask: ImageHitMask, crop: ImageCrop, base: CardDimensions) {
  const rects: { x: number; y: number; width: number; height: number }[] = [];
  for (const [start, end, row] of mask.runs) {
    const left = Math.max(crop.x, start / mask.width);
    const right = Math.min(crop.x + crop.width, end / mask.width);
    const top = Math.max(crop.y, row / mask.height);
    const bottom = Math.min(crop.y + crop.height, (row + 1) / mask.height);
    if (right > left && bottom > top) {
      rects.push({
        x: (left - crop.x) * base.width, y: (top - crop.y) * base.height,
        width: (right - left) * base.width, height: (bottom - top) * base.height,
      });
    }
  }
  return rects;
}

export function parseTransformNumber(input: string): number | undefined {
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(input.trim())) return undefined;
  const value = Number(input);
  return Number.isFinite(value) ? value : undefined;
}

export function parseTransformInteger(input: string) {
  if (!/^[+-]?\d+$/.test(input.trim())) return;
  const value = Number(input);
  return Number.isSafeInteger(value) ? value : undefined;
}

export function displayTransformInteger(field: "x" | "y" | "rotation" | "scale", value: number) {
  return field === "scale" ? Math.max(1, Math.round(value * 100)) : Math.round(value);
}

export const CROP_EDGES = ["left", "top", "right", "bottom"] as const;
export type CropEdges = Record<(typeof CROP_EDGES)[number], string>;

export function getCropEdges(crop: ImageCrop): CropEdges {
  const percent = (fraction: number) => String(Number((Math.max(0, fraction) * 100).toPrecision(14)));
  return {
    left: percent(crop.x), top: percent(crop.y),
    right: percent(1 - (crop.x + crop.width)), bottom: percent(1 - (crop.y + crop.height)),
  };
}

export function cropFromEdges(edges: CropEdges): ImageCrop | undefined {
  const [left, top, right, bottom] = CROP_EDGES.map((edge) => parseTransformNumber(edges[edge]));
  if (left === undefined || top === undefined || right === undefined || bottom === undefined) return undefined;
  if (left < 0 || top < 0 || right < 0 || bottom < 0 || left + right >= 100 || top + bottom >= 100) return undefined;
  const x = left / 100;
  const y = top / 100;
  const crop = { x, y, width: Math.min(1 - x, (100 - left - right) / 100), height: Math.min(1 - y, (100 - top - bottom) / 100) };
  const parsed = imageCropSchema.safeParse(crop);
  return parsed.success ? parsed.data : undefined;
}
