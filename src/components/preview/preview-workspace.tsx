import { ArrowUpRight, Focus, Minus, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "../../stores/editor-store-provider.mts";
import { clampZoom, FIT_ZOOM, getPreviewScale, MAX_ZOOM, MIN_ZOOM, WORKSPACE_PADDING, ZOOM_STEP } from "./preview-model.mts";

const CardCanvas = dynamic(() => import("./card-canvas"), {
  ssr: false,
  loading: () => <p role="status" className="grid size-full place-items-center px-4 text-center text-sm text-muted">Loading card preview…</p>,
});

const zoomButton = "grid min-h-11 min-w-11 place-items-center rounded-control text-muted enabled:hover:bg-background enabled:hover:text-foreground disabled:opacity-45";

export function PreviewWorkspace() {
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

  return (
    <section aria-labelledby="preview-heading" className="flex min-w-0 flex-col bg-background lg:col-start-2 lg:row-start-1 lg:min-h-0">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border/40 px-4 py-3 sm:px-6 lg:px-7">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="preview-heading" className="text-base font-semibold tracking-tight">Live Preview</h2>
          {template && <span className="text-xs text-muted">
            {template.provisional ? "Provisional artwork" : "Development fixtures"}
          </span>}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div role="group" aria-label="Preview zoom" className="flex items-center rounded-control border border-border/60 bg-surface">
            <button type="button" aria-label="Zoom out" title="Zoom out" disabled={!ready || zoom <= MIN_ZOOM}
              onClick={() => setPreviewZoom(clampZoom(zoom - ZOOM_STEP))} className={zoomButton}>
              <Minus aria-hidden="true" size={16} />
            </button>
            <output aria-live="polite" aria-label="Zoom percentage of fit size" className="min-w-11 text-center text-sm font-medium tabular-nums">
              {Math.round(zoom * 100)}%
            </output>
            <button type="button" aria-label="Zoom in" title="Zoom in" disabled={!ready || zoom >= MAX_ZOOM}
              onClick={() => setPreviewZoom(clampZoom(zoom + ZOOM_STEP))} className={zoomButton}>
              <Plus aria-hidden="true" size={16} />
            </button>
          </div>
          <button type="button" aria-label="Fit to view" title="Fit to view" disabled={!ready}
            onClick={() => setPreviewZoom(FIT_ZOOM)}
            className="flex min-h-11 items-center gap-2 rounded-control border border-border/60 bg-surface px-3 text-sm font-medium enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-45">
            <Focus aria-hidden="true" size={16} /> Fit
          </button>
        </div>
      </div>

      <div ref={viewport} className="preview-grid relative h-[clamp(320px,53svh,540px)] min-w-0 bg-zinc-100 lg:h-auto lg:min-h-0 lg:flex-1 dark:bg-zinc-950">
        <div ref={setPreviewStatus} role="status" className="pointer-events-none absolute inset-x-2 top-2 z-10 flex justify-center" />
        <div role="region" aria-label="Card workspace" tabIndex={0} className="absolute inset-0 overflow-auto overscroll-contain focus-visible:-outline-offset-3">
          <div className="grid min-h-full w-max min-w-full place-items-center" style={{ padding: WORKSPACE_PADDING }}>
            {template && frame && dimensions && scale > 0 ? (
              <div className="relative overflow-hidden bg-surface shadow-[0_18px_45px_-15px_#0008]"
                style={{ width: dimensions.width * scale, height: dimensions.height * scale, borderRadius: (template.cornerRadius ?? 0) * scale }}>
                <CardCanvas template={template} frame={frame} scale={scale} previewStatus={previewStatus} />
              </div>
            ) : (
              <p role="status" className="max-w-56 text-center text-sm text-muted">
                {ready ? "Loading card preview…" : "Choose a template and frame to preview the card."}
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border/40 px-4 py-2.5 text-xs text-muted sm:px-6 lg:px-7">
        <p>
          {dimensions ? <><span className="font-medium text-foreground tabular-nums">{dimensions.width} × {dimensions.height} px</span> <span className="ml-1">Card size</span></> : "No card size selected"}
        </p>
        <Link href="/prototype" className="flex min-h-7 items-center gap-1 rounded-sm font-medium hover:text-primary hover:underline">
          Rendering prototype <ArrowUpRight aria-hidden="true" size={13} />
        </Link>
      </div>
    </section>
  );
}
