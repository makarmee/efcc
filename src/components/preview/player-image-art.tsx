import { Group, Image as KonvaImage } from "react-konva";
import type { ReactNode } from "react";
import type { Context } from "konva/lib/Context";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { ImageCrop, PlayerImage } from "../../domain/cards/player-image.mts";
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

export function PlayerImageArt({ image, geometry, crop, children }: {
  image: ImageResource["image"];
  geometry: ReturnType<typeof getPlayerImageGeometry>;
  crop: ImageCrop;
  children?: ReactNode;
}) {
  const { x, y, scaleX, width, height } = geometry;
  const rounded = crop.shape === "circle" || crop.shape === "ellipse";
  const clip = (context: Context) => context.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
  return (
    <Group x={x} y={y} scaleX={scaleX} clipFunc={rounded ? clip : undefined}>
      <KonvaImage image={image} crop={geometry.crop} width={width} height={height} listening={false} />
      {children}
    </Group>
  );
}

export function StaticPlayerImage({ layer, dimensions, image, fit }: CompositionPlayer & { fit: CardDimensions }) {
  const base = fitPlayerImage(dimensions, fit);
  const placement = getPlayerPlacement(layer, base);
  if (!placement) throw new Error("A player image transform is too large to draw. Reduce its scale and try again.");
  return (
    <Group {...placement} listening={false}>
      <PlayerImageArt image={image} geometry={getPlayerImageGeometry(dimensions, base, layer.transform)} crop={layer.transform.crop} />
    </Group>
  );
}
