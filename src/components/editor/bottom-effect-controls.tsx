import { Circle, Ellipse, Minus, RotateCcw } from "lucide-react";
import { useId, useRef, useState, type PointerEvent } from "react";
import { bottomCutShapes, defaultBottomEffects, sameBottomEffects, type BottomEffects } from "../../domain/cards/player-image.mts";
import { bottomPositionLabels, getBottomPosition, getBottomPositionRange, type BottomEffect, type BottomEffectPosition } from "../../domain/images/bottom-effects.mts";
import { ControlTooltip } from "../ui/control-tooltip";
import { fieldButtonClass } from "./use-field-input";

const cutOptions = {
  straight: { label: "Straight Cut", icon: Minus },
  circle: { label: "Circular Cut", icon: Circle },
  ellipse: { label: "Elliptical Cut", icon: Ellipse },
};

export function BottomEffectControls({ effect, effects, disabled, adjusting, onChange, onPreview, onCommit }: {
  effect: BottomEffect;
  effects: BottomEffects;
  disabled: boolean;
  adjusting: boolean;
  onChange: (effects: BottomEffects) => void;
  onPreview: (control: BottomEffectPosition, value?: number) => void;
  onCommit: (control: BottomEffectPosition, value: number) => void;
}) {
  const { enabled } = effects[effect];
  const label = effect === "cut" ? "Bottom Cut" : "Bottom Fade";
  const shape = effects.cut.shape ?? "straight";
  const positions: BottomEffectPosition[] = effect === "cut" ? shape === "straight" ? ["cut"] : ["cut", "curvature"] : ["start", "end"];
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
            onClick={() => onChange({ ...effects, cut: { ...effects.cut, shape: option } })}>
            <Icon size={18} aria-hidden="true" />
            <ControlTooltip above>{label}</ControlTooltip>
          </button>;
        })}
      </div>}
      {positions.map((control) => (
        <PositionControl key={control} control={control} effects={effects} disabled={disabled || !enabled} adjusting={adjusting}
          onPreview={(value) => onPreview(control, value)} onCommit={(value) => onCommit(control, value)} />
      ))}
      <button type="button" className="ui-button justify-self-start gap-2"
        disabled={disabled || adjusting || sameBottomEffects(effects, reset)} onClick={() => onChange(reset)}>
        <RotateCcw size={16} aria-hidden="true" /> Reset {label}
      </button>
    </>
  );
}

function PositionControl({ control, effects, disabled, adjusting, onPreview, onCommit }: {
  control: BottomEffectPosition;
  effects: BottomEffects;
  disabled: boolean;
  adjusting: boolean;
  onPreview: (value?: number) => void;
  onCommit: (value: number) => void;
}) {
  const id = useId();
  const pointer = useRef<number | null>(null);
  const [input, setInput] = useState<string>();
  const { min, max } = getBottomPositionRange(effects, control);
  const percent = (position: number) => Number((position * 100).toFixed(1));
  const value = percent(getBottomPosition(effects, control));
  const label = bottomPositionLabels[control];

  function finish(event: PointerEvent<HTMLInputElement>, cancelled = false) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    if (cancelled) onPreview();
    else onCommit(event.currentTarget.valueAsNumber / 100);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_4rem] items-center gap-x-2">
      <label htmlFor={id} className="col-span-2 text-xs font-medium">{label} (%)</label>
      <input id={id} type="range" min={percent(min)} max={percent(max)} step={0.1} value={value}
        disabled={disabled || (adjusting && pointer.current === null)} className="w-full min-w-0 touch-none accent-primary"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || pointer.current !== null) return;
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={(event) => finish(event)}
        onPointerCancel={(event) => finish(event, true)}
        onLostPointerCapture={(event) => finish(event, true)}
        onChange={(event) => {
          const position = event.currentTarget.valueAsNumber / 100;
          if (pointer.current === null) onCommit(position);
          else onPreview(position);
        }} />
      <input type="number" inputMode="decimal" aria-label={`${label}, percent`} min={percent(min)} max={percent(max)} step={0.1}
        value={input ?? value} disabled={disabled || adjusting} className="ui-field px-1.5 tabular-nums"
        onChange={(event) => setInput(event.currentTarget.value)}
        onBlur={(event) => {
          if (input !== undefined) onCommit(event.currentTarget.valueAsNumber / 100);
          setInput(undefined);
        }}
        onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
    </div>
  );
}
