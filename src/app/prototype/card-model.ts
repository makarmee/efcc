export const CARD_WIDTH = 480;
export const CARD_HEIGHT = 678;
export const CARD_RADIUS = 24;
export const MIN_SCALE = 0.15;
export const MAX_SCALE = 4;
export const EXPORT_SCALES = [1, 2, 3] as const;
export type ExportScale = (typeof EXPORT_SCALES)[number];

export const CROP_EDGES = ["top", "right", "bottom", "left"] as const;

export type ImageTransform = {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flipped: boolean;
  crop: Record<(typeof CROP_EDGES)[number], number>;
};

export type ImageLayer = {
  id: string;
  name: string;
  image: ImageBitmap | HTMLImageElement | HTMLCanvasElement;
  sourceWidth: number;
  sourceHeight: number;
  width: number;
  height: number;
  transform: ImageTransform;
};

export const INITIAL_TRANSFORM: ImageTransform = {
  x: CARD_WIDTH / 2,
  y: CARD_HEIGHT / 2,
  scale: 1,
  rotation: 0,
  flipped: false,
  crop: { top: 0, right: 0, bottom: 0, left: 0 },
};

export const FONT_FAMILY = "system-ui";
export const CARD_TEXT = {
  rating: { label: "Overall rating", text: "108", size: 66, weight: "bold", min: 24, max: 80 },
  position: { label: "Position", text: "CF", size: 28, weight: "bold", min: 12, max: 40 },
  name: { label: "Player name", text: "Player Name", size: 42, weight: "bold", min: 16, max: 52 },
  date: { label: "Date", text: "23 Jun '26", size: 22, weight: "normal", min: 12, max: 32 },
} as const;

export type TextField = keyof typeof CARD_TEXT;
export type TextSizes = Record<TextField, number>;

export const TEXT_FIELDS = Object.keys(CARD_TEXT) as TextField[];

export function makeImageLayer(
  id: string,
  name: string,
  image: ImageLayer["image"],
): ImageLayer {
  const sourceWidth = image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const sourceHeight = image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  const fit = Math.min(280 / sourceWidth, 380 / sourceHeight);

  return {
    id, name, image, sourceWidth, sourceHeight,
    width: sourceWidth * fit,
    height: sourceHeight * fit,
    transform: INITIAL_TRANSFORM,
  };
}

export function getImageGeometry(layer: ImageLayer) {
  const { width, height, sourceWidth, sourceHeight, transform } = layer;
  const { crop, flipped } = transform;
  // Trim in source coordinates, around the original image origin.
  const left = crop.left / 100;
  const top = crop.top / 100;
  const visibleWidth = 1 - left - crop.right / 100;
  const visibleHeight = 1 - top - crop.bottom / 100;
  const x = (left - 0.5) * width;

  return {
    x: flipped ? -x : x,
    y: (top - 0.5) * height,
    width: width * visibleWidth,
    height: height * visibleHeight,
    scaleX: flipped ? -1 : 1,
    crop: {
      x: sourceWidth * left,
      y: sourceHeight * top,
      width: sourceWidth * visibleWidth,
      height: sourceHeight * visibleHeight,
    },
  };
}
