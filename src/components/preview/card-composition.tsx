import type { ReactNode } from "react";
import type { SceneContext } from "konva/lib/Context";
import { Group, Image as KonvaImage, Text } from "react-konva";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { CardTemplate } from "../../domain/cards/template.mts";
import { fitTeamMark, getPreviewTextPlacement, type PreviewLayer, type TextLayer } from "./preview-model.mts";
import { cardFontFamily } from "./rendering-assets.mts";

let textContext: CanvasRenderingContext2D | null | undefined;

export function getCardClip({ dimensions: { width, height }, cornerRadius }: CardTemplate) {
  if (!cornerRadius) return { clipWidth: width, clipHeight: height };
  return {
    clipWidth: width,
    clipHeight: height,
    clipFunc(context: SceneContext) {
      context.moveTo(cornerRadius, 0);
      context.arcTo(width, 0, width, height, cornerRadius);
      context.arcTo(width, height, 0, height, cornerRadius);
      context.arcTo(0, height, 0, 0, cornerRadius);
      context.arcTo(0, 0, width, 0, cornerRadius);
      context.closePath();
    },
  };
}

function measureText(layer: TextLayer, fontFamily: string) {
  const context = textContext ??= document.createElement("canvas").getContext("2d");
  const lines = layer.value.split("\n");
  if (!context) return { width: 0, height: layer.size * lines.length };
  context.font = `${layer.style.fontWeight} ${layer.size}px ${fontFamily}`;
  return { width: Math.max(...lines.map((line) => context.measureText(line).width)), height: layer.size * lines.length };
}

export function getCardScene(layers: readonly PreviewLayer[], card: CardDimensions) {
  return layers.map((layer) => {
    if (layer.kind !== "text") return layer;
    const fontFamily = cardFontFamily(layer);
    const measured = measureText(layer, fontFamily);
    return { ...layer, fontFamily, measured, placement: getPreviewTextPlacement(layer.style.layout, measured, card) };
  });
}

export function CardComposition({ scene, artwork, teamArtwork, players, fontsResolved }: {
  scene: ReturnType<typeof getCardScene>;
  artwork: Partial<Record<"background" | "frame" | "stars", HTMLImageElement>>;
  teamArtwork?: HTMLImageElement;
  players: ReactNode;
  fontsResolved: boolean;
}) {
  return scene.map((layer) => {
    switch (layer.kind) {
      case "asset": {
        const image = artwork[layer.id];
        const box = layer.contain;
        const fit = image && box && fitTeamMark(box, { width: image.naturalWidth, height: image.naturalHeight });
        return <KonvaImage key={layer.id} id={layer.id} image={image} listening={false}
          x={fit ? box.x + fit.x : layer.x} y={fit ? box.y + fit.y : layer.y}
          width={fit?.width ?? layer.width} height={fit?.height ?? layer.height} />;
      }
      case "team": {
        const { x, y, rotation } = layer.layout;
        return (
          <Group key={layer.id} id={layer.id} x={x} y={y} rotation={rotation} listening={false}>
            {teamArtwork && <KonvaImage id="team-mark" image={teamArtwork}
              {...fitTeamMark(layer.layout, { width: teamArtwork.naturalWidth, height: teamArtwork.naturalHeight })} />}
          </Group>
        );
      }
      case "text": {
        const { x, y, align, width, height, rotation } = layer.style.layout;
        const { measured, placement } = layer;
        const clip = width === undefined && height === undefined ? {} : {
          clipX: width === undefined ? -layer.size : 0,
          clipY: height === undefined ? -layer.size : 0,
          clipWidth: width ?? placement.textWidth + layer.size * 2,
          clipHeight: height ?? measured.height + layer.size * 2,
        };
        return (
          <Group key={layer.id} x={x} y={y} rotation={rotation} listening={false} {...clip}>
            <Text key={String(fontsResolved)} id={layer.id} x={placement.offset} width={placement.textWidth} align={align}
              text={layer.value} fontFamily={layer.fontFamily} fontStyle={String(layer.style.fontWeight)} fontSize={layer.size}
              fill={layer.style.color} wrap="none" />
          </Group>
        );
      }
      case "deferred":
        return <Group key={layer.id} id={layer.id}>{players}</Group>;
    }
  });
}
