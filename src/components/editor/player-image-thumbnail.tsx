import { ImageOff } from "lucide-react";
import Image from "next/image";
import { useImageAsset } from "./image-assets-provider";

export function PlayerImageThumbnail({ assetId }: { assetId: string }) {
  const asset = useImageAsset(assetId);
  return (
    <span className="asset-checkerboard relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-control border border-border/55 bg-background">
      {asset?.status === "ready"
        ? <Image unoptimized src={asset.resource.thumbnailUrl} alt="" width={48} height={48} className="size-full object-contain" />
        : <span role="img" aria-label={asset?.status === "loading" ? "Loading image" : "Image unavailable"} className="text-muted">
            <ImageOff aria-hidden="true" size={17} />
          </span>}
    </span>
  );
}
