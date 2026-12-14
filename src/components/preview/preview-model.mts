import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import { formatCardDate, type PlayerInfo } from "../../domain/cards/player.mts";
import type { NationalFlagGeometry } from "../../domain/cards/team-catalog.mts";
import type { CardFrame, CardTemplate, ContainedArtwork, TeamMarkLayout, TemplateTypography, TextLayout, TypographySettings } from "../../domain/cards/template.mts";

export const FIT_ZOOM = 1;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;
export const ZOOM_STEP = 0.25;
export const WORKSPACE_PADDING = 20;

export function clampZoom(zoom: number): number {
  return Number.isFinite(zoom) ? Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom)) : FIT_ZOOM;
}

export function getPreviewScale(viewport: CardDimensions, card: CardDimensions, zoom: number): number {
  const availableWidth = viewport.width - WORKSPACE_PADDING * 2;
  const availableHeight = viewport.height - WORKSPACE_PADDING * 2;
  return Math.max(0, Math.min(1, availableWidth / card.width, availableHeight / card.height)) * clampZoom(zoom);
}

const textAnchors = { left: 0, center: 0.5, right: 1 };
const verticalAnchors = { top: 0, center: 0.5, bottom: 1 };

export function fitTeamMark(layout: TeamMarkLayout, image: CardDimensions, kind?: "nation" | "club") {
  const scale = Math.min(layout.width / image.width, layout.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  const alignment = kind === "nation" ? layout.flagAlignment : kind === "club" ? layout.crestAlignment : undefined;
  return {
    x: (layout.width - width) * textAnchors[alignment?.align ?? layout.align ?? "center"],
    y: (layout.height - height) * verticalAnchors[alignment?.verticalAlign ?? layout.verticalAlign ?? "center"],
    width, height,
  };
}

export function getTeamBorder(layout: TeamMarkLayout, kind?: "nation" | "club") {
  const border = kind === "nation" ? layout.flagBorder : kind === "club" ? layout.crestBorder : undefined;
  return border && border.width > 0 ? border : undefined;
}

export function getFlagBorderRect(bounds: CardDimensions & { x: number; y: number }, borderWidth: number) {
  const strokeWidth = Math.min(borderWidth, bounds.width / 2, bounds.height / 2);
  const inset = strokeWidth / 2;
  return {
    x: bounds.x + inset,
    y: bounds.y + inset,
    width: bounds.width - strokeWidth,
    height: bounds.height - strokeWidth,
    strokeWidth,
  };
}

export function getFlagOutlinePoints(
  bounds: CardDimensions & { x: number; y: number },
  outline: NonNullable<NationalFlagGeometry["outline"]>,
) {
  return outline.flatMap(({ x, y }) => [bounds.x + x * bounds.width, bounds.y + y * bounds.height]);
}

export function getContentClip(template: CardTemplate, frame?: CardDimensions) {
  const { contentClip, frameFit } = template.layout;
  if (!contentClip) return;
  if (contentClip.mode === "bounds") return contentClip;
  if (frameFit && frame) {
    const fit = fitTeamMark(frameFit, frame);
    return { ...fit, x: frameFit.x + fit.x, y: frameFit.y + fit.y, radius: 0 };
  }
  return { x: 0, y: 0, ...template.dimensions, radius: 0 };
}

export function getPreviewTextPlacement(layout: TextLayout, measured: CardDimensions, card: CardDimensions) {
  const { width, height, align, rotation, x, y } = layout;
  const anchor = textAnchors[align];
  const boxWidth = width ?? measured.width;
  // Keep the Konva text box wide enough to draw every character. The parent clips it.
  const textWidth = Math.max(boxWidth, Math.ceil(measured.width));
  const start = (boxWidth - measured.width) * anchor;
  const radians = rotation * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const edgeTolerance = 0.01;
  const exceedsCard = [start, start + measured.width].some((u) => [0, measured.height].some((v) => {
    const cardX = x + u * cos - v * sin;
    const cardY = y + u * sin + v * cos;
    return cardX < -edgeTolerance || cardY < -edgeTolerance
      || cardX > card.width + edgeTolerance || cardY > card.height + edgeTolerance;
  }));

  return {
    textWidth,
    offset: (boxWidth - textWidth) * anchor,
    overflow: measured.width > boxWidth + edgeTolerance
      || (height !== undefined && measured.height > height + edgeTolerance) || exceedsCard,
  };
}

type AssetLayer = {
  kind: "asset";
  id: "background" | "frame" | "stars";
  path: string;
  x: number;
  y: number;
  width: number;
  height: number;
  contain?: ContainedArtwork;
};
export type TextLayer = {
  kind: "text";
  id: keyof TemplateTypography;
  value: string;
  style: TemplateTypography["name"];
  size: number;
};
type DeferredLayer = { kind: "deferred"; id: "player-images" };
type TeamLayer = { kind: "team"; id: "team"; layout: TeamMarkLayout };
export type PreviewLayer = AssetLayer | TextLayer | DeferredLayer | TeamLayer;

export function getSeparateStars(template: CardTemplate, frame: CardFrame) {
  const { stars } = template;
  if (stars.mode !== "embedded" && frame.embeddedStars === 0) return stars;
}

export function getPreviewLayers(
  template: CardTemplate,
  frame: CardFrame,
  player: PlayerInfo,
  sizes: TypographySettings,
): PreviewLayer[] {
  const card = { x: 0, y: 0, ...template.dimensions };
  const layers: PreviewLayer[] = [];
  const order = [...template.renderOrder];
  const frameIndex = order.indexOf("frame");
  const playerIndex = order.indexOf("player-images");
  if ((frame.playerOrder === "above" && frameIndex < playerIndex)
    || (frame.playerOrder === "below" && frameIndex > playerIndex)) {
    order.splice(frameIndex, 1);
    order.splice(playerIndex, 0, "frame");
  }

  for (const id of order) {
    switch (id) {
      case "background":
        layers.push({ kind: "asset", id, path: template.background.path, ...card,
          ...(template.layout.backgroundFit && { contain: template.layout.backgroundFit }) });
        break;
      case "frame":
        layers.push({ kind: "asset", id, path: frame.asset.path, ...card,
          ...(template.layout.frameFit && { contain: template.layout.frameFit }) });
        break;
      case "stars": {
        const stars = getSeparateStars(template, frame);
        if (stars) layers.push({ kind: "asset", id, path: stars.asset.path, ...stars.layout });
        break;
      }
      case "player-images":
        layers.push({ kind: "deferred", id });
        break;
      case "team":
        layers.push({ kind: "team", id, layout: template.layout.teamMark });
        break;
      default: {
        const style = template.typography[id];
        const value = player[id];
        if (style && value != null && (typeof value !== "string" || value.trim())) {
          layers.push({
            kind: "text", id, value: id === "date" && player.date ? formatCardDate(player.date) : String(value),
            style, size: sizes[id] ?? style.fontSize.default,
          });
        }
      }
    }
  }
  return layers;
}
