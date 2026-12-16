"use client";

import { Blend, Brush, Circle, Crop, Ellipse, Eraser, Hand, LoaderCircle, Maximize, RectangleHorizontal, Redo2, RotateCcw, ScissorsLineDashed, Undo2, WandSparkles, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cropShapes, defaultBottomEffects, fullImageCrop, sameBottomEffects, type BottomEffects, type ImageCrop, type PlayerImage } from "../../domain/cards/player-image.mts";
import { encodeImageMask, imageMaskMatches } from "../../domain/images/alpha-mask.mts";
import { removeBackground, type BackgroundRemovalStage } from "../../domain/images/background-removal.mts";
import { updateBottomPosition, type BottomEffect, type BottomEffectPosition } from "../../domain/images/bottom-effects.mts";
import type { BrushMode, BrushSettings } from "../../domain/images/brush-mask.mts";
import { getCropShape, sameCrop, setCropShape } from "../../domain/images/crop-geometry.mts";
import type { RuntimeImage } from "../../domain/images/editor-image-runtime.mts";
import type { ImageEditTarget } from "../../domain/images/image-edit-draft.mts";
import { CROP_EDGES, cropFromEdges, getCropEdges } from "../../domain/images/image-geometry.mts";
import { useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { ControlTooltip } from "../ui/control-tooltip";
import { BottomEffectControls } from "./bottom-effect-controls";
import { useImageRuntime } from "./image-assets-provider";
import { ImageMaskPreview, type MaskPreviewSession } from "./image-mask-preview";
import { fieldButtonClass, textInputClass } from "./use-field-input";

type EditingMode = BrushMode | "crop" | "ai" | BottomEffect;

const tools: readonly { label: string; icon: typeof Brush; mode: EditingMode | "reset" }[] = [
  { label: "Eraser", icon: Eraser, mode: "erase" },
  { label: "Restore Brush", icon: Brush, mode: "restore" },
  { label: "Reset Mask", icon: RotateCcw, mode: "reset" },
  { label: "AI Background Removal", icon: WandSparkles, mode: "ai" },
  { label: "Crop", icon: Crop, mode: "crop" },
  { label: "Bottom Cut", icon: ScissorsLineDashed, mode: "cut" },
  { label: "Bottom Fade", icon: Blend, mode: "fade" },
];

const zoomLevels = [1, 1.25, 1.5, 2, 3, 4] as const;
const cropIcons = { rectangle: RectangleHorizontal, circle: Circle, ellipse: Ellipse };

export function PlayerImageEditor({ layer, asset, startInCrop = false, close }: {
  layer: PlayerImage;
  asset: Extract<RuntimeImage, { status: "ready" }>;
  startInCrop?: boolean;
  close: () => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const runtime = useImageRuntime();
  const [opened] = useState<ImageEditTarget>(() => ({
    layer, epoch: store.getProjectEpoch(), mask: layer.maskId ? runtime.get(layer.maskId)?.blob : undefined,
  }));
  const [session, setSession] = useState<MaskPreviewSession>();
  const [localHistory, setLocalHistory] = useState({ undo: false, redo: false });
  const [drawing, setDrawing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [zoomIndex, setZoomIndex] = useState(0);
  const [mode, setMode] = useState<EditingMode>(startInCrop ? "crop" : "erase");
  const [crop, setCrop] = useState(opened.layer.transform.crop);
  const [bottomEffects, setBottomEffects] = useState(opened.layer.bottomEffects ?? defaultBottomEffects);
  const [effectPreview, setEffectPreview] = useState<BottomEffects>();
  const [aiStage, setAiStage] = useState<BackgroundRemovalStage>();
  const [beforeAi, setBeforeAi] = useState(false);
  const [panning, setPanning] = useState(false);
  const [brush, setBrush] = useState<BrushSettings>({ size: 40, hardness: 80, opacity: 100 });
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pendingApply = useRef<AbortController | null>(null);
  const pendingInference = useRef<AbortController | null>(null);
  const zoom = zoomLevels[zoomIndex];
  const busy = !session || drawing || applying || Boolean(effectPreview || aiStage);
  const cropActive = mode === "crop";
  const aiActive = mode === "ai";
  const hasAiMask = Boolean(session?.mask.ai);
  const activeEffect = mode === "cut" || mode === "fade" ? mode : undefined;
  const visibleEffects = effectPreview ?? bottomEffects;

  useEffect(() => {
    dialog.current?.showModal();
    heading.current?.focus();
    return () => {
      pendingApply.current?.abort();
      pendingInference.current?.abort();
    };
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

  function changeCrop(next: ImageCrop) {
    if (!session || applying || sameCrop(crop, next)) return;
    session.mask.recordEdit(() => setCrop(crop), () => setCrop(next));
    setCrop(next);
    refreshHistory();
  }

  function changeBottomEffects(next: BottomEffects) {
    setEffectPreview(undefined);
    if (!session || applying || sameBottomEffects(bottomEffects, next)) return;
    session.mask.recordEdit(() => setBottomEffects(bottomEffects), () => setBottomEffects(next));
    setBottomEffects(next);
    refreshHistory();
  }

  function previewBottomPosition(control: BottomEffectPosition, value?: number) {
    setEffectPreview(value === undefined ? undefined : updateBottomPosition(bottomEffects, control, value));
  }

  function commitBottomPosition(control: BottomEffectPosition, value: number) {
    changeBottomEffects(updateBottomPosition(bottomEffects, control, value));
  }

  function updateAiMask(alpha?: Uint8Array<ArrayBuffer>) {
    if (!session) return;
    session.mask.setAi(alpha);
    setBeforeAi(false);
    session.refresh();
    refreshHistory();
  }

  async function generateAiMask() {
    if (busy || pendingInference.current) return;
    const controller = new AbortController();
    pendingInference.current = controller;
    setAiStage("loading");
    setError("");
    try {
      const alpha = await removeBackground(asset.resource.image, asset.dimensions, controller.signal, setAiStage);
      if (!controller.signal.aborted) updateAiMask(alpha);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Background removal failed. Try again or use Eraser.");
    } finally {
      if (pendingInference.current === controller) {
        pendingInference.current = null;
        if (!controller.signal.aborted) setAiStage(undefined);
      }
    }
  }

  function cancelInference() {
    pendingInference.current?.abort();
    pendingInference.current = null;
    setAiStage(undefined);
  }

  async function apply() {
    if (!session || busy || pendingApply.current || pendingInference.current) return;
    const controller = new AbortController();
    pendingApply.current = controller;
    setApplying(true);
    setError("");
    try {
      let mask: { blob?: Blob } | undefined;
      if (session.mask.modified) {
        const { alpha, ai } = session.mask;
        const hasCoverage = Boolean(ai) || alpha.some(Boolean);
        const unchanged = opened.mask
          ? await imageMaskMatches(opened.mask, asset.dimensions, alpha, ai, controller.signal) : !hasCoverage;
        if (!unchanged) mask = { blob: hasCoverage ? await encodeImageMask(alpha, ai, controller.signal) : undefined };
      }
      const cropChanged = !sameCrop(crop, opened.layer.transform.crop);
      const effectsChanged = !sameBottomEffects(bottomEffects, opened.layer.bottomEffects);
      controller.signal.throwIfAborted();
      if (mask || cropChanged || effectsChanged) {
        runtime.applyImageEdits(opened.layer, opened.epoch, {
          crop: cropChanged ? crop : undefined, mask, bottomEffects: effectsChanged ? bottomEffects : undefined,
        });
      }
      dialog.current?.close();
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not apply the image edits.");
    } finally {
      pendingApply.current = null;
      if (!controller.signal.aborted) setApplying(false);
    }
  }

  function cancel() {
    pendingApply.current?.abort();
    cancelInference();
    dialog.current?.close();
  }

  return (
    <dialog ref={dialog} aria-labelledby={`${id}-heading`} onClose={close} data-image-editor-layer={opened.layer.id}
      onCancel={(event) => { event.preventDefault(); cancel(); }}
      onKeyDown={(event) => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey === event.metaKey || (event.target as HTMLElement).closest("input")) return;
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
          <div role="group" aria-label="Image edit history" className="flex shrink-0 gap-1">
            <button type="button" aria-label="Undo image edit" title="Undo image edit" className={fieldButtonClass}
              disabled={busy || !localHistory.undo} onClick={() => editHistory("undo")}><Undo2 size={18} aria-hidden="true" /></button>
            <button type="button" aria-label="Redo image edit" title="Redo image edit" className={fieldButtonClass}
              disabled={busy || !localHistory.redo} onClick={() => editHistory("redo")}><Redo2 size={18} aria-hidden="true" /></button>
          </div>
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(14rem,1fr)_auto] overflow-auto overscroll-contain lg:grid-cols-[12rem_minmax(0,1fr)_14rem] lg:grid-rows-1 lg:overflow-hidden">
          <fieldset className="m-0 min-w-0 border-0 border-b border-border px-3 py-2 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-3">
            <legend className="sr-only">Editing tools</legend>
            <div role="group" aria-label="Editing tool list" tabIndex={0}
              className="flex gap-1.5 overflow-x-auto focus-visible:-outline-offset-2 lg:grid lg:overflow-visible">
              {tools.map(({ label, icon: Icon, mode: tool }) => (
                <button key={label} type="button" disabled={busy}
                  aria-pressed={tool !== "reset" ? !panning && mode === tool : undefined}
                  title={label}
                  onClick={() => {
                    if (tool === "reset") editHistory("reset");
                    else { setMode(tool); setPanning(false); setBeforeAi(false); }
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
              showAi={!(aiActive && beforeAi)}
              zoom={zoom} mode={panning ? "pan" : mode} brush={brush} crop={crop} cropActive={cropActive} onCropChange={changeCrop}
              bottomEffects={visibleEffects} activeEffect={activeEffect} onEffectPreview={previewBottomPosition} onEffectCommit={commitBottomPosition}
              interactive={Boolean(session) && !applying && !aiStage}
              onSession={setSession} onError={setError} onDrawing={(active) => {
                setDrawing(active);
                if (!active) refreshHistory();
              }} />
          )}
          <section aria-labelledby={`${id}-settings`}
            className="grid content-start gap-2 border-t border-border p-3 lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-4">
            <h3 id={`${id}-settings`} className="text-sm font-semibold">
              {aiActive ? "AI Background Removal" : activeEffect === "cut" ? "Bottom Cut" : activeEffect === "fade" ? "Bottom Fade" : cropActive ? "Crop settings" : "Brush settings"}
            </h3>
            {aiActive ? <>
              <button type="button" className="ui-button ui-button-primary gap-2" disabled={busy} onClick={() => void generateAiMask()}>
                <WandSparkles size={16} aria-hidden="true" /> Remove Background
              </button>
              {aiStage && <>
                <p role="status" className="flex items-center gap-2 text-xs text-muted">
                  <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" />
                  {aiStage === "loading" ? "Loading background removal model…" : "Removing background…"}
                </p>
                <button type="button" className="ui-button" onClick={cancelInference}>Cancel background removal</button>
              </>}
              <div role="group" aria-label="AI mask comparison" className="grid grid-cols-2 gap-1">
                <button type="button" className="ui-button aria-pressed:border-primary aria-pressed:bg-selection"
                  disabled={busy || !hasAiMask} aria-pressed={hasAiMask && beforeAi} onClick={() => setBeforeAi(true)}>Before</button>
                <button type="button" className="ui-button aria-pressed:border-primary aria-pressed:bg-selection"
                  disabled={busy || !hasAiMask} aria-pressed={hasAiMask && !beforeAi} onClick={() => setBeforeAi(false)}>After</button>
              </div>
              <button type="button" className="ui-button gap-2" disabled={busy || !hasAiMask} onClick={() => updateAiMask()}>
                <RotateCcw size={16} aria-hidden="true" /> Reset AI Mask
              </button>
            </> : cropActive ? <>
              <div role="group" aria-label="Crop shape" className="flex flex-wrap gap-1">
                {cropShapes.map((shape) => {
                  const Icon = cropIcons[shape];
                  return <button key={shape} type="button" aria-label={`${shape[0].toUpperCase()}${shape.slice(1)} crop`}
                    aria-pressed={getCropShape(crop) === shape} disabled={busy}
                    className={`${fieldButtonClass} ui-tooltip-anchor aria-pressed:border-primary aria-pressed:bg-selection`}
                    onClick={() => { changeCrop(setCropShape(crop, shape, asset.dimensions)); setPanning(false); }}>
                    <Icon size={18} aria-hidden="true" />
                    <ControlTooltip above><span className="capitalize">{shape}</span></ControlTooltip>
                  </button>;
                })}
              </div>
              <button type="button" className="ui-button justify-self-start gap-2" disabled={busy || sameCrop(crop, fullImageCrop)}
                onClick={() => changeCrop(fullImageCrop)}><RotateCcw size={16} aria-hidden="true" /> Reset Crop</button>
              {getCropShape(crop) === "rectangle" && <CropEdgeControls crop={crop} disabled={busy} change={changeCrop} />}
            </> : activeEffect ? (
              <BottomEffectControls key={activeEffect} effect={activeEffect} effects={visibleEffects}
                disabled={!session || applying} adjusting={Boolean(effectPreview)}
                onChange={changeBottomEffects} onPreview={previewBottomPosition} onCommit={commitBottomPosition} />
            ) : <>
              <BrushControl label="Brush size" unit="px" min={1} max={300} value={brush.size} disabled={busy}
                change={(size) => setBrush({ ...brush, size })} />
              <BrushControl label="Hardness" unit="%" min={0} max={100} value={brush.hardness} disabled={busy}
                change={(hardness) => setBrush({ ...brush, hardness })} />
              <BrushControl label="Opacity" unit="%" min={1} max={100} value={brush.opacity} disabled={busy}
                change={(opacity) => setBrush({ ...brush, opacity })} />
            </>}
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

function CropEdgeControls({ crop, disabled, change }: { crop: ImageCrop; disabled: boolean; change: (crop: ImageCrop) => void }) {
  const edges = getCropEdges(crop);
  return (
    <details className="text-xs">
      <summary className="cursor-pointer py-1">Trim edges (%)</summary>
      <div className="grid grid-cols-2 gap-2 py-1">
        {CROP_EDGES.map((edge) => (
          <label key={edge} className="grid gap-1 capitalize">
            {edge}
            <input key={edges[edge]} type="text" inputMode="decimal" className={`${textInputClass} px-1.5 tabular-nums`}
              defaultValue={edges[edge]} disabled={disabled}
              onBlur={(event) => {
                const input = event.currentTarget;
                if (input.value === edges[edge]) return;
                const next = cropFromEdges({ ...edges, [edge]: input.value });
                if (next) change(next);
                else input.value = edges[edge];
              }}
              onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
          </label>
        ))}
      </div>
    </details>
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
