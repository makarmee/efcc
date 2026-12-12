import { CircleAlert, ImagePlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Layer, Stage } from "react-konva";
import type { CardFrame, CardTemplate } from "../../domain/cards/template.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { useLiveImageRegistry } from "../editor/image-assets-provider";
import { CardComposition, getCardClip, getCardScene } from "./card-composition";
import { PlayerImageNode, PlayerImageTransformer } from "./player-image-canvas";
import { getPreviewLayers } from "./preview-model.mts";
import { CARD_FONT_FALLBACK_NOTICE, loadCardArtwork, needsFontPreparation, observeCardArtwork, prepareCardFonts, usesCardFontFallback } from "./rendering-assets.mts";

type LoadedAsset = { path: string; image: HTMLImageElement | null };

function useCardAsset(path?: string) {
  const [loaded, setLoaded] = useState<LoadedAsset>();

  useEffect(() => {
    if (!path) return;
    let current = true;
    const update = (image: HTMLImageElement | null) => {
      if (current) setLoaded((before) => before?.path === path && before.image === image ? before : { path, image });
    };
    const unsubscribe = observeCardArtwork(path, update);
    void loadCardArtwork(path).then(
      update,
      () => update(null),
    );
    return () => { current = false; unsubscribe(); };
  }, [path]);

  return loaded?.path === path ? loaded : undefined;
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
  const layers = useMemo(() => getPreviewLayers(template, frame, player, sizes), [template, frame, player, sizes]);
  const managedFonts = layers.some(needsFontPreparation);
  const [fonts, setFonts] = useState<{ layers: typeof layers; ready: boolean }>();
  useEffect(() => {
    if (!managedFonts) return;
    let current = true;
    void prepareCardFonts(layers).then(
      () => { if (current) setFonts({ layers, ready: true }); },
      () => { if (current) setFonts({ layers, ready: false }); },
    );
    return () => { current = false; };
  }, [layers, managedFonts]);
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

  const images = { background: background?.image ?? undefined, frame: border?.image ?? undefined, stars: stars?.image ?? undefined };
  const text = layers.flatMap((layer) => layer.kind === "text" ? [layer.value] : []);
  const { width, height } = template.dimensions;
  const scene = getCardScene(layers, template.dimensions);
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
    fonts?.layers === layers && !fonts.ready ? "A configured card font is unavailable." : undefined,
    usesCardFontFallback(layers) ? CARD_FONT_FALLBACK_NOTICE : undefined,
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
          <Layer id="card-composition" {...getCardClip(template)}>
            <CardComposition scene={scene} artwork={images} teamArtwork={teamArtwork?.image ?? undefined}
              fontsResolved={!managedFonts || fonts?.layers === layers}
              players={playerImages.map(({ layer, asset }) => asset?.status === "ready" && (
                <PlayerImageNode key={layer.id} layer={layer} dimensions={asset.dimensions} resource={asset.resource}
                  fit={template.layout.imageFit} previewScale={scale} store={store} />
              ))} />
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
