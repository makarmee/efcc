import {
  CARD_HEIGHT, CARD_TEXT, CARD_WIDTH, FONT_FAMILY, TEXT_FIELDS,
  type ExportScale, type TextSizes,
} from "./card-model";
import type { Group } from "konva/lib/Group";

export { loadTransparentPng } from "../../domain/images/browser-png.mts";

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
