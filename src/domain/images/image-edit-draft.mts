import type { CardDimensions } from "../cards/card-rules.mts";
import type { ImageCrop } from "../cards/player-image.mts";
import type { OriginalImage } from "./editor-image-runtime.mts";

// Points, lengths, and bounds are normalized to the original image.
type BrushPoint = Readonly<{ x: number; y: number; pressure: number }>;
type AlphaMask = Readonly<{
  dimensions: Readonly<CardDimensions>;
  // A mask asset separate from the original image bytes.
  blob: Blob;
}>;

export type ImageEditOperation =
  | Readonly<{ kind: "alpha-mask"; source: "manual" | "ai"; mask: AlphaMask }>
  | Readonly<{ kind: "brush"; mode: "erase" | "restore"; points: readonly BrushPoint[]; radius: number; opacity: number }>
  | Readonly<{ kind: "crop"; shape: "rectangle" | "ellipse"; bounds: Readonly<ImageCrop> }>
  | Readonly<{ kind: "bottom-cut"; position: number }>
  | Readonly<{ kind: "bottom-fade"; start: number; end: number }>;

export type ImageEditDraft = Readonly<{
  layerId: string;
  original: OriginalImage;
  operations: readonly ImageEditOperation[];
}>;

export function createImageEditDraft(layerId: string, original: OriginalImage): ImageEditDraft {
  const { id, name, blob, mimeType, dimensions } = original;
  return { layerId, original: { id, name, blob, mimeType, dimensions }, operations: [] };
}
