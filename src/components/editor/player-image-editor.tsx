"use client";

import { Blend, Brush, Crop, Eraser, Hand, Maximize, Redo2, RotateCcw, ScissorsLineDashed, Undo2, WandSparkles, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { PlayerImage } from "../../domain/cards/player-image.mts";
import { encodeAlphaMask, readAlphaMask } from "../../domain/images/alpha-mask.mts";
import type { BrushMode, BrushSettings } from "../../domain/images/brush-mask.mts";
import type { RuntimeImage } from "../../domain/images/editor-image-runtime.mts";
import type { MaskEditTarget } from "../../domain/images/image-edit-draft.mts";
import { useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { ControlTooltip } from "../ui/control-tooltip";
import { useImageRuntime } from "./image-assets-provider";
import { ImageMaskPreview, type MaskPreviewSession } from "./image-mask-preview";
import { fieldButtonClass } from "./use-field-input";

const tools: readonly { label: string; icon: typeof Brush; mode?: BrushMode | "reset" }[] = [
  { label: "Eraser", icon: Eraser, mode: "erase" },
  { label: "Restore Brush", icon: Brush, mode: "restore" },
  { label: "Reset Mask", icon: RotateCcw, mode: "reset" },
  { label: "AI Background Removal", icon: WandSparkles },
  { label: "Crop", icon: Crop },
  { label: "Bottom Cut", icon: ScissorsLineDashed },
  { label: "Bottom Fade", icon: Blend },
];

const zoomLevels = [1, 1.25, 1.5, 2, 3, 4] as const;

export function PlayerImageEditor({ layer, asset, close }: {
  layer: PlayerImage;
  asset: Extract<RuntimeImage, { status: "ready" }>;
  close: () => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const runtime = useImageRuntime();
  const [opened] = useState<MaskEditTarget>(() => ({
    layer, epoch: store.getProjectEpoch(), mask: layer.maskId ? runtime.get(layer.maskId)?.blob : undefined,
  }));
  const [session, setSession] = useState<MaskPreviewSession>();
  const [localHistory, setLocalHistory] = useState({ undo: false, redo: false });
  const [drawing, setDrawing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [zoomIndex, setZoomIndex] = useState(0);
  const [brushMode, setBrushMode] = useState<BrushMode>("erase");
  const [panning, setPanning] = useState(false);
  const [brush, setBrush] = useState<BrushSettings>({ size: 40, hardness: 80, opacity: 100 });
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pendingApply = useRef<AbortController | null>(null);
  const zoom = zoomLevels[zoomIndex];
  const busy = !session || drawing || applying;

  useEffect(() => {
    dialog.current?.showModal();
    heading.current?.focus();
    return () => pendingApply.current?.abort();
  }, []);

  function refreshHistory() {
    if (session) setLocalHistory({ undo: session.mask.canUndo, redo: session.mask.canRedo });
  }

  function editHistory(action: "undo" | "redo" | "reset") {
    if (busy || !session) return;
    session.mask[action]();
    session.refresh();
    refreshHistory();
  }

  async function apply() {
    if (!session || drawing || pendingApply.current) return;
    const controller = new AbortController();
    pendingApply.current = controller;
    setApplying(true);
    setError("");
    try {
      const { alpha } = session.mask;
      const hasCoverage = alpha.some(Boolean);
      let unchanged = !hasCoverage;
      if (opened.mask) {
        unchanged = true;
        await readAlphaMask(opened.mask, asset.dimensions, (bytes, offset) => {
          if (unchanged && bytes.some((byte, index) => byte !== alpha[offset + index])) unchanged = false;
        }, controller.signal);
      }
      if (!unchanged) {
        const blob = hasCoverage ? await encodeAlphaMask(alpha, controller.signal) : undefined;
        controller.signal.throwIfAborted();
        runtime.applyMask(opened.layer, opened.epoch, blob);
      }
      dialog.current?.close();
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not apply the image mask.");
    } finally {
      pendingApply.current = null;
      if (!controller.signal.aborted) setApplying(false);
    }
  }

  function cancel() {
    pendingApply.current?.abort();
    dialog.current?.close();
  }

  return (
    <dialog ref={dialog} aria-labelledby={`${id}-heading`} onClose={close} data-image-editor-layer={opened.layer.id}
      onCancel={(event) => { event.preventDefault(); cancel(); }}
      onKeyDown={(event) => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey === event.metaKey || (event.target as HTMLElement).closest('input[type="number"]')) return;
        const key = event.key.toLowerCase();
        if (key !== "z" && key !== "y") return;
        event.preventDefault();
        editHistory(key === "y" || event.shiftKey ? "redo" : "undo");
      }}
      className="ui-dialog h-dvh w-full max-h-none max-w-none rounded-none border-0 p-0 lg:h-[min(48rem,calc(100dvh-2rem))] lg:w-[min(74rem,calc(100%-2rem))] lg:rounded-panel lg:border">
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 id={`${id}-heading`} ref={heading} tabIndex={-1} className="text-lg">Edit Player Image</h2>
            <p className="truncate text-sm text-muted" title={asset.name}>{asset.name}</p>
          </div>
          <div role="group" aria-label="Mask history" className="flex shrink-0 gap-1">
            <button type="button" aria-label="Undo mask edit" title="Undo mask edit" className={fieldButtonClass}
              disabled={busy || !localHistory.undo} onClick={() => editHistory("undo")}><Undo2 size={18} aria-hidden="true" /></button>
            <button type="button" aria-label="Redo mask edit" title="Redo mask edit" className={fieldButtonClass}
              disabled={busy || !localHistory.redo} onClick={() => editHistory("redo")}><Redo2 size={18} aria-hidden="true" /></button>
          </div>
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(14rem,1fr)_auto] overflow-auto overscroll-contain lg:grid-cols-[12rem_minmax(0,1fr)_14rem] lg:grid-rows-1 lg:overflow-hidden">
          <fieldset className="m-0 min-w-0 border-0 border-b border-border px-3 py-2 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-3">
            <legend className="sr-only">Editing tools</legend>
            <div role="group" aria-label="Editing tool list" tabIndex={0}
              className="flex gap-1.5 overflow-x-auto focus-visible:-outline-offset-2 lg:grid lg:overflow-visible">
              {tools.map(({ label, icon: Icon, mode }) => (
                <button key={label} type="button" disabled={busy || !mode}
                  aria-pressed={mode && mode !== "reset" ? !panning && brushMode === mode : undefined}
                  title={mode ? label : `${label} is unavailable`}
                  onClick={() => {
                    if (mode === "reset") editHistory("reset");
                    else if (mode) { setBrushMode(mode); setPanning(false); }
                  }}
                  className="ui-button shrink-0 justify-start gap-2 whitespace-nowrap px-2 text-xs aria-pressed:border-primary aria-pressed:bg-selection lg:whitespace-normal lg:text-left lg:text-sm">
                  <Icon size={17} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          {opened.layer.maskId && !opened.mask ? (
            <p role="alert" className="grid place-content-center bg-background p-3 text-sm text-destructive">The saved mask is unavailable.</p>
          ) : (
            <ImageMaskPreview source={asset.resource.image} dimensions={asset.dimensions} initialMask={opened.mask} name={asset.name}
              zoom={zoom} mode={panning ? "pan" : brushMode} brush={brush} interactive={Boolean(session) && !applying}
              onSession={setSession} onError={setError} onDrawing={(active) => {
                setDrawing(active);
                if (!active) refreshHistory();
              }} />
          )}
          <section aria-labelledby={`${id}-settings`}
            className="grid content-start gap-2 border-t border-border p-3 lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-4">
            <h3 id={`${id}-settings`} className="text-sm font-semibold">Brush settings</h3>
            <BrushControl label="Brush size" unit="px" min={1} max={300} value={brush.size} disabled={busy}
              change={(size) => setBrush({ ...brush, size })} />
            <BrushControl label="Hardness" unit="%" min={0} max={100} value={brush.hardness} disabled={busy}
              change={(hardness) => setBrush({ ...brush, hardness })} />
            <BrushControl label="Opacity" unit="%" min={1} max={100} value={brush.opacity} disabled={busy}
              change={(opacity) => setBrush({ ...brush, opacity })} />
            <div role="group" aria-label="Preview zoom and navigation" className="mt-1 flex flex-wrap items-center gap-1">
              <button type="button" aria-label="Zoom out" disabled={busy || zoomIndex === 0}
                className={`${fieldButtonClass} ui-tooltip-anchor`} onClick={() => setZoomIndex(zoomIndex - 1)}>
                <ZoomOut size={16} aria-hidden="true" />
                <ControlTooltip above align="start">Zoom out</ControlTooltip>
              </button>
              <button type="button" aria-label="Zoom in" disabled={busy || zoomIndex === zoomLevels.length - 1}
                className={`${fieldButtonClass} ui-tooltip-anchor`} onClick={() => setZoomIndex(zoomIndex + 1)}>
                <ZoomIn size={16} aria-hidden="true" />
                <ControlTooltip above>Zoom in</ControlTooltip>
              </button>
              <button type="button" aria-label="Fit to view" disabled={busy || zoomIndex === 0}
                className={`${fieldButtonClass} ui-tooltip-anchor`} onClick={() => setZoomIndex(0)}>
                <Maximize size={16} aria-hidden="true" />
                <ControlTooltip above align="end">Fit to view</ControlTooltip>
              </button>
              <button type="button" aria-label="Pan preview" aria-pressed={panning} disabled={busy}
                className={`${fieldButtonClass} ui-tooltip-anchor aria-pressed:border-primary aria-pressed:bg-selection`}
                onClick={() => setPanning(!panning)}><Hand size={16} aria-hidden="true" /><ControlTooltip above align="end">Pan preview</ControlTooltip></button>
              <output className="basis-full text-xs tabular-nums text-muted">{zoomIndex === 0 ? "Fit to view" : `${zoom * 100}% of fit`}</output>
            </div>
          </section>
        </div>
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          {error && <p role="alert" className="mr-auto text-xs text-destructive">{error}</p>}
          <button type="button" className="ui-button" onClick={cancel}>Cancel</button>
          <button type="button" className="ui-button ui-button-primary px-4" disabled={busy} onClick={() => void apply()}>
            {applying ? "Applying…" : "Apply"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

function BrushControl({ label, min, max, unit, value, disabled, change }: {
  label: string; min: number; max: number; unit: string; value: number; disabled: boolean; change: (value: number) => void;
}) {
  const id = useId();
  const [text, setText] = useState<string>();
  const setValue = (number: number) => change(Math.min(max, Math.max(min, Math.round(number))));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_4rem] items-center gap-x-2">
      <label htmlFor={id} className="col-span-2 text-xs font-medium">{label} ({unit})</label>
      <input id={id} type="range" className="w-full min-w-0 accent-primary" min={min} max={max} value={value} disabled={disabled}
        onChange={(event) => change(event.currentTarget.valueAsNumber)} />
      <input type="number" inputMode="numeric" aria-label={`${label}, ${unit === "px" ? "pixels" : "percent"}`} min={min} max={max} step={1}
        className="ui-field px-1.5 tabular-nums" value={text ?? value} disabled={disabled}
        onChange={(event) => {
          const { value, valueAsNumber } = event.currentTarget;
          setText(value);
          if (Number.isFinite(valueAsNumber)) setValue(valueAsNumber);
        }} onBlur={(event) => {
          const number = event.currentTarget.valueAsNumber;
          if (Number.isFinite(number)) setValue(number);
          setText(undefined);
        }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
    </div>
  );
}
