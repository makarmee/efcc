import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { BottomCutGeometry, BottomEffects, ImageCrop } from "../../domain/cards/player-image.mts";
import { combineErasure, readAlphaMask, splitImageMask } from "../../domain/images/alpha-mask.mts";
import { bottomCutSvgPath, bottomMaskImage, getBottomCutArc, getEditableCutGeometry, type BottomEffect, type BottomEffectPosition } from "../../domain/images/bottom-effects.mts";
import { createBrushMask, MASK_TILE_SIDE, type BrushMode, type BrushSettings } from "../../domain/images/brush-mask.mts";
import { fitPlayerImage } from "../../domain/images/image-geometry.mts";
import { cropClipPath } from "../../domain/images/crop-geometry.mts";
import { BottomEffectGuides } from "./bottom-effect-guides";
import { BottomCutShapeOverlay } from "./bottom-cut-shape-overlay";
import { ImageCropOverlay } from "./image-crop-overlay";

export type MaskPreviewSession = { mask: ReturnType<typeof createBrushMask>; refresh: () => void };

export function ImageMaskPreview({ source, dimensions, initialMask, showAi, flipped, name, zoom, mode, brush, crop, cropActive, interactive, onSession,
  onDrawing, onError, onCropChange, bottomEffects, activeEffect, onEffectPreview, onEffectCommit, onGeometryPreview, onGeometryCommit }: {
  source: CanvasImageSource;
  dimensions: CardDimensions;
  initialMask?: Blob;
  showAi: boolean;
  flipped: boolean;
  name: string;
  zoom: number;
  mode: BrushMode | "pan" | "crop" | "ai" | BottomEffect;
  brush: BrushSettings;
  crop: ImageCrop;
  cropActive: boolean;
  interactive: boolean;
  onSession: (session: MaskPreviewSession | undefined) => void;
  onDrawing: (drawing: boolean) => void;
  onError: (message: string) => void;
  onCropChange: (crop: ImageCrop) => void;
  bottomEffects: BottomEffects;
  activeEffect?: BottomEffect;
  onEffectPreview: (control: BottomEffectPosition, value?: number) => void;
  onEffectCommit: (control: BottomEffectPosition, value: number) => void;
  onGeometryPreview: (geometry?: BottomCutGeometry) => void;
  onGeometryCommit: (geometry: BottomCutGeometry) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const cutClipId = useId();
  const cutArc = getBottomCutArc(bottomEffects.cut, dimensions);
  const cutGeometry = activeEffect === "cut" && bottomEffects.cut.enabled && getEditableCutGeometry(bottomEffects.cut, dimensions);
  const scroller = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const includeAi = useRef(showAi);
  const session = useRef<MaskPreviewSession>(null);
  const pointer = useRef<number | null>(null);
  const pan = useRef<{ id: number; x: number; y: number; left: number; top: number }>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const fitted = fitPlayerImage(dimensions, area);
  const scale = Math.min(1, 1024 / Math.max(dimensions.width, dimensions.height));
  const width = Math.max(1, Math.round(dimensions.width * scale));
  const height = Math.max(1, Math.round(dimensions.height * scale));
  const canDraw = interactive && (mode === "erase" || mode === "restore");

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setArea({ width: Math.max(0, width - 24), height: Math.max(0, height - 24) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    includeAi.current = showAi;
    session.current?.mask.invalidate();
    session.current?.refresh();
  }, [showAi]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    element.width = width;
    element.height = height;
    const preview = element.getContext("2d");
    const backing = document.createElement("canvas");
    backing.width = dimensions.width;
    backing.height = dimensions.height;
    const context = backing.getContext("2d");
    const tileCanvas = document.createElement("canvas");
    tileCanvas.width = tileCanvas.height = MASK_TILE_SIDE;
    const tileContext = tileCanvas.getContext("2d");
    const controller = new AbortController();
    let frame: number | undefined;

    async function open() {
      if (!context || !preview || !tileContext) throw new Error("Could not create the image editor canvas.");
      const planes = initialMask && await splitImageMask(initialMask);
      async function readPlane(blob?: Blob) {
        if (!blob) return;
        const alpha = new Uint8Array(dimensions.width * dimensions.height);
        await readAlphaMask(blob, dimensions, (bytes, offset) => alpha.set(bytes, offset), controller.signal);
        return alpha;
      }
      const initial = await readPlane(planes?.manual);
      const initialAi = await readPlane(planes?.ai);
      controller.signal.throwIfAborted();
      const mask = createBrushMask(dimensions, initial, initialAi);
      const pixels = tileContext.createImageData(MASK_TILE_SIDE, MASK_TILE_SIDE);
      if (!initial && !initialAi) context.drawImage(source, 0, 0, dimensions.width, dimensions.height);

      function draw() {
        frame = undefined;
        const ai = includeAi.current ? mask.ai : undefined;
        for (const tile of mask.takeDirty()) {
          for (let y = 0; y < tile.height; y++) {
            const start = (tile.y + y) * dimensions.width + tile.x;
            for (let x = 0; x < tile.width; x++) {
              const index = start + x;
              pixels.data[(y * MASK_TILE_SIDE + x) * 4 + 3] = ai ? combineErasure(mask.alpha[index], ai[index]) : mask.alpha[index];
            }
          }
          // Compose at source resolution so downsampling cannot mix colors from erased pixels into the preview.
          tileContext!.putImageData(pixels, 0, 0, 0, 0, tile.width, tile.height);
          tileContext!.globalCompositeOperation = "source-out";
          tileContext!.drawImage(source, tile.x, tile.y, tile.width, tile.height, 0, 0, tile.width, tile.height);
          context!.clearRect(tile.x, tile.y, tile.width, tile.height);
          context!.drawImage(tileCanvas, 0, 0, tile.width, tile.height, tile.x, tile.y, tile.width, tile.height);
        }
        preview!.clearRect(0, 0, width, height);
        preview!.drawImage(backing, 0, 0, width, height);
      }

      const editor = { mask, refresh() { if (frame === undefined) frame = requestAnimationFrame(draw); } };
      draw();
      session.current = editor;
      onSession(editor);
    }

    void open().catch((error: unknown) => {
      if (!controller.signal.aborted) onError(error instanceof Error ? error.message : "Could not open the image mask.");
    });
    return () => {
      controller.abort();
      if (frame !== undefined) cancelAnimationFrame(frame);
      session.current = null;
      pointer.current = null;
      pan.current = null;
      backing.width = backing.height = 0;
      tileCanvas.width = tileCanvas.height = 0;
      element.width = element.height = 0;
      onSession(undefined);
    };
  }, [source, dimensions, initialMask, width, height, onSession, onError]);

  function locate(event: { clientX: number; clientY: number }, rect: DOMRect) {
    const x = (flipped ? rect.right - event.clientX : event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const margin = brush.size;
    return {
      x: Math.max(-margin, Math.min(dimensions.width + margin, x * dimensions.width)),
      y: Math.max(-margin, Math.min(dimensions.height + margin, y * dimensions.height)),
    };
  }

  function showCursor(event: PointerEvent<HTMLDivElement>, rect: DOMRect) {
    if (!cursor.current) return;
    const x = flipped ? rect.right - event.clientX : event.clientX - rect.left;
    const y = event.clientY - rect.top;
    cursor.current.hidden = x < 0 || x > rect.width || y < 0 || y > rect.height;
    cursor.current.style.left = `${x}px`;
    cursor.current.style.top = `${y}px`;
  }

  function track(event: PointerEvent<HTMLDivElement>) {
    const drag = pan.current;
    if (drag?.id === event.pointerId && scroller.current) {
      scroller.current.scrollTo(drag.left + drag.x - event.clientX, drag.top + drag.y - event.clientY);
      return;
    }
    if (!canDraw || (pointer.current !== null && pointer.current !== event.pointerId)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    showCursor(event, rect);
    if (pointer.current !== event.pointerId || !session.current) return;
    const coalesced = event.nativeEvent.getCoalescedEvents?.();
    for (const sample of coalesced?.length ? coalesced : [event.nativeEvent]) session.current.mask.extend(locate(sample, rect));
    session.current.refresh();
  }

  function finish(event: PointerEvent<HTMLDivElement>, cancel = false) {
    if (pan.current?.id === event.pointerId) {
      pan.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      return;
    }
    if (pointer.current !== event.pointerId) return;
    if (!cancel) track(event);
    pointer.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    session.current?.mask.finish(cancel);
    session.current?.refresh();
    if (cursor.current && (cancel || event.pointerType === "touch")) cursor.current.hidden = true;
    onDrawing(false);
  }

  return (
    <div ref={viewport} className="asset-checkerboard relative min-h-0 min-w-0 flex-1 bg-background">
      <div ref={scroller} role="region" aria-label="Image preview" tabIndex={zoom > 1 ? 0 : undefined}
        className="absolute inset-0 overflow-auto overscroll-contain focus-visible:-outline-offset-2">
        <div className="grid min-h-full w-max min-w-full place-items-center p-3">
          <div tabIndex={-1} style={{ width: fitted.width * zoom, height: fitted.height * zoom, scale: flipped ? "-1 1" : undefined }}
              className={`relative select-none ${canDraw ? "touch-none cursor-none" : mode === "pan" ? "cursor-grab active:cursor-grabbing" : ""}`}
              onPointerDown={(event) => {
                const editor = session.current;
                if (!interactive || !editor || !event.isPrimary || event.button !== 0 || pointer.current !== null || pan.current) return;
                if (mode === "pan") {
                  const view = scroller.current;
                  if (!view || event.pointerType === "touch") return;
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  pan.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop };
                  return;
                }
                if (mode !== "erase" && mode !== "restore") return;
                const rect = event.currentTarget.getBoundingClientRect();
                if (!rect.width || !rect.height) return;
                event.preventDefault();
                event.currentTarget.focus({ preventScroll: true });
                event.currentTarget.setPointerCapture(event.pointerId);
                pointer.current = event.pointerId;
                editor.mask.begin(locate(event, rect), mode, brush);
                editor.refresh();
                showCursor(event, rect);
                onDrawing(true);
              }}
              onPointerMove={track} onPointerUp={(event) => finish(event)}
              onPointerCancel={(event) => finish(event, true)} onLostPointerCapture={(event) => finish(event, true)}
              onPointerLeave={() => { if (cursor.current) cursor.current.hidden = true; }}>
            {cutArc && <svg aria-hidden="true" className="absolute size-0">
              <defs><clipPath id={cutClipId} clipPathUnits="objectBoundingBox"><path d={bottomCutSvgPath(cutArc, true)} /></clipPath></defs>
            </svg>}
            <div className="pointer-events-none size-full" style={{ clipPath: cutArc ? `url("#${cutClipId}")` : undefined }}>
              <canvas ref={canvas} role="img" aria-label={`Player image preview, ${name}`} width={width} height={height}
                className="block size-full max-w-none"
                style={{ clipPath: cropActive ? undefined : cropClipPath(crop), maskImage: bottomMaskImage(bottomEffects, Boolean(cutArc)) }} />
            </div>
            {cropActive && <ImageCropOverlay crop={crop} dimensions={dimensions} flipped={flipped} interactive={interactive && mode === "crop"}
              onDrawing={onDrawing} onChange={onCropChange} />}
            {cutGeometry ? <BottomCutShapeOverlay geometry={cutGeometry} arc={cutArc} source={dimensions} flipped={flipped}
              interactive={interactive && mode === "cut"} onDrawing={onDrawing}
              onPreview={onGeometryPreview} onCommit={onGeometryCommit} />
              : activeEffect && bottomEffects[activeEffect].enabled &&
              <BottomEffectGuides effect={activeEffect} effects={bottomEffects}
                interactive={interactive && mode === activeEffect} onDrawing={onDrawing}
                onPreview={onEffectPreview} onCommit={onEffectCommit} />}
            {canDraw && <span ref={cursor} hidden aria-hidden="true"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-white shadow-[0_0_0_1px_black]"
              style={{ width: `${brush.size / dimensions.width * 100}%`, height: `${brush.size / dimensions.height * 100}%` }} />}
          </div>
        </div>
      </div>
    </div>
  );
}
