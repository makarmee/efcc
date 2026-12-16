import { Group, Rect, Shape } from "react-konva";
import type { ReactNode } from "react";
import type { Context } from "konva/lib/Context";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { PlayerImage } from "../../domain/cards/player-image.mts";
import { getBottomCutArc, traceBottomCut } from "../../domain/images/bottom-effects.mts";
import type { ImageResource } from "../../domain/images/browser-image.mts";
import { fitPlayerImage, getImageBoundsOffset, getVisibleImagePosition, type ImageBounds } from "../../domain/images/image-geometry.mts";
import { getImageVisibleBounds } from "../../domain/images/image-visible-bounds.mts";

export type CompositionPlayer = {
  layer: PlayerImage;
  dimensions: CardDimensions;
  image: ImageResource["image"];
};

export function getPlayerPlacement(layer: PlayerImage, base: CardDimensions, bounds: ImageBounds) {
  const { scale, rotation, flipped } = layer.transform;
  const { x, y } = getVisibleImagePosition(layer.transform, getImageBoundsOffset(bounds, base, flipped));
  if (![x, y, base.width * scale, base.height * scale, rotation].every(Number.isFinite)) return undefined;
  return { id: layer.id, x, y, scaleX: scale, scaleY: scale, rotation };
}

export function PlayerImageArt({ image, dimensions, layer, base, bounds, children }: {
  image: ImageResource["image"];
  dimensions: CardDimensions;
  layer: PlayerImage;
  base: CardDimensions;
  bounds: ImageBounds;
  children?: ReactNode;
}) {
  const { crop, flipped } = layer.transform;
  const width = base.width * bounds.width, height = base.height * bounds.height;
  const x = -bounds.x * base.width, y = -bounds.y * base.height;
  const cropX = x + crop.x * base.width, cropY = y + crop.y * base.height;
  const cropWidth = crop.width * base.width, cropHeight = crop.height * base.height;
  const legacyRound = crop.shape === "circle" || crop.shape === "ellipse";
  const arc = getBottomCutArc(layer.bottomEffects?.cut, dimensions);
  const legacyClip = (context: Context) => context.ellipse(cropX + cropWidth / 2, cropY + cropHeight / 2,
    cropWidth / 2, cropHeight / 2, 0, 0, Math.PI * 2);
  const cutClip = (context: Context) => { if (arc) traceBottomCut(context, arc, x, y, base); };
  function drawBitmap(context: Context) {
    // Keep the source crop's sampling coordinates when trimming transparent bounds.
    context.drawImage(image, crop.x * dimensions.width, crop.y * dimensions.height,
      crop.width * dimensions.width, crop.height * dimensions.height, cropX, cropY, cropWidth, cropHeight);
  }
  const bitmap = <Shape width={width} height={height} listening={false} sceneFunc={drawBitmap} />;
  const fade = layer.bottomEffects?.fade;
  const art = fade?.enabled && fade.start < bounds.y + bounds.height ? (
    <Group isolated listening={false}>
      {bitmap}
      {/* Erase only this image on Konva's isolated surface, at the target pixel ratio. */}
      <Rect width={width} height={height} globalCompositeOperation="destination-in"
        fillLinearGradientStartPoint={{ x: 0, y: y + fade.start * base.height }}
        fillLinearGradientEndPoint={{ x: 0, y: y + fade.end * base.height }}
        fillLinearGradientColorStops={[0, "black", 1, "transparent"]} />
    </Group>
  ) : bitmap;
  const content = arc ? <Group clipFunc={cutClip}>{art}{children}</Group> : <>{art}{children}</>;
  return (
    <Group x={flipped ? width / 2 : -width / 2} y={-height / 2} scaleX={flipped ? -1 : 1}
      clipWidth={width} clipHeight={height}>
      {legacyRound ? <Group clipFunc={legacyClip}>{content}</Group> : content}
    </Group>
  );
}

export function StaticPlayerImage({ layer, dimensions, image, fit }: CompositionPlayer & { fit: CardDimensions }) {
  const base = fitPlayerImage(dimensions, fit);
  const bounds = getImageVisibleBounds(image, dimensions, layer);
  if (!bounds) return null;
  const placement = getPlayerPlacement(layer, base, bounds);
  if (!placement) throw new Error("A player image transform is too large to draw. Reduce its scale and try again.");
  return (
    <Group {...placement} listening={false}>
      <PlayerImageArt image={image} dimensions={dimensions} layer={layer} base={base} bounds={bounds} />
    </Group>
  );
}
