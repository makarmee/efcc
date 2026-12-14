import { ImageOff } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { AssetReference } from "../../domain/cards/template.mts";
import { getThumbnailSources } from "./card-configuration-model.mts";

export function AssetThumbnail({ asset, thumbnail, dimensions, description, transparent = false, eager = false, galleryCard = false }: {
  asset: AssetReference;
  thumbnail?: AssetReference;
  dimensions: CardDimensions;
  description: string;
  transparent?: boolean;
  eager?: boolean;
  galleryCard?: boolean;
}) {
  const sources = getThumbnailSources(asset.path, thumbnail?.path);
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-md border border-border/35 bg-background
      ${galleryCard ? "aspect-[12/17] w-full" : "h-28"} ${transparent ? "asset-checkerboard" : ""}`}>
      <div className="relative h-full min-h-0 w-full">
        <ThumbnailImage key={JSON.stringify(sources)} sources={sources} dimensions={dimensions} description={description} eager={eager} />
      </div>
    </div>
  );
}

const compactDimensions = { width: 40, height: 40 };

export function CompactAssetThumbnail({ asset }: { asset: AssetReference }) {
  return (
    <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border/40 bg-background">
      <ThumbnailImage key={asset.path} sources={[asset.path]} dimensions={compactDimensions} description="" eager={false} compact />
    </div>
  );
}

function ThumbnailImage({ sources, dimensions, description, eager, compact = false }: {
  sources: string[];
  dimensions: CardDimensions;
  description: string;
  eager: boolean;
  compact?: boolean;
}) {
  const [load, setLoad] = useState({ index: 0, ready: false });
  const source = sources[load.index];

  if (!source) {
    if (compact) {
      return <span role="img" title="Artwork unavailable" aria-label="Artwork unavailable" className="grid size-full place-items-center text-muted">
        <ImageOff aria-hidden="true" size={18} />
      </span>;
    }
    return (
      <span role="img" aria-label={description ? `${description} unavailable` : "Artwork unavailable"} className="flex size-full flex-col items-center justify-center gap-1 px-1 text-center text-xs text-muted">
        <ImageOff aria-hidden="true" size={18} /> Preview unavailable
      </span>
    );
  }

  return (
    <>
      {!load.ready && !compact && <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-xs text-muted">Loading…</span>}
      <Image
        key={source} unoptimized src={source} alt={description} width={dimensions.width} height={dimensions.height}
        loading={eager ? "eager" : "lazy"} className={`absolute inset-0 size-full object-contain ${load.ready ? "" : "opacity-0"}`}
        onLoad={() => setLoad((previous) => previous.index === load.index ? { ...previous, ready: true } : previous)}
        onError={() => setLoad((previous) => previous.index === load.index ? { index: previous.index + 1, ready: false } : previous)}
      />
    </>
  );
}
