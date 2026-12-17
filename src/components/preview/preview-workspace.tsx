import { Focus, LayoutTemplate, LoaderCircle, Minus, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { memo, useEffect, useRef, useState } from "react";
import type { CardFrame, CardTemplate } from "../../domain/cards/template.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { ControlTooltip } from "../ui/control-tooltip";
import { getPreviewArtworkPath } from "./preview-artwork.mts";
import { clampZoom, FIT_ZOOM, getPreviewLayers, getPreviewScale, getSeparateStars, MAX_ZOOM, MIN_ZOOM, WORKSPACE_PADDING, ZOOM_STEP } from "./preview-model.mts";
import { loadPreviewCardArtwork, prepareCardFonts } from "./rendering-assets.mts";

const CardCanvas = dynamic(() => import("./card-canvas"), {
  ssr: false,
  loading: () => (
    <p role="status" className="flex size-full items-center justify-center gap-2 px-4 text-center text-sm text-muted">
      <LoaderCircle aria-hidden="true" size={16} className="text-primary motion-safe:animate-spin" /> Loading card preview…
    </p>
  ),
});

const zoomButton = "ui-button ui-tooltip-anchor min-w-11 border-0 p-0 text-muted";

export const PreviewWorkspace = memo(function PreviewWorkspace({ onEditImage, restoring, restoringArtwork, onArtworkSettled }: {
  onEditImage: (id: string, trigger: HTMLButtonElement) => void;
  restoring: boolean;
  restoringArtwork?: { template: CardTemplate; frame: CardFrame };
  onArtworkSettled: () => void;
}) {
  const store = useEditorStoreApi();
  const template = useEditorStore((state, select) => select.template(state));
  const frame = useEditorStore((state, select) => select.frame(state));
  const zoom = clampZoom(useEditorStore((state) => state.ui.previewZoom));
  const setPreviewZoom = useEditorStore((state) => state.actions.setPreviewZoom);
  const viewport = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [previewStatus, setPreviewStatus] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBounds((previous) => previous.width === width && previous.height === height ? previous : { width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const dimensions = template?.dimensions;
  const scale = dimensions ? getPreviewScale(bounds, dimensions, zoom) : 0;
  const ready = Boolean(template && frame);
  const artworkTemplate = restoring ? restoringArtwork?.template : template;
  const artworkFrame = restoring ? restoringArtwork?.frame : frame;
  const artworkDimensions = artworkTemplate?.dimensions;
  const artworkScale = artworkDimensions ? getPreviewScale(bounds, artworkDimensions, restoring ? FIT_ZOOM : zoom) : 0;
  const renderedWidth = artworkDimensions && artworkScale > 0
    ? Math.ceil(artworkDimensions.width * artworkScale * window.devicePixelRatio) : 0;
  const backgroundPath = renderedWidth && artworkTemplate ? getPreviewArtworkPath(artworkTemplate.background.path, renderedWidth) : undefined;
  const framePath = renderedWidth && artworkFrame ? getPreviewArtworkPath(artworkFrame.asset.path, renderedWidth) : undefined;

  useEffect(() => {
    if (!artworkTemplate || !artworkFrame) {
      if (!restoring) onArtworkSettled();
      return;
    }
    if (!backgroundPath || !framePath) return;
    let current = true;
    const stars = getSeparateStars(artworkTemplate, artworkFrame)?.asset.path;
    const requests = [
      loadPreviewCardArtwork(backgroundPath, artworkTemplate.background.path),
      loadPreviewCardArtwork(framePath, artworkFrame.asset.path),
      ...(stars ? [loadPreviewCardArtwork(stars, stars)] : []),
    ];
    void Promise.allSettled(requests).then(() => {
      if (current && !restoring) onArtworkSettled();
    });
    return () => { current = false; };
  }, [restoring, artworkTemplate, artworkFrame, backgroundPath, framePath, onArtworkSettled]);

  useEffect(() => {
    if (restoring || !template || !frame) return;
    const { project } = store.getState();
    // Start only faces used by the restored text, in parallel with artwork and Konva.
    void prepareCardFonts(getPreviewLayers(template, frame, project.player, project.typography)).catch(() => {});
  }, [restoring, template, frame, store]);

  return (
    <section aria-labelledby="preview-heading" className="flex min-w-0 flex-col bg-background lg:col-start-2 lg:row-start-1 lg:min-h-0">
      <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border bg-surface px-4 py-3 sm:px-6 lg:px-7">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="preview-heading" className="text-base tracking-tight">Live Preview</h2>
          {template && <span className="text-xs text-muted">
            {template.provisional ? "Provisional artwork" : "Development fixtures"}
          </span>}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div role="group" aria-label="Preview zoom" className="flex items-center rounded-control border border-control bg-surface">
            <button type="button" aria-label="Zoom out" disabled={!ready || zoom <= MIN_ZOOM}
              onClick={() => setPreviewZoom(clampZoom(zoom - ZOOM_STEP))} className={zoomButton}>
              <Minus aria-hidden="true" size={16} />
              <ControlTooltip align="start">Zoom out</ControlTooltip>
            </button>
            <output aria-live="polite" aria-label="Zoom percentage of fit size" className="min-w-11 text-center text-sm font-medium tabular-nums">
              {Math.round(zoom * 100)}%
            </output>
            <button type="button" aria-label="Zoom in" disabled={!ready || zoom >= MAX_ZOOM}
              onClick={() => setPreviewZoom(clampZoom(zoom + ZOOM_STEP))} className={zoomButton}>
              <Plus aria-hidden="true" size={16} />
              <ControlTooltip>Zoom in</ControlTooltip>
            </button>
          </div>
          <button type="button" aria-label="Fit to view" disabled={!ready}
            onClick={() => setPreviewZoom(FIT_ZOOM)}
            className="ui-button ui-tooltip-anchor gap-1.5">
            <Focus aria-hidden="true" size={16} /> Fit
            <ControlTooltip align="end">Fit to view</ControlTooltip>
          </button>
        </div>
      </div>

      <div ref={viewport} className="preview-grid relative h-[clamp(320px,53svh,540px)] min-w-0 bg-workspace lg:h-auto lg:min-h-0 lg:flex-1">
        <div ref={setPreviewStatus} role="status" className="pointer-events-none absolute inset-x-2 top-2 z-10 flex justify-center" />
        <div role="region" aria-label="Card workspace" tabIndex={0} className="absolute inset-0 overflow-auto overscroll-contain focus-visible:-outline-offset-3">
          <div className="grid min-h-full w-max min-w-full place-items-center" style={{ padding: WORKSPACE_PADDING }}>
            {!restoring && template && frame && dimensions && scale > 0 ? (
              <div className="relative overflow-hidden shadow-workspace"
                style={{ width: dimensions.width * scale, height: dimensions.height * scale, borderRadius: (template.cornerRadius ?? 0) * scale }}>
                <CardCanvas template={template} frame={frame} scale={scale} backgroundPath={backgroundPath}
                  framePath={framePath} previewStatus={previewStatus} onEditImage={onEditImage} />
              </div>
            ) : (
              <p role="status" className="ui-notice max-w-64 items-center text-sm text-muted">
                <LayoutTemplate aria-hidden="true" size={18} className="shrink-0 text-primary" />
                {ready ? "Loading card preview…" : "Choose a template and frame to preview the card."}
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border bg-surface px-4 py-2.5 text-xs text-muted sm:px-6 lg:px-7">
        <p>
          {dimensions ? <><span className="font-medium text-foreground tabular-nums">{dimensions.width} × {dimensions.height} px</span> <span className="ml-1">Card size</span></> : "No card size selected"}
        </p>
      </div>
    </section>
  );
});
