import { Circle, Ellipse, Minus, RotateCcw } from "lucide-react";
import { useId, useRef, useState, type PointerEvent } from "react";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import { bottomCutShapes, defaultBottomEffects, sameBottomEffects, type BottomCutGeometry, type BottomEffects } from "../../domain/cards/player-image.mts";
import {
  bottomPositionLabels, changeCutShape, getBottomPosition, getBottomPositionRange, getCutGeometryControl,
  getEditableCutGeometry, updateCutGeometry, type BottomEffect, type BottomEffectPosition, type CutGeometryControl,
} from "../../domain/images/bottom-effects.mts";
import { ControlTooltip } from "../ui/control-tooltip";
import { fieldButtonClass } from "./use-field-input";

const cutOptions = {
  straight: { label: "Straight Cut", icon: Minus },
  circle: { label: "Circular Cut", icon: Circle },
  ellipse: { label: "Elliptical Cut", icon: Ellipse },
};
const geometryLabels = { x: "Horizontal position", y: "Vertical position", radius: "Radius", width: "Width", height: "Height" };

export function BottomEffectControls({ effect, effects, source, disabled, adjusting, flipped, onChange, onPreview, onCommit, onDrawing,
  onGeometryPreview, onGeometryCommit }: {
  effect: BottomEffect;
  effects: BottomEffects;
  source: CardDimensions;
  disabled: boolean;
  adjusting: boolean;
  flipped: boolean;
  onChange: (effects: BottomEffects) => void;
  onDrawing: (active: boolean) => void;
  onPreview: (control: BottomEffectPosition, value?: number) => void;
  onCommit: (control: BottomEffectPosition, value: number) => void;
  onGeometryPreview: (geometry?: BottomCutGeometry) => void;
  onGeometryCommit: (geometry: BottomCutGeometry) => void;
}) {
  const { enabled } = effects[effect];
  const label = effect === "cut" ? "Bottom Cut" : "Bottom Fade";
  const shape = effects.cut.shape ?? "straight";
  const geometry = effect === "cut" ? getEditableCutGeometry(effects.cut, source) : undefined;
  const positions: BottomEffectPosition[] = effect === "fade" ? ["start", "end"] : geometry ? [] : ["cut"];
  const geometryFields: CutGeometryControl[] = geometry?.kind === "circle" ? ["radius", "x", "y"] : ["width", "height", "x", "y"];
  const reset = { ...effects, [effect]: defaultBottomEffects[effect] };
  return (
    <>
      <label className="flex min-h-8 items-center gap-2 text-sm">
        <input type="checkbox" checked={enabled} disabled={disabled || adjusting} className="size-4 accent-primary"
          onChange={(event) => onChange({ ...effects, [effect]: { ...effects[effect], enabled: event.currentTarget.checked } })} />
        Enable {label}
      </label>
      {effect === "cut" && <div role="group" aria-label="Bottom cut shape" className="flex flex-wrap gap-1">
        {bottomCutShapes.map((option) => {
          const { label, icon: Icon } = cutOptions[option];
          return <button key={option} type="button" aria-label={label} aria-pressed={shape === option} disabled={disabled || adjusting || !enabled}
            className={`${fieldButtonClass} ui-tooltip-anchor aria-pressed:border-primary aria-pressed:bg-selection`}
            onClick={() => onChange(changeCutShape(effects, option, source))}>
            <Icon size={18} aria-hidden="true" />
            <ControlTooltip above>{label}</ControlTooltip>
          </button>;
        })}
      </div>}
      {positions.map((control) => {
        const { min, max } = getBottomPositionRange(effects, control);
        const percent = (value: number) => Number((value * 100).toFixed(1));
        return <PositionControl key={control} label={bottomPositionLabels[control]} unit="%" min={percent(min)} max={percent(max)}
          value={percent(getBottomPosition(effects, control))} step={0.1} disabled={disabled || !enabled} adjusting={adjusting} onDrawing={onDrawing}
          onPreview={(value) => onPreview(control, value === undefined ? undefined : value / 100)}
          onCommit={(value) => onCommit(control, value / 100)} />;
      })}
      {geometry && geometryFields.map((field) => {
        const { min, max, value } = getCutGeometryControl(geometry, field, source);
        const displayX = (position: number) => field === "x" && flipped ? source.width - position : position;
        return <PositionControl key={field} label={geometryLabels[field]} unit="px" min={min} max={max}
          value={Math.round(displayX(value))} step={1} disabled={disabled || !enabled} adjusting={adjusting} onDrawing={onDrawing}
          onPreview={(position) => {
            const next = position === undefined ? undefined : updateCutGeometry(geometry, field, displayX(position), source);
            if (adjusting || next !== geometry) onGeometryPreview(next);
          }}
          onCommit={(position) => {
            const next = updateCutGeometry(geometry, field, displayX(position), source);
            if (adjusting || next !== geometry) onGeometryCommit(next);
          }} />;
      })}
      <button type="button" className="ui-button justify-self-start gap-2"
        disabled={disabled || adjusting || sameBottomEffects(effects, reset)} onClick={() => onChange(reset)}>
        <RotateCcw size={16} aria-hidden="true" /> Reset {label}
      </button>
    </>
  );
}

function PositionControl({ label, unit, min, max, value, step, disabled, adjusting, onDrawing, onPreview, onCommit }: {
  label: string;
  unit: "%" | "px";
  min: number; max: number; value: number; step: number;
  disabled: boolean;
  adjusting: boolean;
  onDrawing: (active: boolean) => void;
  onPreview: (value?: number) => void;
  onCommit: (value: number) => void;
}) {
  const id = useId();
  const pointer = useRef<number | null>(null);
  const [hasActivePointer, setHasActivePointer] = useState(false);
  const [input, setInput] = useState<string>();

  function finish(event: PointerEvent<HTMLInputElement>, cancelled = false) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    setHasActivePointer(false);
    if (cancelled) onPreview();
    else onCommit(event.currentTarget.valueAsNumber);
    onDrawing(false);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_4rem] items-center gap-x-2">
      <label htmlFor={id} className="col-span-2 text-xs font-medium">{label} ({unit})</label>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        disabled={disabled || (adjusting && !hasActivePointer)} className="w-full min-w-0 touch-none accent-primary"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || pointer.current !== null) return;
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          setHasActivePointer(true);
          onDrawing(true);
        }}
        onPointerUp={(event) => finish(event)}
        onPointerCancel={(event) => finish(event, true)}
        onLostPointerCapture={(event) => finish(event, true)}
        onChange={(event) => {
          const position = event.currentTarget.valueAsNumber;
          if (pointer.current === null) onCommit(position);
          else onPreview(position);
        }} />
      <input type="number" inputMode="decimal" aria-label={`${label}, ${unit === "%" ? "percent" : "pixels"}`} min={min} max={max} step={step}
        value={input ?? value} disabled={disabled || adjusting} className="ui-field px-1.5 tabular-nums"
        onChange={(event) => setInput(event.currentTarget.value)}
        onBlur={(event) => {
          if (input !== undefined && Number.isFinite(event.currentTarget.valueAsNumber)) onCommit(event.currentTarget.valueAsNumber);
          setInput(undefined);
        }}
        onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
    </div>
  );
}
