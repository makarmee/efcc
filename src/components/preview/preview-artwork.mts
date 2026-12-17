import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import manifest from "./preview-artwork-manifest.json" with { type: "json" };

const previews: Readonly<Record<string, { thumbnail: string; path?: string; width?: number; original?: CardDimensions }>> = manifest;

export function getPreviewArtworkPath(original: string, renderedWidth: number) {
  const preview = previews[original];
  return preview?.path && preview.width && renderedWidth <= preview.width ? preview.path : original;
}

export function getPreviewArtworkDimensions(path: string) {
  return previews[path]?.original;
}

export function getArtworkThumbnail(path: string) {
  return previews[path]?.thumbnail;
}
