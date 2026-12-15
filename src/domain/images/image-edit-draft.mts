import type { CardDimensions } from "../cards/card-rules.mts";
import type { ImageCrop, PlayerImage } from "../cards/player-image.mts";

export type MaskEditTarget = Readonly<{ layer: PlayerImage; epoch: number; mask?: Blob }>;

// Future shape and bottom effects use normalized bounds in the original image.
export type ImageEditOperation =
  | Readonly<{ kind: "alpha-mask"; source: "manual" | "ai"; dimensions: Readonly<CardDimensions>; blob: Blob }>
  | Readonly<{ kind: "crop"; shape: "rectangle" | "ellipse"; bounds: Readonly<ImageCrop> }>
  | Readonly<{ kind: "bottom-cut"; position: number }>
  | Readonly<{ kind: "bottom-fade"; start: number; end: number }>;
