import { Group, Image as KonvaImage } from "react-konva";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { PlayerImage } from "../../domain/cards/player-image.mts";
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

export function PlayerImageArt({ image, geometry }: {
  image: ImageResource["image"];
  geometry: ReturnType<typeof getPlayerImageGeometry>;
}) {
  return <KonvaImage image={image} {...geometry} listening={false} />;
}

export function StaticPlayerImage({ layer, dimensions, image, fit }: CompositionPlayer & { fit: CardDimensions }) {
  const base = fitPlayerImage(dimensions, fit);
  const placement = getPlayerPlacement(layer, base);
  if (!placement) throw new Error("A player image transform is too large to draw. Reduce its scale and try again.");
  return (
    <Group {...placement} listening={false}>
      <PlayerImageArt image={image} geometry={getPlayerImageGeometry(dimensions, base, layer.transform)} />
    </Group>
  );
}
