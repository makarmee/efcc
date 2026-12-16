import type { CardDimensions } from "../cards/card-rules.mts";
import { MAX_PNG_BYTES, PLAYER_PNG_LIMITS, validatePngRaster, validatePngSize } from "./png.mts";

export const PLAYER_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type PlayerImageMimeType = typeof PLAYER_IMAGE_MIME_TYPES[number];
export const MAX_PLAYER_IMAGE_BYTES = MAX_PNG_BYTES;
export const PLAYER_IMAGE_LIMITS = PLAYER_PNG_LIMITS;

const jpegFrames = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function readJpeg(view: DataView, bytes: Uint8Array): CardDimensions {
  let dimensions: CardDimensions | undefined;
  let scanHasData = false;
  let inScan = false;
  for (let offset = 2; offset < bytes.length;) {
    const markerStart = inScan ? bytes.indexOf(0xff, offset) : offset;
    if (markerStart < 0 || bytes[markerStart] !== 0xff) break;
    if (inScan && markerStart > offset) scanHasData = true;
    offset = markerStart + 1;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (inScan && marker === 0) {
      scanHasData = true;
      continue;
    }
    if (inScan && marker >= 0xd0 && marker <= 0xd7) continue;
    if (inScan && !scanHasData) break;
    inScan = false;
    if (marker === 0xd9 && dimensions && scanHasData) return dimensions;
    if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd9) || offset + 2 > bytes.length) break;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > bytes.length) break;
    if (jpegFrames.has(marker)) {
      if (dimensions || length < 11 || length !== 8 + 3 * bytes[offset + 7]) break;
      dimensions = { width: view.getUint16(offset + 5), height: view.getUint16(offset + 3) };
    } else if (marker === 0xda) {
      if (!dimensions || length < 8 || length !== 6 + 2 * bytes[offset + 2]) break;
      inScan = true;
      scanHasData = false;
    }
    offset += length;
  }
  throw new Error("The JPEG is incomplete or corrupted.");
}

function readWebp(view: DataView, bytes: Uint8Array): CardDimensions {
  const invalid = () => new Error("The WebP is incomplete or corrupted.");
  if (view.getUint32(4, true) + 8 !== bytes.length) throw invalid();

  let canvas: CardDimensions | undefined;
  let frame: CardDimensions | undefined;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    const length = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = start + length;
    const next = end + (length & 1);
    if (next > bytes.length || (next !== end && bytes[end] !== 0)) throw invalid();

    if (type === "ANIM" || type === "ANMF") {
      throw new Error("Choose a still WebP. Animated WebPs are not supported.");
    }
    if (type === "VP8X") {
      if (offset !== 12 || length !== 10) throw invalid();
      if (bytes[start] & 2) throw new Error("Choose a still WebP. Animated WebPs are not supported.");
      canvas = {
        width: 1 + (view.getUint32(start + 4, true) & 0xffffff),
        height: 1 + (view.getUint32(start + 6, true) >>> 8),
      };
    } else if (type === "VP8 ") {
      if (frame || length <= 10 || (bytes[start] & 1) || view.getUint16(start + 3) !== 0x9d01 || bytes[start + 5] !== 0x2a) throw invalid();
      frame = {
        width: view.getUint16(start + 6, true) & 0x3fff,
        height: view.getUint16(start + 8, true) & 0x3fff,
      };
    } else if (type === "VP8L") {
      if (frame || length <= 5 || bytes[start] !== 0x2f) throw invalid();
      const header = view.getUint32(start + 1, true);
      if (header >>> 29) throw invalid();
      frame = { width: 1 + (header & 0x3fff), height: 1 + ((header >>> 14) & 0x3fff) };
    }
    offset = next;
  }
  if (!frame || offset !== bytes.length || (canvas && (canvas.width !== frame.width || canvas.height !== frame.height))) throw invalid();
  return frame;
}

function checkDimensions({ width, height }: CardDimensions, format: string) {
  const { maxSide, maxPixels } = PLAYER_IMAGE_LIMITS;
  if (!width || !height) throw new Error(`The ${format} has invalid dimensions.`);
  if (width > maxSide || height > maxSide || width * height > maxPixels) {
    throw new Error(`Use an image up to ${maxSide.toLocaleString("en-US")} px per side and ${maxPixels.toLocaleString("en-US")} pixels total.`);
  }
}

export async function inspectPlayerImage(blob: Blob): Promise<{ mimeType: PlayerImageMimeType; dimensions: CardDimensions }> {
  validatePngSize(blob.size);
  const buffer = await blob.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 4 && view.getUint32(0) === 0x89504e47) {
    return { mimeType: "image/png", dimensions: await validatePngRaster(buffer) };
  }
  if (bytes.length >= 2 && view.getUint16(0) === 0xffd8) {
    const dimensions = readJpeg(view, bytes);
    checkDimensions(dimensions, "JPEG");
    return { mimeType: "image/jpeg", dimensions };
  }
  if (bytes.length >= 12 && view.getUint32(0) === 0x52494646 && view.getUint32(8) === 0x57454250) {
    const dimensions = readWebp(view, bytes);
    checkDimensions(dimensions, "WebP");
    return { mimeType: "image/webp", dimensions };
  }
  throw new Error("Unsupported image format. Choose a still PNG, JPEG, or WebP image.");
}
