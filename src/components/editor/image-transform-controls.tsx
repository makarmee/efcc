import { Crop, FlipHorizontal2, RotateCcw } from "lucide-react";
import { useId, useRef, useState } from "react";
import { createDefaultImageTransform, type ImageTransform, type PlayerImage } from "../../domain/cards/player-image.mts";
import { parseTransformNumber } from "../../domain/images/image-geometry.mts";
import type { HistoryGroup } from "../../stores/editor-history.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { CropPlayerImage } from "./crop-player-image";
import { useImageAsset } from "./image-assets-provider";
import { fieldButtonClass, textInputClass, useFieldInput } from "./use-field-input";
import { ControlTooltip } from "../ui/control-tooltip";

const actionClass = "ui-button gap-1.5";
const fields = [
  { field: "x", label: "Position X", units: "Logical pixels" },
  { field: "y", label: "Position Y", units: "Logical pixels" },
  { field: "scale", label: "Scale", units: "Multiplier" },
  { field: "rotation", label: "Rotation", units: "Clockwise degrees" },
] as const;

export function ImageTransformControls({ layer }: { layer: PlayerImage }) {
  const template = useEditorStore((state, select) => select.template(state));
  const { updateImageTransform, setImageCrop, resetImageTransform } = useEditorStore((state) => state.actions);
  const asset = useImageAsset(layer.maskId ?? layer.assetId);
  const trigger = useRef<HTMLButtonElement>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const defaults = template && createDefaultImageTransform(template.dimensions, template.layout.imageAnchor);

  return (
    <div className="grid min-w-0 gap-3 border-t border-border/50 pt-4">
      <div>
        <h4 className="text-sm">Transformations</h4>
        <p className="truncate text-xs text-muted" title={asset?.name}>{asset?.name ?? "Selected layer"}</p>
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-3">
        {fields.map(({ field, label, units }) => (
          <TransformNumber key={field} id={layer.id} field={field} label={label} units={units} resetTo={defaults?.[field]} />
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <button type="button" aria-pressed={layer.transform.flipped}
          className={`${actionClass} aria-pressed:border-primary aria-pressed:bg-selection aria-pressed:text-primary`}
          onClick={() => updateImageTransform(layer.id, { flipped: !layer.transform.flipped })}>
          <FlipHorizontal2 aria-hidden="true" size={16} className="shrink-0" /> Flip horizontal
        </button>
        <button type="button" aria-label="Reset flip" disabled={!layer.transform.flipped} className={`${fieldButtonClass} ui-tooltip-anchor`}
          onClick={() => updateImageTransform(layer.id, { flipped: false })}>
          <RotateCcw aria-hidden="true" size={16} />
          <ControlTooltip align="end" above>Reset flip</ControlTooltip>
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button ref={trigger} type="button" aria-haspopup="dialog" disabled={asset?.status !== "ready"} className={actionClass}
          onClick={() => setCropOpen(true)}>
          <Crop aria-hidden="true" size={16} className="shrink-0" /> Crop image
        </button>
        <button type="button" className={actionClass}
          onClick={() => setImageCrop(layer.id, { x: 0, y: 0, width: 1, height: 1 })}>Reset crop</button>
      </div>
      <button type="button" disabled={!defaults} className={actionClass}
        onClick={() => resetImageTransform(layer.id)}>Reset image transformations</button>
      {cropOpen && asset?.status === "ready" && <CropPlayerImage layer={layer} asset={asset} close={() => {
        setCropOpen(false);
        trigger.current?.focus();
      }} />}
    </div>
  );
}

function TransformNumber({ id, field, label, units, resetTo }: {
  id: string;
  field: keyof Pick<ImageTransform, "x" | "y" | "scale" | "rotation">;
  label: string;
  units: string;
  resetTo?: number;
}) {
  const inputId = useId();
  const store = useEditorStoreApi();
  const value = useEditorStore((state, select) => select.activeImage(state)?.transform[field]);
  const { active, keep, bindText, commit } = useFieldInput();
  const feedback = field === "scale" ? "Enter a scale greater than zero." : "Enter a finite number.";

  function change(input: string, key?: HistoryGroup) {
    const parsed = parseTransformNumber(input);
    if (parsed === undefined) {
      keep(input, feedback);
      return;
    }
    const result = store.getState().actions.updateImageTransform(id, { [field]: parsed }, key);
    if ((result.status === "applied" || result.status === "noop") && input !== String(parsed)) {
      keep(input);
    } else {
      commit(input, result);
    }
  }

  return (
    <div className="grid min-w-0 content-start gap-1">
      <label htmlFor={inputId} className="text-sm font-medium">{label}</label>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-1">
        <input id={inputId} type="text" inputMode="decimal" value={active?.value ?? value ?? ""}
          aria-invalid={Boolean(active?.error)} aria-describedby={`${inputId}-units${active?.error ? ` ${inputId}-error` : ""}`}
          className={`${textInputClass} px-2 tabular-nums`} {...bindText(change)} />
        <button type="button" aria-label={`Reset ${label}`} disabled={resetTo === undefined}
          className={`${fieldButtonClass} ui-tooltip-anchor`}
          onClick={() => { if (resetTo !== undefined) change(String(resetTo)); }}>
          <RotateCcw aria-hidden="true" size={16} />
          <ControlTooltip align="end" above>{`Reset ${label}`}</ControlTooltip>
        </button>
      </div>
      <p id={`${inputId}-units`} className="text-xs text-muted">{units}</p>
      {active?.error && <p id={`${inputId}-error`} role="alert" className="text-xs text-destructive">{active.error}</p>}
    </div>
  );
}
