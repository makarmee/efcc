import type { CardDimensions } from "../cards/card-rules.mts";

export const MAX_PNG_BYTES = 10 * 1024 * 1024;
export const PLAYER_PNG_LIMITS = { maxSide: 4096, maxPixels: 8_000_000 } as const;
export type PngLimits = { maxSide: number; maxPixels: number };

const PNG_HEADER = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82];
const ANIMATION = new Set([0x6163544c, 0x6663544c, 0x66644154]); // acTL, fcTL, fdAT
const IHDR = 0x49484452;
const PLTE = 0x504c5445;
const IDAT = 0x49444154;
const IEND = 0x49454e44;
const DEPTHS: Record<number, readonly number[]> = {
  0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16],
};
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let crc = byte;
  for (let bit = 0; bit < 8; bit++) {
    crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return crc;
});

export function validatePngSize(size: number) {
  if (size > MAX_PNG_BYTES) throw new Error("This file exceeds the 10 MB limit.");
}

export function readPngDimensions(buffer: ArrayBuffer, limits?: PngLimits): CardDimensions {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 33 || !PNG_HEADER.every((byte, index) => bytes[index] === byte)) {
    throw new Error("Choose a valid PNG file.");
  }
  const view = new DataView(buffer);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width < 1 || height < 1 || width > 0x7fffffff || height > 0x7fffffff
    || !DEPTHS[bytes[25]]?.includes(bytes[24]) || bytes[26] !== 0 || bytes[27] !== 0 || bytes[28] > 1) {
    throw new Error("The PNG has an invalid image header.");
  }
  if (limits && (width > limits.maxSide || height > limits.maxSide || width * height > limits.maxPixels)) {
    throw new Error(`Use a PNG up to ${limits.maxSide.toLocaleString("en-US")} px per side and ${limits.maxPixels.toLocaleString("en-US")} pixels total.`);
  }
  return { width, height };
}

export function validatePngChunks(buffer: ArrayBuffer, staticOnly = false) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let palette = false;
  let imageData = false;
  let imageDataBytes = 0;
  let afterImageData = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = view.getUint32(offset);
    const typeOffset = offset + 4;
    const checksumOffset = offset + 8 + length;
    if (length > 0x7fffffff || checksumOffset + 4 > bytes.length) break;

    // The checksum covers the type and data fields.
    let crc = 0xffffffff;
    for (let index = typeOffset; index < checksumOffset; index++) {
      crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[index]) & 0xff];
    }
    if (((~crc) >>> 0) !== view.getUint32(checksumOffset)) break;
    const type = view.getUint32(typeOffset);
    if (staticOnly && ANIMATION.has(type)) throw new Error("Choose a still PNG. Animated PNGs are not supported.");
    if (type === IHDR && (offset !== 8 || length !== 13)) break;
    if (type === PLTE) {
      if (palette || imageData || length < 3 || length > 768 || length % 3 !== 0) break;
      palette = true;
    }
    if (type === IDAT) {
      if (afterImageData || (bytes[25] === 3 && !palette)) break;
      imageData = true;
      imageDataBytes += length;
    } else if (imageData) {
      afterImageData = true;
    }
    offset = checksumOffset + 4;
    if (type === IEND && imageDataBytes > 0 && length === 0 && offset === bytes.length) return imageDataBytes;
    if (type === IEND) break;
    if ((bytes[typeOffset] & 32) === 0 && type !== IHDR && type !== PLTE && type !== IDAT) break;
  }
  throw new Error("The PNG is incomplete or corrupted.");
}

const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const ADAM7 = [
  [0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4],
  [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2],
] as const;

function compressedRaster(buffer: ArrayBuffer, length: number) {
  const view = new DataView(buffer);
  let chunkOffset = 8;
  let offset = 0;
  let end = 0;
  return new ReadableStream<BufferSource>({
    pull(controller) {
      if (length === 0) {
        controller.close();
        return;
      }
      while (offset === end) {
        const size = view.getUint32(chunkOffset);
        const type = view.getUint32(chunkOffset + 4);
        end = chunkOffset + 8 + size;
        offset = type === IDAT ? chunkOffset + 8 : end;
        chunkOffset = end + 4;
      }
      // Bound each inflater write, including for highly compressible input.
      const size = Math.min(4096, end - offset);
      controller.enqueue(new Uint8Array(buffer, offset, size));
      offset += size;
      length -= size;
    },
  });
}

export async function validatePngRaster(buffer: ArrayBuffer, limits: PngLimits = PLAYER_PNG_LIMITS): Promise<CardDimensions> {
  validatePngSize(buffer.byteLength);
  const dimensions = readPngDimensions(buffer, limits);
  const compressedLength = validatePngChunks(buffer, true);
  const bytes = new Uint8Array(buffer);
  const bitsPerPixel = bytes[24] * CHANNELS[bytes[25]];
  const passes = bytes[28] === 0 ? [[0, 0, 1, 1] as const] : ADAM7;
  const rows = passes.flatMap(([x, y, dx, dy]) => {
    if (dimensions.width <= x || dimensions.height <= y) return [];
    return [{
      count: Math.ceil((dimensions.height - y) / dy),
      size: 1 + Math.ceil(Math.ceil((dimensions.width - x) / dx) * bitsPerPixel / 8),
    }];
  });
  if (typeof DecompressionStream !== "function") {
    throw new Error("This browser cannot validate PNG image data.");
  }
  const reader = compressedRaster(buffer, compressedLength)
    .pipeThrough(new DecompressionStream("deflate")).getReader();
  let passIndex = 0;
  let rowIndex = 0;
  let rowOffset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      for (let offset = 0; offset < value.length;) {
        const pass = rows[passIndex];
        if (!pass || (rowOffset === 0 && value[offset] > 4)) throw new Error();
        const size = Math.min(value.length - offset, pass.size - rowOffset);
        offset += size;
        rowOffset += size;
        if (rowOffset === pass.size) {
          rowOffset = 0;
          rowIndex++;
          if (rowIndex === pass.count) {
            rowIndex = 0;
            passIndex++;
          }
        }
      }
    }
    if (passIndex !== rows.length) throw new Error();
    return dimensions;
  } catch {
    await reader.cancel().catch(() => {});
    throw new Error("The PNG is incomplete or corrupted.");
  } finally {
    reader.releaseLock();
  }
}

export function hasTransparentPixel(data: Uint8ClampedArray): boolean {
  for (let alpha = 3; alpha < data.length; alpha += 4) {
    if (data[alpha] < 255) return true;
  }
  return false;
}
