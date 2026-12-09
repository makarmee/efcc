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
    } else if (imageData) {
      afterImageData = true;
    }
    offset = checksumOffset + 4;
    if (type === IEND && imageData && length === 0 && offset === bytes.length) return;
    if (type === IEND) break;
    if ((bytes[typeOffset] & 32) === 0 && type !== IHDR && type !== PLTE && type !== IDAT) break;
  }
  throw new Error("The PNG is incomplete or corrupted.");
}

export function hasTransparentPixel(data: Uint8ClampedArray): boolean {
  for (let alpha = 3; alpha < data.length; alpha += 4) {
    if (data[alpha] < 255) return true;
  }
  return false;
}
