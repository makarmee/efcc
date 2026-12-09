import { ImageOff } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { AssetReference } from "../../domain/cards/template.mts";
import { getThumbnailSources } from "./card-configuration-model.mts";

export function AssetThumbnail({ asset, thumbnail, dimensions, description, transparent = false, eager = false }: {
  asset: AssetReference;
  thumbnail?: AssetReference;
  dimensions: CardDimensions;
  description: string;
  transparent?: boolean;
  eager?: boolean;
}) {
  const sources = getThumbnailSources(asset.path, thumbnail?.path);
  return (
    <div className={`grid h-28 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-md border border-border/35 bg-background ${transparent ? "asset-checkerboard" : ""}`}>
      <div className="relative h-full min-h-0 max-w-full" style={{ aspectRatio: `${dimensions.width} / ${dimensions.height}` }}>
        <ThumbnailImage key={JSON.stringify(sources)} sources={sources} dimensions={dimensions} description={description} eager={eager} />
      </div>
    </div>
  );
}

function ThumbnailImage({ sources, dimensions, description, eager }: {
  sources: string[];
  dimensions: CardDimensions;
  description: string;
  eager: boolean;
}) {
  const [load, setLoad] = useState({ index: 0, ready: false });
  const source = sources[load.index];

  if (!source) {
    return (
      <span role="img" aria-label={`${description} unavailable`} className="flex size-full flex-col items-center justify-center gap-1 px-1 text-center text-xs text-muted">
        <ImageOff aria-hidden="true" size={18} /> Preview unavailable
      </span>
    );
  }

  return (
    <>
      {!load.ready && <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-xs text-muted">Loading…</span>}
      <Image
        key={source} unoptimized src={source} alt={description} width={dimensions.width} height={dimensions.height}
        loading={eager ? "eager" : "lazy"} className={`absolute inset-0 size-full object-contain ${load.ready ? "" : "opacity-0"}`}
        onLoad={() => setLoad((previous) => previous.index === load.index ? { ...previous, ready: true } : previous)}
        onError={() => setLoad((previous) => previous.index === load.index ? { index: previous.index + 1, ready: false } : previous)}
      />
    </>
  );
}
