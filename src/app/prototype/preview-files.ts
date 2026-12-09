import {
  CARD_HEIGHT, CARD_TEXT, CARD_WIDTH, FONT_FAMILY, TEXT_FIELDS,
  type ExportScale, type TextSizes,
} from "./card-model";
import type { Group } from "konva/lib/Group";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PNG_HEADER = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82];
const IDAT = 0x49444154;
const IEND = 0x49454e44;
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let crc = byte;
  for (let bit = 0; bit < 8; bit++) {
    crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return crc;
});

export async function loadTransparentPng(file: File): Promise<HTMLImageElement> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("This file exceeds the 10 MB limit.");
  }

  validatePngChunks(await file.arrayBuffer());

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error("The browser could not decode this PNG.");
    }
    if (!hasTransparentPixel(image)) {
      throw new Error("The PNG needs at least one transparent or partially transparent pixel.");
    }
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function validatePngChunks(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  if (!PNG_HEADER.every((byte, index) => bytes[index] === byte)) {
    throw new Error("Choose a valid PNG file.");
  }

  const view = new DataView(buffer);
  let hasImageData = false;
  // Each chunk stores a length, type, data, and CRC-32 over the type and data.
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = view.getUint32(offset);
    const typeOffset = offset + 4;
    const checksumOffset = offset + 8 + length;
    if (checksumOffset + 4 > bytes.length) break;

    let crc = 0xffffffff;
    for (let index = typeOffset; index < checksumOffset; index++) {
      crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[index]) & 0xff];
    }
    if (((~crc) >>> 0) !== view.getUint32(checksumOffset)) break;

    const type = view.getUint32(typeOffset);
    offset = checksumOffset + 4;
    if (type === IDAT) hasImageData = true;
    if (type === IEND && hasImageData && length === 0 && offset === bytes.length) return;
    if (type === IEND) break;
  }
  throw new Error("The PNG is incomplete or corrupted.");
}

function hasTransparentPixel(image: HTMLImageElement) {
  const tileSize = 512;
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(tileSize, image.naturalWidth);
  canvas.height = Math.min(tileSize, image.naturalHeight);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not check PNG transparency.");

  try {
    for (let y = 0; y < image.naturalHeight; y += tileSize) {
      for (let x = 0; x < image.naturalWidth; x += tileSize) {
        const width = Math.min(tileSize, image.naturalWidth - x);
        const height = Math.min(tileSize, image.naturalHeight - y);
        context.clearRect(0, 0, width, height);
        context.drawImage(image, x, y, width, height, 0, 0, width, height);
        const { data } = context.getImageData(0, 0, width, height);
        for (let alpha = 3; alpha < data.length; alpha += 4) {
          if (data[alpha] < 255) return true;
        }
      }
    }
    return false;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export function drawSamplePlayer() {
  const canvas = document.createElement("canvas");
  canvas.width = 280;
  canvas.height = 380;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  const shirt = context.createLinearGradient(0, 180, 280, 380);
  shirt.addColorStop(0, "#158f92");
  shirt.addColorStop(1, "#0c4a64");
  context.fillStyle = shirt;
  context.fill(new Path2D("M96 155 L184 155 Q204 180 234 189 Q257 200 267 237 L280 330 L239 348 L222 284 L224 380 H56 L58 284 L41 348 L0 330 L13 237 Q23 200 46 189 Q76 180 96 155 Z"));
  context.fillStyle = "#d4ae90";
  context.fill(new Path2D("M111 115 H169 L176 161 Q140 205 104 161 Z"));
  context.beginPath();
  context.ellipse(140, 82, 48, 67, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#172f47";
  context.fill(new Path2D("M92 87 Q76 21 121 10 Q152 0 176 27 Q195 42 186 87 L174 66 L169 44 Q136 67 103 58 L100 82 Z"));
  context.fillStyle = "#b8dedc";
  context.fillRect(190, 213, 20, 5);
  context.fillRect(190, 222, 14, 5);
  return canvas;
}

export async function downloadCard(scene: Group, scale: ExportScale, sizes: TextSizes) {
  await Promise.all(TEXT_FIELDS.map((field) => {
    const { weight, text } = CARD_TEXT[field];
    return document.fonts.load(`${weight} ${sizes[field]}px ${FONT_FAMILY}`, text);
  }));
  await document.fonts.ready;

  const bounds = { x: 0, y: 0, width: CARD_WIDTH, height: CARD_HEIGHT, pixelRatio: scale };
  const filename = `efcc-prototype-${scale}x.png`;
  const link = document.createElement("a");
  link.download = filename;
  const usesBlob = typeof HTMLCanvasElement.prototype.toBlob === "function";
  const url = usesBlob
    ? URL.createObjectURL(await scene.toBlob({ ...bounds, mimeType: "image/png" }))
    : scene.toDataURL({ ...bounds, mimeType: "image/png" });

  try {
    link.href = url;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    if (usesBlob) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
