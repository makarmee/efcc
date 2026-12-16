import { Group, Image as KonvaImage, Rect } from "react-konva";
import type { ReactNode } from "react";
import type { Context } from "konva/lib/Context";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { BottomEffects, ImageCrop, PlayerImage } from "../../domain/cards/player-image.mts";
import { getBottomLimit } from "../../domain/images/bottom-effects.mts";
import type { ImageResource } from "../../domain/images/browser-image.mts";
import { fitPlayerImage, getPlayerImageGeometry } from "../../domain/images/image-geometry.mts";

export type CompositionPlayer = {
  layer: PlayerImage;
  dimensions: CardDimensions;
  image: ImageResource["image"];
};

export function getPlayerPlacement(layer: PlayerImage, base: CardDimensions) {
  const { x, y, scale, rotation } = layer.transform;
  if (![x, y, base.width * scale, base.height * scale, rotation].every(Number.isFinite)) return undefined;
  return { id: layer.id, x, y, scaleX: scale, scaleY: scale, rotation };
}

export function PlayerImageArt({ image, geometry, crop, bottomEffects, children }: {
  image: ImageResource["image"];
  geometry: ReturnType<typeof getPlayerImageGeometry>;
  crop: ImageCrop;
  bottomEffects?: BottomEffects;
  children?: ReactNode;
}) {
  const { x, y, scaleX, width, height } = geometry;
  const rounded = crop.shape === "circle" || crop.shape === "ellipse";
  const clip = (context: Context) => context.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
  const limit = getBottomLimit(bottomEffects);
  if (limit <= crop.y) return null;
  const visibleHeight = limit < crop.y + crop.height ? (limit - crop.y) / crop.height * height : height;
  const fade = bottomEffects?.fade;
  const bitmap = <KonvaImage image={image} crop={geometry.crop} width={width} height={height} listening={false} />;
  const art = fade?.enabled && fade.start < Math.min(limit, crop.y + crop.height) ? (
    <Group isolated listening={false}>
      {bitmap}
      {/* Erase only this image on Konva's isolated surface, at the target pixel ratio. */}
      <Rect width={width} height={height} globalCompositeOperation="destination-in"
        fillLinearGradientStartPoint={{ x: 0, y: (fade.start - crop.y) / crop.height * height }}
        fillLinearGradientEndPoint={{ x: 0, y: (fade.end - crop.y) / crop.height * height }}
        fillLinearGradientColorStops={[0, "black", 1, "transparent"]} />
    </Group>
  ) : bitmap;
  return (
    <Group x={x} y={y} scaleX={scaleX} clipFunc={rounded ? clip : undefined}>
      {visibleHeight < height ? <Group clipWidth={width} clipHeight={visibleHeight}>{art}{children}</Group> : <>{art}{children}</>}
    </Group>
  );
}

export function StaticPlayerImage({ layer, dimensions, image, fit }: CompositionPlayer & { fit: CardDimensions }) {
  const base = fitPlayerImage(dimensions, fit);
  const placement = getPlayerPlacement(layer, base);
  if (!placement) throw new Error("A player image transform is too large to draw. Reduce its scale and try again.");
  return (
    <Group {...placement} listening={false}>
      <PlayerImageArt image={image} geometry={getPlayerImageGeometry(dimensions, base, layer.transform)}
        crop={layer.transform.crop} bottomEffects={layer.bottomEffects} />
    </Group>
  );
}
