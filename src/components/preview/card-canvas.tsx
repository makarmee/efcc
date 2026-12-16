import { CircleAlert, ImagePlus, LoaderCircle, SquarePen } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Layer, Stage } from "react-konva";
import type { CardFrame, CardTemplate } from "../../domain/cards/template.mts";
import { getTeamArtwork, getTeamFlagGeometry } from "../../domain/cards/team-catalog.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { useLiveImageRegistry } from "../editor/image-assets-provider";
import { ControlTooltip } from "../ui/control-tooltip";
import { CardComposition, getCardClip, getCardScene } from "./card-composition";
import { getPreviewArtworkDimensions } from "./preview-artwork.mts";
import { PlayerImageNode, PlayerImageTransformer } from "./player-image-canvas";
import { getPreviewLayers, getSeparateStars } from "./preview-model.mts";
import { CARD_FONT_FALLBACK_NOTICE, loadPreviewCardArtwork, needsFontPreparation, observeCardArtwork, prepareCardFonts, usesCardFontFallback, type ArtworkRetention } from "./rendering-assets.mts";

function useCardAsset(path?: string, retention: ArtworkRetention = "recent", attempt = 0, source = path) {
  const [loaded, setLoaded] = useState<{ path?: string; source?: string; attempt: number; image?: HTMLImageElement | null }>({ path, source, attempt });
  const sameArtwork = loaded.path === path && loaded.attempt === attempt;
  if (!sameArtwork || loaded.source !== source) {
    setLoaded({ path, source, attempt, image: sameArtwork ? loaded.image ?? undefined : undefined });
  }

  useEffect(() => {
    if (!path || !source) return;
    let current = true;
    const update = (image: HTMLImageElement | null) => {
      if (current) setLoaded((before) => before.path === path && before.source === source && before.attempt === attempt
        && before.image !== image ? { ...before, image: image ?? before.image ?? null } : before);
    };
    const unsubscribe = observeCardArtwork(source, update, retention);
    void loadPreviewCardArtwork(source, path, retention).then(
      update,
      () => update(null),
    );
    return () => { current = false; unsubscribe(); };
  }, [path, source, retention, attempt]);

  return sameArtwork && loaded.image !== undefined ? loaded : undefined;
}

export default function CardCanvas({ template, frame, scale, backgroundPath, framePath, previewStatus, onEditImage }: {
  template: CardTemplate;
  frame: CardFrame;
  scale: number;
  backgroundPath?: string;
  framePath?: string;
  previewStatus: HTMLDivElement | null;
  onEditImage: (id: string, trigger: HTMLButtonElement) => void;
}) {
  const player = useEditorStore((state, select) => select.player(state));
  const store = useEditorStoreApi();
  const imagesInProject = useEditorStore((state, select) => select.images(state));
  const activeImage = useEditorStore((state, select) => select.activeImage(state));
  const editButton = useRef<HTMLButtonElement>(null);
  const registry = useLiveImageRegistry();
  const sizes = useEditorStore((state, select) => select.typography(state));
  const team = useEditorStore((state, select) => select.teamEntry(state));
  const [teamAttempt, setTeamAttempt] = useState(0);
  const teamArtwork = useCardAsset(team && getTeamArtwork(team).path, "observed", teamAttempt);
  const background = useCardAsset(template.background.path, "recent", 0, backgroundPath);
  const border = useCardAsset(frame.asset.path, "recent", 0, framePath);
  const starsPath = getSeparateStars(template, frame)?.asset.path;
  const stars = useCardAsset(starsPath);
  const layers = useMemo(() => getPreviewLayers(template, frame, player, sizes), [template, frame, player, sizes]);
  const scene = useMemo(() => getCardScene(layers, template.dimensions), [layers, template.dimensions]);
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
    return (
      <p role="status" className="flex size-full items-center justify-center gap-2 px-4 text-center text-sm text-muted">
        <LoaderCircle aria-hidden="true" size={16} className="text-primary motion-safe:animate-spin" /> Loading card artwork…
      </p>
    );
  }

  const images = { background: background?.image ?? undefined, frame: border?.image ?? undefined, stars: stars?.image ?? undefined };
  const text = layers.flatMap((layer) => layer.kind === "text" ? [layer.value] : []);
  const { width, height } = template.dimensions;
  const textOverflows = scene.some((layer) => layer.kind === "text" && layer.placement.overflow);
  const playerImages = imagesInProject.map((layer) => ({ layer, asset: registry.get(layer.maskId ?? layer.assetId) }));
  const activeAsset = activeImage && registry.get(activeImage.maskId ?? activeImage.assetId);
  const canEdit = activeImage && registry.get(activeImage.assetId)?.status === "ready";
  const teamFailed = teamArtwork?.image === null;
  const teamNotice = team && !teamArtwork ? `Loading artwork for ${team.name}…` : undefined;
  const missingImages = playerImages.filter(({ asset }) => !asset || asset.status === "error");
  const loadingImages = playerImages.some(({ asset }) => asset?.status === "loading" || asset?.status === "retained")
    ? "Loading player images…" : undefined;
  const notices = [
    teamNotice,
    missingImages.length ? `${missingImages.length === 1 ? "A player image is" : "Some player images are"} unavailable.` : undefined,
    loadingImages,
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
            <CardComposition template={template} scene={scene} artwork={images} teamArtwork={teamArtwork?.image ?? undefined} teamKind={team?.kind}
              backgroundDimensions={getPreviewArtworkDimensions(template.background.path)} frameDimensions={getPreviewArtworkDimensions(frame.asset.path)}
              flagGeometry={getTeamFlagGeometry(team)}
              fontsResolved={!managedFonts || fonts?.layers === layers}
              players={playerImages.map(({ layer, asset }) => asset?.status === "ready" && (
                <PlayerImageNode key={layer.id} layer={layer} dimensions={asset.dimensions} resource={asset.resource}
                  fit={template.layout.imageFit} previewScale={scale} store={store} />
              ))} />
          </Layer>
          <PlayerImageTransformer active={activeImage} resource={activeAsset?.status === "ready" ? activeAsset.resource : undefined}
            previewScale={scale} templateId={template.id} editButton={editButton} />
        </Stage>
      </div>
      {canEdit && <button ref={editButton} type="button" aria-label="Edit selected image" aria-haspopup="dialog"
        onClick={(event) => onEditImage(activeImage.id, event.currentTarget)}
        className="ui-button ui-tooltip-anchor invisible absolute z-10 size-11 -translate-x-1/2 -translate-y-1/2 touch-manipulation p-0 shadow-panel">
        <SquarePen aria-hidden="true" size={18} />
        <ControlTooltip align="end" above>Edit image</ControlTooltip>
      </button>}
      {previewStatus && (notices.length > 0 || teamFailed) && createPortal(
        <div className="grid justify-items-center gap-1">
          {teamFailed && (
            <div className="ui-notice ui-notice-error flex-wrap items-center justify-center">
              <p>Artwork unavailable for {team?.name}.</p>
              <button type="button" onClick={() => setTeamAttempt((attempt) => attempt + 1)}
                className="pointer-events-auto min-h-11 rounded-control px-2 font-semibold text-primary hover:underline">
                Retry team artwork
              </button>
            </div>
          )}
          {notices.map((notice) => {
            const loading = notice === teamNotice || notice === loadingImages;
            return (
              <p key={notice} className={loading ? "ui-notice" : "ui-notice ui-notice-warning"}>
                {loading
                  ? <LoaderCircle aria-hidden="true" size={16} className="shrink-0 text-primary motion-safe:animate-spin" />
                  : <CircleAlert aria-hidden="true" size={16} className="shrink-0" />}
                {notice}
              </p>
            );
          })}
        </div>,
        previewStatus,
      )}
      {text.length === 0 && imagesInProject.length === 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-content-center px-3 text-center">
          <div className="grid justify-items-center gap-2 rounded-panel bg-(--art-scrim) px-3 py-2.5 text-(color:--on-art) shadow-panel">
            {scale >= 0.3 && <ImagePlus aria-hidden="true" size={20} />}
            <p className="text-sm font-semibold">Empty card</p>
            {scale >= 0.4 && <p className="text-xs">Add player details or a portrait.</p>}
          </div>
        </div>
      )}
    </>
  );
}
