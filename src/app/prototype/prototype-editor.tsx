"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type { Group } from "konva/lib/Group";
import {
  CARD_HEIGHT, CARD_TEXT, CARD_WIDTH, CROP_EDGES, EXPORT_SCALES, INITIAL_TRANSFORM,
  MAX_SCALE, MIN_SCALE, TEXT_FIELDS, makeImageLayer,
  type ExportScale, type ImageTransform, type TextSizes,
} from "./card-model";
import { CardPreview } from "./card-preview";
import { downloadCard, drawSamplePlayer, loadTransparentPng } from "./preview-files";

const fieldClass = "min-h-10 min-w-0 rounded-control border border-border bg-surface px-3 py-2";
const buttonClass = `${fieldClass} text-sm font-medium enabled:hover:border-primary disabled:opacity-50`;
const panelClass = "min-w-0 space-y-3 rounded-control border border-border bg-surface p-4";
const legendClass = "px-1 font-semibold";

export default function PrototypeEditor() {
  const sceneRef = useRef<Group>(null);
  const nextImageId = useRef(1);
  const releases = useRef(new Map<string, () => void>());
  const mounted = useRef(false);
  const [layers, setLayers] = useState(() => [
    makeImageLayer("sample-player", "Sample player", drawSamplePlayer()),
  ]);
  const [activeId, setActiveId] = useState("");
  const [frameOnTop, setFrameOnTop] = useState(true);
  const [sizes, setSizes] = useState<TextSizes>({
    rating: CARD_TEXT.rating.size,
    position: CARD_TEXT.position.size,
    name: CARD_TEXT.name.size,
    date: CARD_TEXT.date.size,
  });
  const [exportScale, setExportScale] = useState<ExportScale>(2);
  const [loadingImage, setLoadingImage] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [exportError, setExportError] = useState("");

  const activeIndex = layers.findIndex(({ id }) => id === activeId);
  const activeLayer = layers[activeIndex];
  const transform = activeLayer?.transform;

  useEffect(() => {
    mounted.current = true;
    const resources = releases.current;
    return () => {
      mounted.current = false;
      for (const release of resources.values()) release();
      resources.clear();
    };
  }, []);

  useEffect(() => {
    for (const [id, release] of releases.current) {
      if (layers.some((layer) => layer.id === id)) continue;
      release();
      releases.current.delete(id);
    }
  }, [layers]);

  async function uploadImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setLoadingImage(true);
    setUploadError("");
    try {
      const { image, release } = await loadTransparentPng(file);
      if (!mounted.current) {
        release();
        return;
      }
      const layer = makeImageLayer(`player-${nextImageId.current++}`, file.name, image);
      releases.current.set(layer.id, release);
      setLayers((previous) => [...previous, layer]);
      setActiveId(layer.id);
    } catch (error) {
      if (mounted.current) setUploadError(error instanceof Error ? error.message : "Could not open the PNG.");
    } finally {
      if (mounted.current) setLoadingImage(false);
    }
  }

  function updateTransform(id: string, changes: Partial<ImageTransform>) {
    setLayers((previous) => previous.map((layer) => layer.id === id ? {
      ...layer,
      transform: { ...layer.transform, ...changes },
    } : layer));
  }

  function moveLayer(direction: -1 | 1) {
    setLayers((previous) => {
      const index = previous.findIndex(({ id }) => id === activeId);
      const destination = index + direction;
      if (index < 0 || destination < 0 || destination >= previous.length) return previous;
      const reordered = [...previous];
      [reordered[index], reordered[destination]] = [reordered[destination], reordered[index]];
      return reordered;
    });
  }

  function removeLayer() {
    setActiveId((layers[activeIndex - 1] ?? layers[activeIndex + 1])?.id ?? "");
    setLayers((previous) => previous.filter(({ id }) => id !== activeId));
  }

  async function exportPng() {
    if (!sceneRef.current) return;
    setExporting(true);
    setExportError("");
    try {
      await downloadCard(sceneRef.current, exportScale, sizes);
    } catch {
      setExportError("Could not export the card as a PNG.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <CardPreview
        sceneRef={sceneRef}
        layers={layers}
        activeLayer={activeLayer}
        frameOnTop={frameOnTop}
        sizes={sizes}
        onSelect={setActiveId}
        onTransform={updateTransform}
      />
      <div className="min-w-0 space-y-4">
        <fieldset className={panelClass}>
          <legend className={legendClass}>Image layers</legend>
          <label className="grid gap-1 text-sm font-medium">
            Add transparent PNG
            <input
              type="file"
              accept="image/png,.png"
              disabled={loadingImage}
              onChange={uploadImage}
              aria-describedby={uploadError ? "png-limit png-error" : "png-limit"}
              className="w-full rounded-control border border-border text-sm file:mr-2 file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground disabled:opacity-50"
            />
          </label>
          <p id="png-limit" className="text-sm text-muted">Up to 10 MB per image.</p>
          {loadingImage && <p role="status" className="text-sm">Checking PNG…</p>}
          {uploadError && <p id="png-error" role="alert" className="text-sm text-destructive">{uploadError}</p>}

          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Active image
            <select className={fieldClass} value={activeId} onChange={(event) => setActiveId(event.target.value)}>
              <option value="">No image selected</option>
              {layers.slice().reverse().map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={activeIndex < 0 || activeIndex === layers.length - 1} onClick={() => moveLayer(1)}>Move forward</button>
            <button type="button" className={buttonClass} disabled={activeIndex <= 0} onClick={() => moveLayer(-1)}>Move backward</button>
            <button type="button" className={buttonClass} disabled={!activeLayer} onClick={removeLayer}>Remove image</button>
          </div>
          <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">
            Frame order
            <select className={fieldClass} value={frameOnTop ? "above" : "below"} onChange={(event) => setFrameOnTop(event.target.value === "above")}>
              <option value="above">Above images</option>
              <option value="below">Below images</option>
            </select>
          </label>
        </fieldset>

        <fieldset className={panelClass}>
          <legend className={legendClass}>Image transform</legend>
          {transform ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Slider label="Horizontal position" value={transform.x} min={-CARD_WIDTH} max={CARD_WIDTH * 2} unit=" px" onChange={(x) => updateTransform(activeId, { x })} />
                <Slider label="Vertical position" value={transform.y} min={-CARD_HEIGHT} max={CARD_HEIGHT * 2} unit=" px" onChange={(y) => updateTransform(activeId, { y })} />
                <Slider label="Scale" value={transform.scale * 100} min={MIN_SCALE * 100} max={MAX_SCALE * 100} unit="%" onChange={(scale) => updateTransform(activeId, { scale: scale / 100 })} />
                <Slider label="Rotation" value={transform.rotation} min={-180} max={180} unit="°" onChange={(rotation) => updateTransform(activeId, { rotation })} />
                {CROP_EDGES.map((edge) => (
                  <Slider
                    key={edge} label={`Crop ${edge}`} value={transform.crop[edge]} min={0} max={45} unit="%"
                    onChange={(value) => updateTransform(activeId, { crop: { ...transform.crop, [edge]: value } })}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={`${buttonClass} aria-pressed:border-primary aria-pressed:text-primary`} aria-pressed={transform.flipped} onClick={() => updateTransform(activeId, { flipped: !transform.flipped })}>Flip horizontally</button>
                <button type="button" className={buttonClass} onClick={() => updateTransform(activeId, INITIAL_TRANSFORM)}>Reset transforms</button>
              </div>
            </>
          ) : <p className="text-sm text-muted">Select an image to adjust its position, scale, rotation, or crop.</p>}
        </fieldset>

        <fieldset className={panelClass}>
          <legend className={legendClass}>Typography</legend>
          <div className="grid grid-cols-2 gap-3">
            {TEXT_FIELDS.map((field) => (
              <Slider
                key={field} label={`${CARD_TEXT[field].label} size`} value={sizes[field]}
                min={CARD_TEXT[field].min} max={CARD_TEXT[field].max} unit=" px"
                onChange={(value) => setSizes((previous) => ({ ...previous, [field]: value }))}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className={panelClass}>
          <legend className={legendClass}>PNG export</legend>
          <label className="grid gap-1 text-sm font-medium">
            Resolution
            <select className={fieldClass} value={exportScale} onChange={(event) => setExportScale(Number(event.target.value) as ExportScale)}>
              {EXPORT_SCALES.map((scale) => (
                <option key={scale} value={scale}>{scale}× · {CARD_WIDTH * scale} × {CARD_HEIGHT * scale} px</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="min-h-10 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            disabled={exporting}
            onClick={exportPng}
          >
            {exporting ? "Preparing PNG…" : "Download PNG"}
          </button>
          {exportError && <p role="alert" className="text-sm text-destructive">{exportError}</p>}
        </fieldset>
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, unit, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid min-w-0 gap-1 text-sm">
      <span>{label} <span aria-hidden="true" className="text-muted">{Math.round(value)}{unit}</span></span>
      <input
        type="range"
        className="h-7 w-full accent-primary"
        min={min}
        max={max}
        value={Math.round(value)}
        aria-valuetext={`${Math.round(value)}${unit}`}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </label>
  );
}
