import { RotateCcw } from "lucide-react";
import { useId } from "react";
import type { ImageTransform, PlayerImage } from "../../domain/cards/player-image.mts";
import { displayTransformInteger, fitPlayerImage, getImageBoundsOffset, getOriginalImagePosition,
  getVisibleImagePosition, parseTransformInteger } from "../../domain/images/image-geometry.mts";
import { getImageVisibleBounds } from "../../domain/images/image-visible-bounds.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { useImageAsset } from "./image-assets-provider";
import { textInputClass, useFieldInput } from "./use-field-input";

const fields = [
  { field: "x", label: "Position X", unit: "px", units: "Logical pixels" },
  { field: "y", label: "Position Y", unit: "px", units: "Logical pixels" },
  { field: "scale", label: "Scale", unit: "%", units: "Percent" },
  { field: "rotation", label: "Rotation", unit: "°", units: "Clockwise degrees" },
] as const;

export function ImageTransformControls({ layer }: { layer: PlayerImage }) {
  const template = useEditorStore((state, select) => select.template(state));
  const resetImageTransform = useEditorStore((state) => state.actions.resetImageTransform);
  const asset = useImageAsset(layer.assetId);
  const renderAsset = useImageAsset(layer.maskId ?? layer.assetId);
  const bounds = renderAsset?.status === "ready" && getImageVisibleBounds(renderAsset.resource.image, renderAsset.dimensions, layer);
  const base = template && renderAsset?.status === "ready" ? fitPlayerImage(renderAsset.dimensions, template.layout.imageFit) : undefined;
  const offset = bounds && base ? getImageBoundsOffset(bounds, base, layer.transform.flipped) : { x: 0, y: 0 };

  return (
    <div className="grid w-full min-w-0 gap-3 border-t border-border/50 pt-4">
      <div className="min-w-0">
        <h4 className="text-sm">Transformations</h4>
        <p className="truncate text-xs text-muted" title={asset?.name}>{asset?.name ?? "Selected layer"}</p>
      </div>
      {renderAsset?.status === "ready" && !bounds && <p className="text-xs text-muted">This image is fully transparent.</p>}
      <div className="grid min-w-0 grid-cols-2 gap-2">
        {fields.map((field) => (
          <TransformNumber key={field.field} layer={layer} {...field} offset={offset} />
        ))}
      </div>
      <button type="button" disabled={!template} className="ui-button w-full min-w-0 gap-1.5" onClick={() => resetImageTransform(layer.id)}>
        <RotateCcw aria-hidden="true" size={16} /> Reset Transformation
      </button>
    </div>
  );
}

function TransformNumber({ layer, field, label, unit, units, offset }: {
  layer: PlayerImage;
  field: keyof Pick<ImageTransform, "x" | "y" | "scale" | "rotation">;
  label: string;
  unit: string;
  units: string;
  offset: { x: number; y: number };
}) {
  const inputId = useId();
  const store = useEditorStoreApi();
  const transform = layer.transform;
  const value = displayTransformInteger(field, { ...transform, ...getVisibleImagePosition(transform, offset) }[field]);
  const { active, keep, clear, commit } = useFieldInput();
  const feedback = field === "scale" ? "Enter a whole percentage greater than zero." : "Enter a whole number.";

  function change(input: string) {
    if (!active) return;
    const parsed = parseTransformInteger(input);
    if (parsed === undefined || (field === "scale" && parsed <= 0)) {
      keep(String(value), feedback);
      return;
    }
    const { project, actions } = store.getState();
    const current = project.images.find(({ id }) => id === layer.id)?.transform;
    if (!current) return;
    const pose = { ...current, ...getVisibleImagePosition(current, offset) };
    if (parsed === displayTransformInteger(field, pose[field])) {
      clear();
      return;
    }
    const next = { ...pose, [field]: field === "scale" ? parsed / 100 : parsed };
    const anchor = getOriginalImagePosition(next, offset);
    const result = actions.updateImageTransform(layer.id, {
      x: field === "y" ? current.x : anchor.x,
      y: field === "x" ? current.y : anchor.y,
      scale: next.scale, rotation: next.rotation,
    });
    commit(input, result);
  }

  return (
    <div className="grid min-w-0 content-start gap-1">
      <label htmlFor={inputId} className="text-sm font-medium">{label}</label>
      <div className="relative min-w-0">
        <input id={inputId} type="text" inputMode={field === "scale" ? "numeric" : "text"} value={active?.value ?? value}
          aria-invalid={Boolean(active?.error)} aria-describedby={`${inputId}-units${active?.error ? ` ${inputId}-error` : ""}`}
          className={`${textInputClass} w-full min-w-0 ps-2 pe-7 tabular-nums`}
          onChange={(event) => {
            const input = event.currentTarget.value.trim();
            if (/^[+-]?\d*$/.test(input)) keep(input);
          }}
          onBlur={(event) => change(event.currentTarget.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur(); }} />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-2 flex items-center text-xs text-muted">{unit}</span>
        <span id={`${inputId}-units`} className="sr-only">{units}</span>
      </div>
      {active?.error && <p id={`${inputId}-error`} role="alert" className="wrap-anywhere text-xs text-destructive">{active.error}</p>}
    </div>
  );
}
