import { CircleAlert, ImagePlus } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Group, Image as KonvaImage, Layer, Stage, Text } from "react-konva";
import type { CardFrame, CardTemplate } from "../../domain/cards/template.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { useLiveImageRegistry } from "../editor/image-assets-provider";
import { PlayerImageNode, PlayerImageTransformer } from "./player-image-canvas";
import { fitTeamMark, getPreviewLayers, getPreviewTextPlacement } from "./preview-model.mts";

type LoadedAsset = { path: string; image: HTMLImageElement | null };

function useCardAsset(path?: string) {
  const [loaded, setLoaded] = useState<LoadedAsset>();

  useEffect(() => {
    if (!path) return;
    const image = new window.Image();
    image.onload = () => setLoaded({ path, image: image.naturalWidth > 0 && image.naturalHeight > 0 ? image : null });
    image.onerror = () => setLoaded({ path, image: null });
    image.src = path;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [path]);

  return loaded?.path === path ? loaded : undefined;
}

let textContext: CanvasRenderingContext2D | null | undefined;

function measureText(layer: Extract<ReturnType<typeof getPreviewLayers>[number], { kind: "text" }>) {
  const context = textContext ??= document.createElement("canvas").getContext("2d");
  const lines = layer.value.split("\n");
  if (!context) return { width: 0, height: layer.size * lines.length };
  context.font = `${layer.style.fontWeight} ${layer.size}px ${layer.style.fontFamily}`;
  return { width: Math.max(...lines.map((line) => context.measureText(line).width)), height: layer.size * lines.length };
}

export default function CardCanvas({ template, frame, scale, previewStatus }: {
  template: CardTemplate;
  frame: CardFrame;
  scale: number;
  previewStatus: HTMLDivElement | null;
}) {
  const player = useEditorStore((state, select) => select.player(state));
  const store = useEditorStoreApi();
  const imagesInProject = useEditorStore((state, select) => select.images(state));
  const activeImage = useEditorStore((state, select) => select.activeImage(state));
  const registry = useLiveImageRegistry();
  const sizes = useEditorStore((state, select) => select.typography(state));
  const team = useEditorStore((state, select) => select.teamEntry(state));
  const teamArtwork = useCardAsset(team?.asset.path);
  const background = useCardAsset(template.background.path);
  const border = useCardAsset(frame.asset.path);
  const starsPath = template.stars.mode === "fixed" ? template.stars.asset.path : undefined;
  const stars = useCardAsset(starsPath);
  const assets = [background, border, ...(starsPath ? [stars] : [])];
  const [missing] = assets.filter((asset) => asset?.image === null);

  if (missing) {
    return (
      <div role="alert" className="grid size-full content-center gap-2 p-4 text-center text-sm">
        <p className="font-semibold text-destructive">Card artwork unavailable</p>
        <p className="break-all text-muted">Could not load {missing.path.split("/").pop()}.</p>
      </div>
    );
  }
  if (assets.some((asset) => !asset)) {
    return <p role="status" className="grid size-full place-items-center px-4 text-center text-sm text-muted">Loading card artwork…</p>;
  }

  const layers = getPreviewLayers(template, frame, player, sizes);
  const images = { background: background?.image, frame: border?.image, stars: stars?.image };
  const text = layers.flatMap((layer) => layer.kind === "text" ? [layer.value] : []);
  const { width, height } = template.dimensions;
  const scene = layers.map((layer) => {
    if (layer.kind !== "text") return layer;
    const measured = measureText(layer);
    return { ...layer, measured, placement: getPreviewTextPlacement(layer.style.layout, measured, template.dimensions) };
  });
  const textOverflows = scene.some((layer) => layer.kind === "text" && layer.placement.overflow);
  const playerImages = imagesInProject.map((layer) => ({ layer, asset: registry.get(layer.assetId) }));
  const activeAsset = activeImage && registry.get(activeImage.assetId);
  const teamNotice = team && !teamArtwork?.image
    ? teamArtwork ? `Artwork unavailable for ${team.name}.` : `Loading artwork for ${team.name}…`
    : undefined;
  const missingImages = playerImages.filter(({ asset }) => !asset || asset.status === "error");
  const loadingImages = playerImages.some(({ asset }) => asset?.status === "loading" || asset?.status === "retained");
  const notices = [
    teamNotice,
    missingImages.length ? `${missingImages.length === 1 ? "A player image is" : "Some player images are"} unavailable.` : undefined,
    loadingImages ? "Loading player images…" : undefined,
    textOverflows ? "Text exceeds its template area. Reduce the font size to show more." : undefined,
  ].filter(Boolean);

  return (
    <>
      <div role="img" aria-label={[template.name, frame.name, teamArtwork?.image ? team?.name : undefined, ...text].filter(Boolean).join(", ")}
        className={`absolute left-0 top-0 origin-top-left ${imagesInProject.length ? "touch-none" : ""}`}
        style={{ width, height, transform: `scale(${scale})` }}>
        <Stage width={width} height={height} onPointerDown={(event) => {
          if (event.target === event.target.getStage()) store.getState().actions.selectImage(null);
        }}>
          <Layer id="card-composition" clipWidth={width} clipHeight={height}>
            {scene.map((layer) => {
              switch (layer.kind) {
                case "asset":
                  return <KonvaImage key={layer.id} id={layer.id} image={images[layer.id]} listening={false}
                    x={layer.x} y={layer.y} width={layer.width} height={layer.height} />;
                case "team": {
                  const { x, y, rotation } = layer.layout;
                  const image = teamArtwork?.image;
                  return (
                    <Group key={layer.id} id={layer.id} x={x} y={y} rotation={rotation} listening={false}>
                      {image && <KonvaImage id="team-mark" image={image} {...fitTeamMark(layer.layout, { width: image.naturalWidth, height: image.naturalHeight })} />}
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
                      <Text id={layer.id} x={placement.offset} width={placement.textWidth} align={align}
                        text={layer.value} fontFamily={layer.style.fontFamily}
                        fontStyle={String(layer.style.fontWeight)} fontSize={layer.size}
                        fill={layer.style.color} wrap="none" />
                    </Group>
                  );
                }
                case "deferred":
                  return (
                    <Group key={layer.id} id={layer.id}>
                      {playerImages.map(({ layer, asset }) => asset?.status === "ready" && (
                        <PlayerImageNode key={layer.id} layer={layer} dimensions={asset.dimensions} resource={asset.resource}
                          fit={template.layout.imageFit} previewScale={scale} store={store} />
                      ))}
                    </Group>
                  );
              }
            })}
          </Layer>
          <PlayerImageTransformer active={activeImage} resource={activeAsset?.status === "ready" ? activeAsset.resource : undefined}
            previewScale={scale} templateId={template.id} />
        </Stage>
      </div>
      {previewStatus && notices.length > 0 && createPortal(
        <div className="grid justify-items-center gap-1">
          {notices.map((notice) => (
            <p key={notice} className="flex items-start gap-2 rounded-control border border-border/70 bg-surface px-3 py-2 text-xs font-medium text-foreground shadow-sm">
              <CircleAlert aria-hidden="true" size={15} className="shrink-0 text-primary" /> {notice}
            </p>
          ))}
        </div>,
        previewStatus,
      )}
      {text.length === 0 && imagesInProject.length === 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center gap-2.5 px-4 text-center text-white">
          {scale >= 0.3 && <div className="grid size-11 place-items-center rounded-lg border border-dashed border-white/55 bg-slate-950/45">
            <ImagePlus aria-hidden="true" size={21} strokeWidth={1.6} />
          </div>}
          <div>
            <p className="text-sm font-semibold">Empty card</p>
            {scale >= 0.4 && <p className="mt-1 text-xs text-slate-200">Player details will appear here.</p>}
          </div>
        </div>
      )}
    </>
  );
}
