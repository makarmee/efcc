import type { ReactNode } from "react";
import type { SceneContext } from "konva/lib/Context";
import { Group, Image as KonvaImage, Line, Rect, Text } from "react-konva";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { NationalFlagGeometry } from "../../domain/cards/team-catalog.mts";
import { getTeamMarkSlot, type CardTemplate } from "../../domain/cards/template.mts";
import { fitTeamMark, getContentClip, getFlagBorderRect, getFlagOutlinePoints, getPreviewTextPlacement, getTeamBorder, type PreviewLayer, type TextLayer } from "./preview-model.mts";
import { cardFontFamily } from "./rendering-assets.mts";

let textContext: CanvasRenderingContext2D | null | undefined;

function rectangleClip({ x, y, width, height, radius = 0 }: CardDimensions & { x: number; y: number; radius?: number }) {
  if (!radius) return { clipX: x, clipY: y, clipWidth: width, clipHeight: height };
  const right = x + width;
  const bottom = y + height;
  return {
    clipFunc(context: SceneContext) {
      context.moveTo(x + radius, y);
      context.arcTo(right, y, right, bottom, radius);
      context.arcTo(right, bottom, x, bottom, radius);
      context.arcTo(x, bottom, x, y, radius);
      context.arcTo(x, y, right, y, radius);
      context.closePath();
    },
  };
}

export function getCardClip({ dimensions, cornerRadius }: CardTemplate) {
  return rectangleClip({ x: 0, y: 0, ...dimensions, radius: cornerRadius });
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

function FlagOutlineBorder({ points, width, color }: { points: number[]; width: number; color: string }) {
  return (
    <Group clipFunc={(context) => {
      context.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
      context.closePath();
    }}>
      {/* Clipping the centered stroke leaves the configured border width inside the flag. */}
      <Line id="team-border" points={points} closed stroke={color} strokeWidth={2 * width} />
    </Group>
  );
}

export function CardComposition({ template, scene, artwork, backgroundDimensions, frameDimensions, teamArtwork, teamKind, flagGeometry, players, fontsResolved }: {
  template: CardTemplate;
  scene: ReturnType<typeof getCardScene>;
  artwork: Partial<Record<"background" | "frame" | "stars", HTMLImageElement>>;
  backgroundDimensions?: CardDimensions;
  frameDimensions?: CardDimensions;
  teamArtwork?: HTMLImageElement;
  teamKind?: "nation" | "club";
  flagGeometry?: NationalFlagGeometry;
  players: ReactNode;
  fontsResolved: boolean;
}) {
  const frame = artwork.frame;
  const bounds = getContentClip(template, frameDimensions ?? (frame && { width: frame.naturalWidth, height: frame.naturalHeight }));
  const clip = bounds && rectangleClip(bounds);
  return scene.map((layer) => {
    switch (layer.kind) {
      case "asset": {
        const image = artwork[layer.id];
        const box = layer.contain;
        const source = layer.id === "background" ? backgroundDimensions : layer.id === "frame" ? frameDimensions : undefined;
        const fit = image && box && fitTeamMark(box, source ?? { width: image.naturalWidth, height: image.naturalHeight });
        const node = <KonvaImage key={layer.id} id={layer.id} image={image} listening={false}
          x={fit ? box.x + fit.x : layer.x} y={fit ? box.y + fit.y : layer.y}
          width={fit?.width ?? layer.width} height={fit?.height ?? layer.height} />;
        return layer.id === "background" && clip
          ? <Group key={layer.id} {...clip} listening={false}>{node}</Group>
          : node;
      }
      case "team": {
        const slot = getTeamMarkSlot(layer.layout, teamKind);
        const { x, y, rotation } = slot;
        const fit = teamArtwork && fitTeamMark(slot, flagGeometry ?? { width: teamArtwork.naturalWidth, height: teamArtwork.naturalHeight }, teamKind);
        const border = getTeamBorder(layer.layout, teamKind);
        return (
          <Group key={layer.id} id={layer.id} x={x} y={y} rotation={rotation} listening={false}>
            {fit && border && teamKind !== "nation" && <Rect id="team-border" x={fit.x - border.width / 2} y={fit.y - border.width / 2}
              width={fit.width + border.width} height={fit.height + border.width}
              stroke={border.color} strokeWidth={border.width} />}
            {fit && <KonvaImage id="team-mark" image={teamArtwork} {...fit} />}
            {fit && border && teamKind === "nation" && (flagGeometry?.outline
              ? <FlagOutlineBorder points={getFlagOutlinePoints(fit, flagGeometry.outline)} {...border} />
              : <Rect id="team-border" stroke={border.color} {...getFlagBorderRect(fit, border.width)} />)}
          </Group>
        );
      }
      case "text": {
        const { x, y, align, width, height, rotation } = layer.style.layout;
        const { stroke, shadow } = layer.style;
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
              stroke={stroke?.color} strokeWidth={stroke?.width} fillAfterStrokeEnabled={Boolean(stroke)}
              shadowColor={shadow?.color} shadowOpacity={shadow?.opacity} shadowBlur={shadow?.blur}
              shadowOffsetX={shadow?.offsetX} shadowOffsetY={shadow?.offsetY} shadowForStrokeEnabled={false}
              fill={layer.style.color} wrap="none" />
          </Group>
        );
      }
      case "deferred":
        return <Group key={layer.id} id={layer.id} {...clip}>{players}</Group>;
    }
  });
}
