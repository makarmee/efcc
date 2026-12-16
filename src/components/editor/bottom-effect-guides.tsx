import { useRef, type PointerEvent } from "react";
import type { BottomEffects } from "../../domain/cards/player-image.mts";
import { bottomCutSvgPath, bottomPositionLabels, getBottomPosition, getBottomPositionRange, type BottomCutArc, type BottomEffect, type BottomEffectPosition } from "../../domain/images/bottom-effects.mts";

export function BottomEffectGuides({ effect, effects, arc, interactive, onPreview, onCommit }: {
  effect: BottomEffect;
  effects: BottomEffects;
  arc?: BottomCutArc;
  interactive: boolean;
  onPreview: (control: BottomEffectPosition, value?: number) => void;
  onCommit: (control: BottomEffectPosition, value: number) => void;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  const active = useRef<{ id: number; control: BottomEffectPosition; y: number; value: number }>(null);
  const positions: BottomEffectPosition[] = effect === "cut" ? ["cut"] : ["start", "end"];

  function start(event: PointerEvent<HTMLButtonElement>, control: BottomEffectPosition, value: number) {
    const bounds = overlay.current?.getBoundingClientRect();
    if (!interactive || active.current || !event.isPrimary || event.button !== 0 || !bounds?.height) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    active.current = { id: event.pointerId, control, y: (event.clientY - bounds.top) / bounds.height, value };
  }

  function locate(event: PointerEvent<HTMLButtonElement>) {
    const bounds = overlay.current?.getBoundingClientRect();
    const gesture = active.current;
    if (!bounds?.height || gesture?.id !== event.pointerId) return;
    return gesture.value + (event.clientY - bounds.top) / bounds.height - gesture.y;
  }

  function finish(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const gesture = active.current;
    if (gesture?.id !== event.pointerId) return;
    const position = cancelled ? undefined : locate(event);
    active.current = null;
    if (position === undefined) onPreview(gesture.control);
    else onCommit(gesture.control, position);
  }

  return (
    <div ref={overlay} className="pointer-events-none absolute inset-0">
      {arc && <svg aria-hidden="true" viewBox="0 0 1 1" preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible drop-shadow-[0_1px_1px_black]">
        <path d={bottomCutSvgPath(arc)} fill="none" stroke="white" strokeWidth={2} strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke" />
      </svg>}
      {positions.map((control) => {
        const position = getBottomPosition(effects, control);
        const { min, max } = getBottomPositionRange(effects, control);
        const startGuide = control === "start";
        const endGuide = control === "end";
        return (
          <div key={control} className="absolute inset-x-0" style={{ top: `${position * 100}%` }}>
            {!arc && <span aria-hidden="true" className="absolute inset-x-0 border-t-2 border-dashed border-white drop-shadow-[0_1px_1px_black]" />}
            {interactive && <button type="button" role="slider" aria-label={`${bottomPositionLabels[control]} guideline`}
              aria-orientation="vertical" aria-valuemin={min * 100} aria-valuemax={max * 100}
              aria-valuenow={Number((position * 100).toFixed(1))} aria-valuetext={`${Number((position * 100).toFixed(1))}% of image height`}
              className={`pointer-events-auto absolute grid h-8 -translate-y-1/2 touch-none cursor-ns-resize items-center rounded-control
                ${startGuide ? "left-0 w-1/2 justify-items-start" : endGuide ? "right-0 w-1/2 justify-items-end" : "inset-x-0 justify-items-center"}`}
              onPointerDown={(event) => start(event, control, position)}
              onPointerMove={(event) => {
                const next = locate(event);
                if (next !== undefined) onPreview(control, next);
              }}
              onPointerUp={(event) => finish(event)} onPointerCancel={(event) => finish(event, true)}
              onLostPointerCapture={(event) => finish(event, true)}
              onKeyDown={(event) => {
                if (event.altKey || event.ctrlKey || event.metaKey || active.current) return;
                const step = event.shiftKey ? 0.05 : 0.01;
                const next = { ArrowUp: position - step, ArrowDown: position + step, Home: min, End: max }[event.key];
                if (next === undefined) return;
                event.preventDefault();
                onCommit(control, next);
              }}>
              <span aria-hidden="true" className="mx-1 h-3 w-5 rounded-sm border border-black bg-white shadow-sm" />
            </button>}
          </div>
        );
      })}
    </div>
  );
}
