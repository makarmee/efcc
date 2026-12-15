"use client";

import { Blend, Brush, Crop, Eraser, Maximize, RotateCcw, ScissorsLineDashed, WandSparkles, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { PlayerImage } from "../../domain/cards/player-image.mts";
import type { RuntimeImage } from "../../domain/images/editor-image-runtime.mts";
import { createImageEditDraft } from "../../domain/images/image-edit-draft.mts";
import { fitPlayerImage } from "../../domain/images/image-geometry.mts";
import { ControlTooltip } from "../ui/control-tooltip";
import { fieldButtonClass } from "./use-field-input";

const tools = [
  { label: "AI Background Removal", icon: WandSparkles },
  { label: "Eraser", icon: Eraser },
  { label: "Restore Brush", icon: Brush },
  { label: "Crop", icon: Crop },
  { label: "Bottom Cut", icon: ScissorsLineDashed },
  { label: "Bottom Fade", icon: Blend },
  { label: "Reset", icon: RotateCcw },
] as const;

const zoomLevels = [1, 1.25, 1.5, 2, 3, 4] as const;
const previewPadding = 24;
const maxPreviewSide = 1024;

export function PlayerImageEditor({ layer, asset, close }: {
  layer: PlayerImage;
  asset: Extract<RuntimeImage, { status: "ready" }>;
  close: () => void;
}) {
  const id = useId();
  const [draft] = useState(() => createImageEditDraft(layer.id, asset));
  const [zoomIndex, setZoomIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { original } = draft;
  const zoom = zoomLevels[zoomIndex];

  useEffect(() => {
    dialog.current?.showModal();
    heading.current?.focus();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={`${id}-heading`} onClose={close} data-image-editor-layer={draft.layerId}
      className="ui-dialog h-dvh w-full max-h-none max-w-none rounded-none border-0 p-0 lg:h-[min(48rem,calc(100dvh-2rem))] lg:w-[min(74rem,calc(100%-2rem))] lg:rounded-panel lg:border">
      <div className="flex h-full min-h-0 flex-col">
        <header className="shrink-0 border-b border-border px-4 py-3 sm:px-6">
          <h2 id={`${id}-heading`} ref={heading} tabIndex={-1} className="text-lg">Edit Player Image</h2>
          <p className="truncate text-sm text-muted" title={original.name}>{original.name}</p>
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(12rem,1fr)_auto] overflow-auto overscroll-contain lg:grid-cols-[12rem_minmax(0,1fr)_13rem] lg:grid-rows-1 lg:overflow-hidden">
          <fieldset aria-describedby={`${id}-availability`}
            className="m-0 min-w-0 border-0 border-b border-border px-3 py-2 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-3">
            <legend className="sr-only">Editing tools</legend>
            <div role="group" aria-label="Editing tool list" tabIndex={0}
              className="flex gap-1.5 overflow-x-auto focus-visible:-outline-offset-2 lg:grid lg:overflow-visible">
              {tools.map(({ label, icon: Icon }) => (
                <button key={label} type="button" disabled title={`${label} is unavailable`}
                  className="ui-button shrink-0 justify-start gap-2 whitespace-nowrap px-2 text-xs lg:whitespace-normal lg:text-left lg:text-sm">
                  <Icon size={17} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <ImageEditorPreview source={asset.resource.image} dimensions={original.dimensions} name={original.name} zoom={zoom} />
          <section aria-labelledby={`${id}-settings`}
            className="grid content-start gap-2 border-t border-border p-3 lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-4">
            <h3 id={`${id}-settings`} className="text-sm font-semibold">Preview settings</h3>
            <div role="group" aria-label="Preview zoom" className="flex flex-wrap items-center gap-1.5">
              <button type="button" aria-label="Zoom out" disabled={zoomIndex === 0}
                className={`${fieldButtonClass} ui-tooltip-anchor`} onClick={() => setZoomIndex(zoomIndex - 1)}>
                <ZoomOut size={16} aria-hidden="true" />
                <ControlTooltip above align="start">Zoom out</ControlTooltip>
              </button>
              <button type="button" aria-label="Zoom in" disabled={zoomIndex === zoomLevels.length - 1}
                className={`${fieldButtonClass} ui-tooltip-anchor`} onClick={() => setZoomIndex(zoomIndex + 1)}>
                <ZoomIn size={16} aria-hidden="true" />
                <ControlTooltip above>Zoom in</ControlTooltip>
              </button>
              <button type="button" aria-label="Fit to view" disabled={zoomIndex === 0}
                className={`${fieldButtonClass} ui-tooltip-anchor`} onClick={() => setZoomIndex(0)}>
                <Maximize size={16} aria-hidden="true" />
                <ControlTooltip above align="end">Fit to view</ControlTooltip>
              </button>
              <output className="text-xs tabular-nums text-muted lg:basis-full">{zoomIndex === 0 ? "Fit to view" : `${zoom * 100}% of fit`}</output>
            </div>
            <p id={`${id}-availability`} className="text-xs text-muted">Image editing tools are currently unavailable.</p>
          </section>
        </div>
        <footer className="flex shrink-0 justify-end gap-2 border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <button type="button" className="ui-button" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="ui-button ui-button-primary px-4"
            onClick={() => {
              // A preview-only session has no image operations to commit to the store.
              if (draft.operations.length === 0) dialog.current?.close();
            }}>Apply</button>
        </footer>
      </div>
    </dialog>
  );
}

function ImageEditorPreview({ source, dimensions, name, zoom }: {
  source: CanvasImageSource;
  dimensions: CardDimensions;
  name: string;
  zoom: number;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const fitted = fitPlayerImage(dimensions, area);
  const previewScale = Math.min(1, maxPreviewSide / Math.max(dimensions.width, dimensions.height));
  const width = Math.max(1, Math.round(dimensions.width * previewScale));
  const height = Math.max(1, Math.round(dimensions.height * previewScale));

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setArea({ width: Math.max(0, width - previewPadding), height: Math.max(0, height - previewPadding) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, width, height);
    context.drawImage(source, 0, 0, width, height);
  }, [source, width, height]);

  return (
    <div ref={viewport} className="asset-checkerboard relative min-h-0 min-w-0 bg-background">
      <div role="region" aria-label="Image preview" tabIndex={zoom > 1 ? 0 : undefined}
        className="absolute inset-0 overflow-auto overscroll-contain focus-visible:-outline-offset-2">
        <div className="grid min-h-full w-max min-w-full place-items-center p-3">
          <canvas ref={canvas} role="img" aria-label={`Original player image, ${name}`} width={width} height={height}
            className="max-w-none" style={{ width: fitted.width * zoom, height: fitted.height * zoom }} />
        </div>
      </div>
    </div>
  );
}
