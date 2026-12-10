import type { CardDimensions } from "../cards/card-rules.mts";
import { hasTransparentPixel, PLAYER_PNG_LIMITS, readPngDimensions, validatePngChunks, validatePngSize, type PngLimits } from "./png.mts";

export type ImageHitMask = { width: number; height: number; runs: readonly (readonly [number, number, number])[] };
type DecodedPng = {
  image: ImageBitmap | HTMLImageElement;
  release(): void;
};
export type ImageResource = DecodedPng & {
  thumbnailUrl: string;
  mask: ImageHitMask;
};

async function inspectPng(file: Blob, limits?: PngLimits) {
  validatePngSize(file.size);
  const dimensions = readPngDimensions(await file.slice(0, 33).arrayBuffer(), limits);
  validatePngChunks(await file.arrayBuffer(), limits !== undefined);
  return dimensions;
}

async function decodeElement(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return image;
  } catch {
    image.removeAttribute("src");
    throw new Error("The browser could not decode this PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function checkDecodedSize(actual: CardDimensions, expected: CardDimensions) {
  if (actual.width !== expected.width || actual.height !== expected.height) {
    throw new Error("The decoded PNG dimensions do not match its header.");
  }
}

function checkTransparency(image: CanvasImageSource, { width, height }: CardDimensions) {
  const tileSize = 512;
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(tileSize, width);
  canvas.height = Math.min(tileSize, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not check PNG transparency.");

  try {
    for (let y = 0; y < height; y += tileSize) {
      for (let x = 0; x < width; x += tileSize) {
        const tileWidth = Math.min(tileSize, width - x);
        const tileHeight = Math.min(tileSize, height - y);
        context.clearRect(0, 0, tileWidth, tileHeight);
        context.drawImage(image, x, y, tileWidth, tileHeight, 0, 0, tileWidth, tileHeight);
        if (hasTransparentPixel(context.getImageData(0, 0, tileWidth, tileHeight).data)) return;
      }
    }
    throw new Error("The PNG needs at least one transparent or partially transparent pixel.");
  } finally {
    canvas.width = canvas.height = 0;
  }
}

async function decodePng(blob: Blob, dimensions: CardDimensions, checkAlpha: boolean): Promise<DecodedPng> {
  const image = typeof createImageBitmap === "function"
    ? await createImageBitmap(blob).catch(() => { throw new Error("The browser could not decode this PNG."); })
    : await decodeElement(blob);
  function release() {
    if (image instanceof HTMLImageElement) image.removeAttribute("src");
    else image.close();
  }
  try {
    checkDecodedSize(image instanceof HTMLImageElement ? { width: image.naturalWidth, height: image.naturalHeight } : image, dimensions);
    if (checkAlpha) checkTransparency(image, dimensions);
    return { image, release };
  } catch (error) {
    release();
    throw error;
  }
}

export async function loadTransparentPng(file: File) {
  return decodePng(file, await inspectPng(file), true);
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

export async function decodeImageResource(blob: Blob, dimensions: CardDimensions, checkAlpha = false): Promise<ImageResource> {
  const decoded = await decodePng(blob, dimensions, checkAlpha);
  try {
    const { thumbnailUrl, mask } = await smallPreview(decoded.image, dimensions);
    return {
      image: decoded.image, thumbnailUrl, mask,
      release() {
        URL.revokeObjectURL(thumbnailUrl);
        decoded.release();
      },
    };
  } catch (error) {
    decoded.release();
    throw error;
  }
}

export function inspectPlayerPng(blob: Blob, limits = PLAYER_PNG_LIMITS) {
  return inspectPng(blob, limits);
}

export async function preparePlayerPng(file: File, beforeDecode: (dimensions: CardDimensions) => void, limits = PLAYER_PNG_LIMITS) {
  const dimensions = await inspectPlayerPng(file, limits);
  beforeDecode(dimensions);
  return { dimensions, resource: await decodeImageResource(file, dimensions, true) };
}
