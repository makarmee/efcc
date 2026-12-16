import type { CardDimensions } from "../cards/card-rules.mts";
import { combineErasure, readAlphaMask, splitImageMask } from "./alpha-mask.mts";
import { inspectPlayerImage, type PlayerImageMimeType } from "./player-image-file.mts";

export type ImageHitMask = { width: number; height: number; runs: readonly (readonly [number, number, number])[] };
type DecodedImage = {
  image: ImageBitmap | HTMLImageElement | HTMLCanvasElement;
  release(): void;
};
export type ImageResource = DecodedImage & {
  thumbnailUrl: string;
  mask: ImageHitMask;
};

async function decodeElement(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return image;
  } catch {
    image.removeAttribute("src");
    throw new Error("The browser could not decode this image. The file may be corrupted or use an unsupported encoding.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function dimensionsMatch(actual: CardDimensions, expected: CardDimensions, allowExifRotation = false) {
  return (actual.width === expected.width && actual.height === expected.height)
    || (allowExifRotation && actual.width === expected.height && actual.height === expected.width);
}

async function smallPreview(image: CanvasImageSource, dimensions: CardDimensions) {
  const scale = Math.min(1, 128 / Math.max(dimensions.width, dimensions.height));
  const width = Math.max(1, Math.round(dimensions.width * scale));
  const height = Math.max(1, Math.round(dimensions.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not prepare the image preview.");
  try {
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    const runs: [number, number, number][] = [];
    for (let y = 0; y < height; y++) {
      let start = -1;
      for (let x = 0; x <= width; x++) {
        const opaque = x < width && data[(y * width + x) * 4 + 3] > 0;
        if (opaque && start < 0) start = x;
        else if (!opaque && start >= 0) {
          runs.push([start, x, y]);
          start = -1;
        }
      }
    }
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not create an image thumbnail.")), "image/png");
    });
    return { thumbnailUrl: URL.createObjectURL(blob), mask: { width, height, runs } };
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export async function createMaskedImageResource(source: ImageResource["image"], blob: Blob,
  { width, height }: CardDimensions): Promise<ImageResource> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const release = () => { canvas.width = canvas.height = 0; };
  try {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not create the masked image.");
    const rows = Math.min(height, 32);
    const strip = context.createImageData(width, rows);
    let count = 0;
    let top = 0;
    const planes = await splitImageMask(blob);
    const ai = planes.ai && new Uint8Array(width * height);
    if (planes.ai && ai) await readAlphaMask(planes.ai, { width, height }, (bytes, offset) => ai.set(bytes, offset));
    await readAlphaMask(planes.manual, { width, height }, (bytes, offset) => {
      for (let index = 0; index < bytes.length; index++) {
        strip.data[count * 4 + 3] = ai ? combineErasure(bytes[index], ai[offset + index]) : bytes[index];
        if (++count === width * rows) {
          context.putImageData(strip, 0, top);
          top += rows;
          count = 0;
        }
      }
    });
    if (count) context.putImageData(strip, 0, top, 0, 0, width, count / width);

    // Source-out multiplies the original alpha by one minus the erasure coverage.
    context.globalCompositeOperation = "source-out";
    context.drawImage(source, 0, 0, width, height);
    context.globalCompositeOperation = "source-over";
    const { thumbnailUrl, mask } = await smallPreview(canvas, { width, height });
    return {
      image: canvas, thumbnailUrl, mask,
      release() {
        URL.revokeObjectURL(thumbnailUrl);
        release();
      },
    };
  } catch (error) {
    release();
    throw error;
  }
}

async function decodeResource(blob: Blob, expected: CardDimensions, mimeType: PlayerImageMimeType, allowExifRotation = false) {
  // The detected type is only used for decoding. The registry keeps the original blob unchanged.
  const source = blob.type === mimeType ? blob : blob.slice(0, blob.size, mimeType);
  const image = typeof createImageBitmap === "function"
    ? await createImageBitmap(source).catch(() => {
      throw new Error("The browser could not decode this image. The file may be corrupted or use an unsupported encoding.");
    })
    : await decodeElement(source);
  const release = () => {
    if (image instanceof HTMLImageElement) image.removeAttribute("src");
    else image.close();
  };
  try {
    const dimensions = image instanceof HTMLImageElement
      ? { width: image.naturalWidth, height: image.naturalHeight }
      : { width: image.width, height: image.height };
    if (!dimensionsMatch(dimensions, expected, allowExifRotation)) {
      throw new Error("The decoded image dimensions do not match the expected size.");
    }
    const { thumbnailUrl, mask } = await smallPreview(image, dimensions);
    const resource: ImageResource = {
      image, thumbnailUrl, mask,
      release() {
        URL.revokeObjectURL(thumbnailUrl);
        release();
      },
    };
    return { dimensions, resource };
  } catch (error) {
    release();
    throw error;
  }
}

export async function decodeImageResource(blob: Blob, dimensions: CardDimensions, mimeType: PlayerImageMimeType) {
  return (await decodeResource(blob, dimensions, mimeType)).resource;
}

export async function preparePlayerImage(file: File, beforeDecode: (dimensions: CardDimensions) => void) {
  const { dimensions, mimeType } = await inspectPlayerImage(file);
  beforeDecode(dimensions);
  return { mimeType, ...await decodeResource(file, dimensions, mimeType, mimeType !== "image/png") };
}
