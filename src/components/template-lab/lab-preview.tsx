import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Layer, Stage } from "react-konva";
import type { CardDimensions, ExportScale } from "../../domain/cards/card-rules.mts";
import { EXPORT_SCALES } from "../../domain/cards/card-rules.mts";
import type { PlayerImage } from "../../domain/cards/player-image.mts";
import type { PlayerInfo } from "../../domain/cards/player.mts";
import { getTeamArtwork, getTeamFlagGeometry, type TeamEntry } from "../../domain/cards/team-catalog.mts";
import { getTeamMarkSlot, type CardFrame, type CardTemplate } from "../../domain/cards/template.mts";
import { getPngOutput } from "../../domain/export/export-model.mts";
import { downloadPng } from "../../domain/export/file-actions.mts";
import { CardComposition, getCardClip, getCardScene } from "../preview/card-composition";
import { StaticPlayerImage, type CompositionPlayer } from "../preview/player-image-art";
import { fitTeamMark, getContentClip, getPreviewLayers, getSeparateStars } from "../preview/preview-model.mts";
import { CARD_FONT_FALLBACK_NOTICE, loadCardArtwork, prepareCardFonts, usesCardFontFallback } from "../preview/rendering-assets.mts";
import { labButton, labInput, layerLabels, type CalibrationTarget } from "./calibration-controls";
import amberPlayer from "./amber-player.png";
import tealPlayer from "./teal-player.png";

export const guideLabels = {
  grid: "Grid", center: "Center lines", bounds: "Element bounds",
  selection: "Selected element", boundary: "Card boundary", coordinates: "Pointer coordinates",
};
export type Guides = Record<keyof typeof guideLabels, boolean>;
type Reference = { url: string; opacity: number };
type AssetSet = {
  artwork: { background: HTMLImageElement; frame: HTMLImageElement; stars?: HTMLImageElement };
  teamArtwork?: HTMLImageElement;
  portraits: HTMLImageElement[];
};
type GuideBox = { id: CalibrationTarget; x: number; y: number; width: number; height: number; rotation?: number };
const portraitPaths = [amberPlayer.src, tealPlayer.src];
const noSizes = {};

function useAssets(background: string, frame: string, stars?: string, team?: string) {
  const key = JSON.stringify([background, frame, stars, team]);
  const [result, setResult] = useState<{ key: string; assets?: AssetSet; error?: string }>();
  useEffect(() => {
    let active = true;
    void Promise.all([
      loadCardArtwork(background), loadCardArtwork(frame), stars && loadCardArtwork(stars),
      team && loadCardArtwork(team, "observed"), Promise.all(portraitPaths.map((path) => loadCardArtwork(path))),
    ]).then(([background, frame, stars, teamArtwork, portraits]) => {
      if (active) setResult({ key, assets: { artwork: { background, frame, stars }, teamArtwork, portraits } });
    }, (error: unknown) => {
      if (active) setResult({ key, error: error instanceof Error ? error.message : "Could not load the sample artwork." });
    });
    return () => { active = false; };
  }, [key, background, frame, stars, team]);
  return result?.key === key ? result : undefined;
}

function guideBoxes(template: CardTemplate, scene: ReturnType<typeof getCardScene>, team?: TeamEntry): GuideBox[] {
  const { imageFit, imageAnchor, teamMark } = template.layout;
  const { width, height } = template.dimensions;
  const anchor = imageAnchor ?? { x: width / 2, y: height / 2 };
  return scene.map((layer): GuideBox => {
    if (layer.kind === "asset") return { ...layer, ...layer.contain };
    if (layer.kind === "team") return { id: "team", ...getTeamMarkSlot(teamMark, team?.kind) };
    if (layer.kind === "text") {
      const { x, y, rotation } = layer.style.layout;
      return { id: layer.id, x, y, rotation, width: layer.style.layout.width ?? layer.measured.width,
        height: layer.style.layout.height ?? layer.measured.height };
    }
    return { id: "player-images", x: anchor.x - imageFit.width / 2, y: anchor.y - imageFit.height / 2, ...imageFit };
  });
}

function GuideOverlay({ template, frame, flagDimensions, guides, boxes, target }: {
  template: CardTemplate; frame: HTMLImageElement; flagDimensions?: CardDimensions;
  guides: Guides; boxes: GuideBox[]; target: CalibrationTarget;
}) {
  const grid = useId();
  const { width, height } = template.dimensions;
  const clip = getContentClip(template, { width: frame.naturalWidth, height: frame.naturalHeight });
  const selected = (id: CalibrationTarget) => guides.selection && id === target;
  const mark = template.layout.teamMark;
  const flagBounds = flagDimensions && fitTeamMark(mark, flagDimensions, "nation");
  return <svg aria-hidden="true" data-lab-guides className="pointer-events-none absolute inset-0 size-full"
    viewBox={`0 0 ${width} ${height}`}>
    <defs><pattern id={grid} width="25" height="25" patternUnits="userSpaceOnUse">
      <path d="M 25 0 H 0 V 25" fill="none" stroke="#fff" strokeOpacity="0.30" strokeWidth="1" />
    </pattern></defs>
    {guides.grid && <rect width={width} height={height} fill={`url(#${grid})`} />}
    {guides.center && <path d={`M ${width / 2} 0 V ${height} M 0 ${height / 2} H ${width}`} fill="none"
      stroke="#67e8f9" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />}
    {(guides.boundary || selected("canvas")) && <rect x="0.5" y="0.5" width={width - 1} height={height - 1} rx={template.cornerRadius}
      fill="none" stroke={selected("canvas") ? "#facc15" : "#67e8f9"} vectorEffect="non-scaling-stroke" />}
    {(guides.boundary || selected("canvas")) && clip && <rect data-lab-clip x={clip.x} y={clip.y} width={clip.width} height={clip.height}
      rx={clip.radius} fill="none" stroke="#f472b6" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
    {boxes.filter(({ id }) => guides.bounds || selected(id)).map(({ id, x, y, width, height, rotation }) => (
      <rect key={id} x={x} y={y} width={width} height={height}
        transform={rotation ? `rotate(${rotation} ${x} ${y})` : undefined} fill={selected(id) ? "#facc1518" : "none"}
        stroke={selected(id) ? "#facc15" : "#67e8f9"} strokeWidth={selected(id) ? 2 : 1}
        strokeDasharray={selected(id) ? undefined : "4 4"} vectorEffect="non-scaling-stroke" />
    ))}
    {flagBounds && (guides.bounds || selected("team")) &&
      <g transform={`translate(${mark.x} ${mark.y}) rotate(${mark.rotation ?? 0})`}>
        <rect data-lab-flag-bounds {...flagBounds} fill="none" stroke="#86efac"
          strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
      </g>}
  </svg>;
}

export function LabPreview({ template, frame, player, playerLayers, team, reference, guides, target, valid }: {
  template: CardTemplate; frame: CardFrame; player: PlayerInfo; playerLayers: PlayerImage[]; team?: TeamEntry;
  reference?: Reference; guides: Guides; target: CalibrationTarget; valid: boolean;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  const [pointer, setPointer] = useState<{ x: number; y: number }>();
  const [ratio, setRatio] = useState<ExportScale>(1);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const activeExport = useRef<AbortController>(null);
  const { width, height } = template.dimensions;
  const flagGeometry = getTeamFlagGeometry(team);
  const layers = useMemo(() => getPreviewLayers(template, frame, player, noSizes), [template, frame, player]);
  const resources = useAssets(template.background.path, frame.asset.path,
    getSeparateStars(template, frame)?.asset.path, team && getTeamArtwork(team).path);
  const [fontResult, setFontResult] = useState<{ layers: typeof layers; error?: string }>();
  const fontsResolved = fontResult?.layers === layers;
  const fontsError = fontsResolved ? fontResult.error : undefined;
  const artwork = resources?.assets;
  const flag = team?.kind === "nation" ? artwork?.teamArtwork : undefined;
  const flagDimensions = flag && (flagGeometry ?? { width: flag.naturalWidth, height: flag.naturalHeight });
  const players = useMemo(() => artwork && playerLayers.map((layer, index): CompositionPlayer => {
    const image = artwork.portraits[playerLayers.length - 1 - index];
    return { layer, image, dimensions: { width: image.naturalWidth, height: image.naturalHeight } };
  }), [artwork, playerLayers]);
  const scale = available ? Math.min(1, available / width, 690 / height) : 0;

  useEffect(() => {
    const host = viewport.current;
    if (!host) return;
    const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    void prepareCardFonts(layers).then(
      () => { if (active) setFontResult({ layers }); },
      (error: unknown) => { if (active) setFontResult({ layers, error: error instanceof Error ? error.message : "Could not load the fonts." }); },
    );
    return () => { active = false; };
  }, [layers]);

  useEffect(() => () => { activeExport.current?.abort(); }, [template, layers, players, team]);

  let output: ReturnType<typeof getPngOutput>;
  let outputError: string | undefined;
  try { output = getPngOutput(template.dimensions, ratio); }
  catch (error) { outputError = error instanceof Error ? error.message : "Invalid export size."; }

  async function download() {
    if (!output || !artwork || !players || activeExport.current || !valid || !fontsResolved || fontsError) return;
    const controller = new AbortController();
    activeExport.current = controller;
    setExporting(true);
    setMessage("");
    try {
      const { renderCardPng } = await import("../preview/render-card-png");
      const png = await renderCardPng({ template, output }, {
        layers, artwork: artwork.artwork, teamArtwork: artwork.teamArtwork, teamKind: team?.kind, flagGeometry, players,
      }, controller.signal);
      controller.signal.throwIfAborted();
      downloadPng(png, `${template.id}-lab-${ratio}x.png`);
      setMessage(`Downloaded ${output.width} × ${output.height} PNG.`);
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Could not export the sample PNG.");
    } finally {
      activeExport.current = null;
      setExporting(false);
    }
  }

  const scene = artwork && getCardScene(layers, template.dimensions);
  const overflowing = scene?.flatMap((layer) => layer.kind === "text" && layer.placement.overflow ? [layerLabels[layer.id]] : []);
  return (
    <section aria-labelledby="lab-preview-heading" className="min-w-0 overflow-hidden rounded-xl border border-border/55 bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/55 px-4 py-3">
        <div>
          <h2 id="lab-preview-heading" className="font-semibold">Preview</h2>
          <p className="text-sm tabular-nums text-muted">{width} × {height} logical px</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="PNG scale" className={`${labInput} w-auto`} value={ratio} disabled={exporting}
            onChange={(event) => setRatio(Number(event.target.value) as ExportScale)}>
            {EXPORT_SCALES.map((scale) => <option key={scale} value={scale}>{scale}×</option>)}
          </select>
          <button type="button" className={labButton} onClick={() => void download()}
            disabled={!valid || !output || !artwork || !fontsResolved || Boolean(fontsError) || exporting}>
            {exporting ? "Exporting…" : "Download sample PNG"}
          </button>
        </div>
      </div>
      <div className="preview-grid bg-background px-3 py-5 sm:px-6">
        <div ref={viewport} className="grid min-w-0 place-items-center">
          {scene && players && scale > 0 && (
            <div data-lab-card className="asset-checkerboard relative overflow-hidden shadow-xl"
              style={{ width: width * scale, height: height * scale }}
              onPointerMove={({ clientX, clientY, currentTarget }) => {
                if (!guides.coordinates) return;
                const rect = currentTarget.getBoundingClientRect();
                setPointer({ x: Math.floor((clientX - rect.left) / scale), y: Math.floor((clientY - rect.top) / scale) });
              }} onPointerLeave={() => setPointer(undefined)}>
              <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `scale(${scale})` }}>
                <Stage width={width} height={height}>
                  <Layer id="card-composition" {...getCardClip(template)} listening={false}>
                    <CardComposition template={template} scene={scene} artwork={artwork.artwork} teamArtwork={artwork.teamArtwork} teamKind={team?.kind}
                      flagGeometry={flagGeometry}
                      fontsResolved={fontsResolved} players={players.map((player) =>
                        <StaticPlayerImage key={player.layer.id} {...player} fit={template.layout.imageFit} />)} />
                  </Layer>
                </Stage>
              </div>
              {reference && <Image data-lab-reference src={reference.url} alt="" fill unoptimized
                className="pointer-events-none object-contain" style={{ opacity: reference.opacity }} />}
              <GuideOverlay template={template} frame={artwork.artwork.frame}
                flagDimensions={flagDimensions}
                guides={guides} boxes={guideBoxes(template, scene, team)} target={target} />
            </div>
          )}
          {!resources && <p className="py-16 text-sm text-muted" role="status">Loading artwork…</p>}
        </div>
      </div>
      <div className="grid gap-1 border-t border-border/55 px-4 py-3 text-sm text-muted">
        {guides.coordinates && <output className="tabular-nums">{pointer ? `X ${pointer.x} · Y ${pointer.y}` : "Move over the card for coordinates."}</output>}
        {reference && <p>Reference overlay visible</p>}
        {team?.kind === "nation" && artwork?.teamArtwork && (guides.bounds || (guides.selection && target === "team"))
          && <p>Green outline shows the fitted flag. The larger guide shows the team slot.</p>}
        {resources?.error && <p role="alert" className="text-destructive">{resources.error}</p>}
        {fontsError && <p role="alert" className="text-destructive">{fontsError}</p>}
        {outputError && <p role="alert" className="text-destructive">{outputError}</p>}
        {usesCardFontFallback(layers) && <p>{CARD_FONT_FALLBACK_NOTICE}</p>}
        {overflowing?.length > 0 && <p>Text exceeds its bounds: {overflowing.join(", ")}.</p>}
        <p role="status" className="empty:hidden">{message}</p>
      </div>
    </section>
  );
}
