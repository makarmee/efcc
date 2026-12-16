import type { CardDimensions } from "../cards/card-rules.mts";
import type { PlayerImage } from "../cards/player-image.mts";
import { getBottomCutArc, getBottomLimit, traceBottomCut } from "./bottom-effects.mts";
import type { ImageResource } from "./browser-image.mts";
import type { ImageBounds } from "./image-geometry.mts";

const cache = new WeakMap<ImageResource["image"], Map<string, ImageBounds | undefined>>();

export function getImageVisibleBounds(image: ImageResource["image"], dimensions: CardDimensions, layer: PlayerImage) {
  const { crop } = layer.transform;
  const arc = getBottomCutArc(layer.bottomEffects?.cut, dimensions);
  const limit = getBottomLimit(layer.bottomEffects, arc);
  const key = JSON.stringify([crop.x, crop.y, crop.width, crop.height, crop.shape, limit, arc]);
  let entries = cache.get(image);
  if (!entries) {
    entries = new Map();
    cache.set(image, entries);
  }
  if (entries.has(key)) return entries.get(key);

  const { width, height } = dimensions;
  const left = crop.x * width;
  const top = crop.y * height;
  const right = (crop.x + crop.width) * width;
  const bottom = Math.min(crop.y + crop.height, limit) * height;
  const rounded = crop.shape === "circle" || crop.shape === "ellipse";
  let bounds: ImageBounds | undefined;
  if (bottom > top && right > left) {
    const x = Math.floor(left);
    const scanWidth = Math.ceil(right) - x;
    const firstRow = Math.floor(top);
    const lastRow = Math.ceil(bottom);
    const canvas = document.createElement("canvas");
    canvas.width = scanWidth;
    canvas.height = Math.min(32, lastRow - firstRow);
    try {
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Could not measure the visible image bounds.");
      let minX = width, minY = height, maxX = 0, maxY = 0;
      // Read composited source alpha in small strips. The sampled hit mask cannot locate thin or faint edges precisely.
      for (let y = firstRow; y < lastRow; y += canvas.height) {
        const rows = Math.min(canvas.height, lastRow - y);
        context.clearRect(0, 0, scanWidth, rows);
        context.save();
        context.translate(-x, -y);
        if (rounded) {
          context.beginPath();
          context.ellipse((crop.x + crop.width / 2) * width, (crop.y + crop.height / 2) * height,
            crop.width * width / 2, crop.height * height / 2, 0, 0, Math.PI * 2);
          context.clip();
        }
        if (arc) {
          context.beginPath();
          traceBottomCut(context, arc, 0, 0, dimensions);
          context.clip();
        }
        context.drawImage(image, x, y, scanWidth, rows, x, y, scanWidth, rows);
        context.restore();
        const { data } = context.getImageData(0, 0, scanWidth, rows);
        for (let row = 0; row < rows; row++) {
          const start = row * scanWidth * 4 + 3;
          let first = 0, last = scanWidth - 1;
          while (first < scanWidth && data[start + first * 4] === 0) first++;
          if (first === scanWidth) continue;
          while (last > first && data[start + last * 4] === 0) last--;
          minX = Math.min(minX, x + first);
          maxX = Math.max(maxX, x + last + 1);
          minY = Math.min(minY, y + row);
          maxY = y + row + 1;
        }
      }
      if (maxX > minX && maxY > minY) {
        const visibleLeft = Math.max(left, minX);
        const visibleTop = Math.max(top, minY);
        bounds = {
          x: visibleLeft / width,
          y: visibleTop / height,
          width: (Math.min(right, maxX) - visibleLeft) / width,
          height: (Math.min(bottom, maxY) - visibleTop) / height,
        };
      }
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
  if (entries.size >= 8) entries.delete(entries.keys().next().value!);
  entries.set(key, bounds);
  return bounds;
}
