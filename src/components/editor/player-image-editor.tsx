"use client";

import { Blend, Brush, Crop, Eraser, FlipHorizontal2, Hand, LoaderCircle, Maximize, Redo2, RotateCcw, ScissorsLineDashed, Undo2, WandSparkles, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { defaultBottomEffects, fullImageCrop, sameBottomEffects, type BottomCutGeometry, type BottomEffects, type ImageCrop, type PlayerImage } from "../../domain/cards/player-image.mts";
import { encodeImageMask, imageMaskMatches } from "../../domain/images/alpha-mask.mts";
import { removeBackground, type BackgroundRemovalStage } from "../../domain/images/background-removal.mts";
import { updateBottomPosition, withCutGeometry, type BottomEffect, type BottomEffectPosition } from "../../domain/images/bottom-effects.mts";
import type { BrushMode, BrushSettings } from "../../domain/images/brush-mask.mts";
import { getCropShape, sameCrop } from "../../domain/images/crop-geometry.mts";
import type { RuntimeImage } from "../../domain/images/editor-image-runtime.mts";
import type { ImageEditTarget } from "../../domain/images/image-edit-draft.mts";
import { CROP_EDGES, cropFromEdges, fitPlayerImage, getCropEdges, getImageBoundsOffset, getOriginalImagePosition,
  getVisibleImagePosition } from "../../domain/images/image-geometry.mts";
import { getImageVisibleBounds } from "../../domain/images/image-visible-bounds.mts";
import { useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { ControlTooltip } from "../ui/control-tooltip";
import { BottomEffectControls } from "./bottom-effect-controls";
import { useImageRuntime } from "./image-assets-provider";
import { ImageMaskPreview, type MaskPreviewSession } from "./image-mask-preview";
import { fieldButtonClass, textInputClass } from "./use-field-input";

type EditingMode = BrushMode | "crop" | "ai" | BottomEffect;

const tools: readonly { label: string; icon: typeof Brush; mode: EditingMode | "flip" }[] = [
  { label: "AI Background Removal", icon: WandSparkles, mode: "ai" },
  { label: "Crop", icon: Crop, mode: "crop" },
  { label: "Eraser", icon: Eraser, mode: "erase" },
  { label: "Restore Brush", icon: Brush, mode: "restore" },
  { label: "Bottom Cut", icon: ScissorsLineDashed, mode: "cut" },
  { label: "Bottom Fade", icon: Blend, mode: "fade" },
  { label: "Flip Horizontal", icon: FlipHorizontal2, mode: "flip" },
];

const zoomLevels = [1, 1.25, 1.5, 2, 3, 4] as const;
const toolbarButton = `${fieldButtonClass} ui-tooltip-anchor min-h-11`;
const originalFlip = { value: false, centered: false };

export function PlayerImageEditor({ layer, asset, close }: {
  layer: PlayerImage;
  asset: Extract<RuntimeImage, { status: "ready" }>;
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
  const [mode, setMode] = useState<EditingMode>("erase");
  const [flip, setFlip] = useState({ value: opened.layer.transform.flipped, centered: false });
  const [crop, setCrop] = useState(opened.layer.transform.crop);
  const [bottomEffects, setBottomEffects] = useState(opened.layer.bottomEffects ?? defaultBottomEffects);
  const [effectPreview, setEffectPreview] = useState<BottomEffects>();
  const [aiStage, setAiStage] = useState<BackgroundRemovalStage>();
  const [beforeAi, setBeforeAi] = useState(false);
  const [panning, setPanning] = useState(false);
  const [brush, setBrush] = useState<BrushSettings>({ size: 40, hardness: 80, opacity: 100 });
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const resetDialog = useRef<HTMLDialogElement>(null);
  const resetCancel = useRef<HTMLButtonElement>(null);
  const resetTrigger = useRef<HTMLButtonElement>(null);
  const pendingApply = useRef<AbortController | null>(null);
  const pendingInference = useRef<AbortController | null>(null);
  const zoom = zoomLevels[zoomIndex];
  const busy = !session || drawing || applying || Boolean(effectPreview || aiStage);
  const cropActive = mode === "crop";
  const aiActive = mode === "ai";
  const modelDownloadPercent = aiStage?.type === "downloading" && aiStage.total
    ? Math.floor(100 * aiStage.received / aiStage.total) : undefined;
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

  function trackGesture(active: boolean) {
    setDrawing(active);
    if (!active) refreshHistory();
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

  function flipImage() {
    if (!session || busy) return;
    const next = { value: !flip.value, centered: true };
    session.mask.recordEdit(() => setFlip(flip), () => setFlip(next));
    setFlip(next);
    refreshHistory();
  }

  function resetImageEdits() {
    if (!session || busy) return;
    if (!session.mask.ai && !session.mask.alpha.some(Boolean) && !flip.value &&
      sameCrop(crop, fullImageCrop) && sameBottomEffects(bottomEffects, defaultBottomEffects)) return;
    session.mask.resetAll(() => {
      setCrop(crop);
      setBottomEffects(bottomEffects);
      setFlip(flip);
    }, () => {
      setCrop(fullImageCrop);
      setBottomEffects(defaultBottomEffects);
      setFlip(originalFlip);
      setBeforeAi(false);
    });
    session.refresh();
    refreshHistory();
  }

  function flipEdit() {
    const previous = opened.layer.transform;
    if (flip.value === previous.flipped) return;
    const rendered = runtime.get(opened.layer.maskId ?? opened.layer.assetId);
    const template = store.selectors.template(store.getState());
    if (!flip.centered || rendered?.status !== "ready" || !template) return { flipped: flip.value };
    const bounds = getImageVisibleBounds(rendered.resource.image, rendered.dimensions, opened.layer);
    if (!bounds) return { flipped: flip.value };
    const base = fitPlayerImage(rendered.dimensions, template.layout.imageFit);
    const center = getVisibleImagePosition(previous, getImageBoundsOffset(bounds, base, previous.flipped));
    const anchor = getOriginalImagePosition({ ...previous, ...center }, getImageBoundsOffset(bounds, base, flip.value));
    return { ...anchor, flipped: flip.value };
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

  function previewCutGeometry(geometry?: BottomCutGeometry) {
    setEffectPreview(geometry ? withCutGeometry(bottomEffects, geometry) : undefined);
  }

  function commitCutGeometry(geometry: BottomCutGeometry) {
    changeBottomEffects(withCutGeometry(bottomEffects, geometry));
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
      const flipPatch = flipEdit();
      controller.signal.throwIfAborted();
      if (mask || cropChanged || effectsChanged || flipPatch) {
        runtime.applyImageEdits(opened.layer, opened.epoch, {
          crop: cropChanged ? crop : undefined, mask, bottomEffects: effectsChanged ? bottomEffects : undefined, flip: flipPatch,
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
    <dialog ref={dialog} aria-labelledby={`${id}-heading`} data-image-editor-layer={opened.layer.id}
      onClose={(event) => { if (event.target === event.currentTarget) close(); }}
      onCancel={(event) => { if (event.target === event.currentTarget) { event.preventDefault(); cancel(); } }}
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        if (event.defaultPrevented || event.altKey || event.ctrlKey === event.metaKey
          || target.closest("input") || target.closest("dialog") !== event.currentTarget) return;
        const key = event.key.toLowerCase();
        if (key !== "z" && key !== "y") return;
        event.preventDefault();
        editHistory(key === "y" || event.shiftKey ? "redo" : "undo");
      }}
      className="ui-dialog fixed inset-0 m-0 h-dvh w-dvw max-h-none max-w-none rounded-none border-0 p-0
        lg:m-auto lg:h-[min(48rem,calc(100dvh-2rem))] lg:w-[min(74rem,calc(100%-2rem))] lg:rounded-panel lg:border">
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-6">
          <div className="min-w-0">
            <h2 id={`${id}-heading`} ref={heading} tabIndex={-1} className="text-lg">Edit Player Image</h2>
            <p className="truncate text-sm text-muted" title={asset.name}>{asset.name}</p>
          </div>
          <button type="button" aria-label="Close image editor" className={toolbarButton}
            onClick={cancel}><X size={20} aria-hidden="true" /><ControlTooltip align="end">Close image editor</ControlTooltip></button>
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto_auto] overflow-hidden
          lg:grid-cols-[12rem_minmax(0,1fr)_14rem] lg:grid-rows-[minmax(0,1fr)]">
          <div className="flex min-h-0 min-w-0 flex-col lg:col-start-2 lg:row-start-1">
            {opened.layer.maskId && !opened.mask ? (
              <p role="alert" className="grid flex-1 place-content-center bg-background p-3 text-sm text-destructive">The saved image edits could not be loaded.</p>
            ) : (
              <ImageMaskPreview source={asset.resource.image} dimensions={asset.dimensions} initialMask={opened.mask} name={asset.name}
                showAi={!(aiActive && beforeAi)} flipped={flip.value}
                zoom={zoom} mode={panning ? "pan" : mode} brush={brush} crop={crop} cropActive={cropActive} onCropChange={changeCrop}
                bottomEffects={visibleEffects} activeEffect={activeEffect} onEffectPreview={previewBottomPosition} onEffectCommit={commitBottomPosition}
                onGeometryPreview={previewCutGeometry} onGeometryCommit={commitCutGeometry}
                interactive={Boolean(session) && !applying && !aiStage}
                onSession={setSession} onError={setError} onDrawing={trackGesture} />
            )}
          </div>
          <fieldset className="m-0 min-w-0 border-0 border-t border-border px-3 py-1.5 lg:col-start-1 lg:row-start-1 lg:overflow-y-auto lg:border-r lg:border-t-0 lg:p-3">
            <legend className="sr-only">Editing tools</legend>
            <div role="group" aria-label="Editing tool list" tabIndex={0}
              className="flex gap-1.5 overflow-x-auto focus-visible:-outline-offset-2 lg:grid lg:overflow-visible">
              {tools.map(({ label, icon: Icon, mode: tool }) => (
                <button key={label} type="button" disabled={busy}
                  aria-pressed={tool === "flip" ? flip.value : mode === tool}
                  title={label}
                  onClick={() => {
                    if (tool === "flip") flipImage();
                    else { setMode(tool); setBeforeAi(false); }
                  }}
                  className="ui-button min-h-11 shrink-0 justify-start gap-2 whitespace-nowrap px-2 text-xs aria-pressed:border-primary aria-pressed:bg-selection lg:whitespace-normal lg:text-left lg:text-sm">
                  <Icon size={17} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <section aria-labelledby={`${id}-settings`} tabIndex={0}
            className="grid h-[min(27dvh,14rem)] min-w-0 content-start gap-2 overflow-y-auto overscroll-contain border-t border-border p-3
              lg:col-start-3 lg:row-start-1 lg:h-auto lg:border-t-0 lg:border-l lg:p-4">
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
                  {aiStage.type === "downloading" ? "Downloading background removal model…"
                    : aiStage.type === "processing" ? "Removing background…"
                    : aiStage.downloadingRuntime ? "Downloading background removal runtime…" : "Initializing background removal…"}
                </p>
                {aiStage.type === "downloading" && <div className="flex items-center gap-2 text-xs text-muted">
                  <progress aria-label="Model download progress" className="min-w-0 flex-1 accent-primary"
                    max={100} value={modelDownloadPercent} />
                  {modelDownloadPercent !== undefined && <span aria-hidden="true">{modelDownloadPercent}%</span>}
                </div>}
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
              {getCropShape(crop) !== "rectangle" && (
                <p className="text-xs text-muted">Adjust or reset this crop to replace its saved shape with a rectangle.</p>
              )}
              <button type="button" className="ui-button justify-self-start gap-2" disabled={busy || sameCrop(crop, fullImageCrop)}
                onClick={() => changeCrop(fullImageCrop)}><RotateCcw size={16} aria-hidden="true" /> Reset Crop</button>
              <CropEdgeControls crop={crop} flipped={flip.value} disabled={busy} change={changeCrop} />
            </> : activeEffect ? (
              <BottomEffectControls key={activeEffect} effect={activeEffect} effects={visibleEffects} source={asset.dimensions}
                disabled={!session || applying} adjusting={drawing || Boolean(effectPreview)} flipped={flip.value} onDrawing={trackGesture}
                onChange={changeBottomEffects} onPreview={previewBottomPosition} onCommit={commitBottomPosition}
                onGeometryPreview={previewCutGeometry} onGeometryCommit={commitCutGeometry} />
            ) : <>
              <BrushControl label="Brush size" unit="px" min={1} max={300} value={brush.size} disabled={busy}
                change={(size) => setBrush({ ...brush, size })} />
              <BrushControl label="Hardness" unit="%" min={0} max={100} value={brush.hardness} disabled={busy}
                change={(hardness) => setBrush({ ...brush, hardness })} />
              <BrushControl label="Opacity" unit="%" min={1} max={100} value={brush.opacity} disabled={busy}
                change={(opacity) => setBrush({ ...brush, opacity })} />
              <button type="button" className="ui-button min-h-11 justify-self-start" disabled={busy}
                onClick={() => editHistory("reset")}><RotateCcw size={16} aria-hidden="true" /> Reset Brush Mask</button>
            </>}
          </section>
        </div>
        <footer className="shrink-0 border-t border-border bg-surface px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6">
          {error && <p role="alert" className="mb-2 wrap-anywhere text-xs text-destructive">{error}</p>}
          <div className="grid grid-cols-[auto_auto] items-center justify-between gap-y-2
            lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-x-4">
            <div role="group" aria-label="Preview zoom and navigation"
              className="col-span-2 flex items-center justify-center gap-1 border-b border-border pb-2
                lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:border-x lg:border-b-0 lg:px-4 lg:pb-0">
              <button type="button" aria-label="Zoom out" disabled={busy || zoomIndex === 0}
                className={toolbarButton} onClick={() => setZoomIndex((index) => index - 1)}>
                <ZoomOut size={17} aria-hidden="true" /><ControlTooltip above>Zoom out</ControlTooltip>
              </button>
              <output aria-label="Zoom percentage of fit size" className="min-w-12 text-center text-sm tabular-nums">{Math.round(zoom * 100)}%</output>
              <button type="button" aria-label="Zoom in" disabled={busy || zoomIndex === zoomLevels.length - 1}
                className={toolbarButton} onClick={() => setZoomIndex((index) => index + 1)}>
                <ZoomIn size={17} aria-hidden="true" /><ControlTooltip above>Zoom in</ControlTooltip>
              </button>
              <button type="button" aria-label="Pan preview" aria-pressed={panning} disabled={busy}
                className={`${toolbarButton} aria-pressed:border-primary aria-pressed:bg-selection`}
                onClick={() => setPanning(!panning)}>
                <Hand size={17} aria-hidden="true" /><ControlTooltip above>Pan preview</ControlTooltip>
              </button>
              <button type="button" aria-label="Fit to view" disabled={busy || zoomIndex === 0}
                className={toolbarButton} onClick={() => setZoomIndex(0)}>
                <Maximize size={17} aria-hidden="true" /><ControlTooltip above>Fit to view</ControlTooltip>
              </button>
            </div>
            <div role="group" aria-label="Image edit history" className="col-start-1 flex items-center gap-1 lg:row-start-1 lg:justify-self-start">
              <button type="button" aria-label="Undo image edit" className={toolbarButton}
                aria-keyshortcuts="Control+Z Meta+Z"
                disabled={busy || !localHistory.undo} onClick={() => editHistory("undo")}>
                <Undo2 size={17} aria-hidden="true" /><ControlTooltip above align="start">Undo image edit</ControlTooltip>
              </button>
              <button type="button" aria-label="Redo image edit" className={toolbarButton}
                aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y Meta+Y"
                disabled={busy || !localHistory.redo} onClick={() => editHistory("redo")}>
                <Redo2 size={17} aria-hidden="true" /><ControlTooltip above>Redo image edit</ControlTooltip>
              </button>
              <button ref={resetTrigger} type="button" aria-haspopup="dialog" disabled={busy}
                className="ui-button min-h-11 px-2 text-xs sm:px-3 sm:text-sm"
                onClick={() => {
                  const modal = resetDialog.current;
                  if (!modal || modal.open) return;
                  modal.returnValue = "";
                  modal.showModal();
                  resetCancel.current?.focus();
                }}>Reset All</button>
            </div>
            <div role="group" aria-label="Image edit actions"
              className="col-start-2 flex items-center gap-1 justify-self-end lg:col-start-3 lg:row-start-1">
              <button type="button" className="ui-button min-h-11 px-2 text-xs sm:px-3 sm:text-sm" onClick={cancel}>Cancel</button>
              <button type="button" className="ui-button ui-button-primary min-h-11 px-2 text-xs sm:px-3 sm:text-sm"
                disabled={busy} onClick={() => void apply()}>
                {applying ? "Applying…" : "Apply"}
              </button>
            </div>
          </div>
        </footer>
      </div>
      <dialog ref={resetDialog} aria-labelledby={`${id}-reset-title`} aria-describedby={`${id}-reset-detail`}
        className="ui-dialog w-[calc(100%-2rem)] max-w-sm p-5"
        onClose={(event) => {
          event.stopPropagation();
          if (event.currentTarget.returnValue === "reset") resetImageEdits();
          resetTrigger.current?.focus();
        }}>
        <h3 id={`${id}-reset-title`} className="text-lg">Reset all image edits?</h3>
        <p id={`${id}-reset-detail`} className="mt-2 text-sm text-muted">This removes the crop, masks, bottom effects, and horizontal flip. You can undo the reset before applying.</p>
        <form method="dialog" className="mt-4 flex justify-end gap-2">
          <button ref={resetCancel} value="cancel" className="ui-button min-h-11">Cancel</button>
          <button value="reset" className="ui-button ui-button-danger min-h-11">Reset Image</button>
        </form>
      </dialog>
    </dialog>
  );
}

function CropEdgeControls({ crop, flipped, disabled, change }: { crop: ImageCrop; flipped: boolean; disabled: boolean; change: (crop: ImageCrop) => void }) {
  const edges = getCropEdges(crop);
  return (
    <details className="text-xs">
      <summary className="cursor-pointer py-1">Trim edges (%)</summary>
      <div className="grid grid-cols-2 gap-2 py-1">
        {CROP_EDGES.map((edge) => {
          const sourceEdge = flipped && edge === "left" ? "right" : flipped && edge === "right" ? "left" : edge;
          return <label key={sourceEdge} className="grid gap-1 capitalize">
            {edge}
            <input key={edges[sourceEdge]} type="text" inputMode="decimal" className={`${textInputClass} px-1.5 tabular-nums`}
              defaultValue={edges[sourceEdge]} disabled={disabled}
              onBlur={(event) => {
                const input = event.currentTarget;
                if (input.value === edges[sourceEdge]) return;
                const next = cropFromEdges({ ...edges, [sourceEdge]: input.value });
                if (next) change(next);
                else input.value = edges[sourceEdge];
              }}
              onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
          </label>;
        })}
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
