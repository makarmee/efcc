import type { CardDimensions } from "../cards/card-rules.mts";
import type { BottomEffects, ImageCrop, PlayerImage } from "../cards/player-image.mts";

export type ImageEditTarget = Readonly<{ layer: PlayerImage; epoch: number; mask?: Blob }>;

export type ImageEditOperation =
  | Readonly<{ kind: "alpha-mask"; source: "manual" | "ai"; dimensions: Readonly<CardDimensions>; blob: Blob }>
  | Readonly<{ kind: "crop"; crop: Readonly<ImageCrop> }>
  | Readonly<{ kind: "bottom-cut"; settings: BottomEffects["cut"] }>
  | Readonly<{ kind: "bottom-fade"; settings: BottomEffects["fade"] }>;
