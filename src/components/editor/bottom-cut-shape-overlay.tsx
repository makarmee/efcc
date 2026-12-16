import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { BottomCutGeometry } from "../../domain/cards/player-image.mts";
import { bottomCutSvgPath, getCutRadii, updateCutGeometry, type BottomCutArc } from "../../domain/images/bottom-effects.mts";

const handles = [
  { x: -1, y: 0, label: "left" }, { x: 1, y: 0, label: "right" },
  { x: 0, y: -1, label: "top" }, { x: 0, y: 1, label: "bottom" },
] as const;
type Handle = (typeof handles)[number];
const position = (pixels: number, length: number) => `${100 * Math.max(0, Math.min(1, pixels / length))}%`;
const movePosition = (pixels: number, length: number) => `clamp(18px, ${position(pixels, length)}, calc(100% - 18px))`;

export function BottomCutShapeOverlay({ geometry, arc, source, flipped, interactive, onDrawing, onPreview, onCommit }: {
  geometry: BottomCutGeometry;
  arc?: BottomCutArc;
  source: CardDimensions;
  flipped: boolean;
  interactive: boolean;
  onDrawing: (active: boolean) => void;
  onPreview: (geometry?: BottomCutGeometry) => void;
  onCommit: (geometry: BottomCutGeometry) => void;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; geometry: BottomCutGeometry; handle?: Handle }>(null);
  const radii = getCutRadii(geometry);

  function adjust(initial: BottomCutGeometry, x: number, y: number, handle?: Handle) {
    if (!handle) {
      return updateCutGeometry(updateCutGeometry(initial, "x", initial.x + x, source), "y", initial.y + y, source);
    }
    const distance = handle.x * x + handle.y * y;
    if (initial.kind === "circle") return updateCutGeometry(initial, "radius", initial.radius + distance, source);
    const axis = handle.x ? "width" : "height";
    return updateCutGeometry(initial, axis, initial[axis] + 2 * distance, source);
  }

  function start(event: PointerEvent<HTMLButtonElement>, handle?: Handle) {
    if (!event.isPrimary || event.button !== 0 || drag.current || !interactive) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, geometry, handle };
    onDrawing(true);
  }

  function locate(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    const rect = overlay.current?.getBoundingClientRect();
    if (current?.id !== event.pointerId || !rect?.width || !rect.height) return;
    return adjust(current.geometry, (event.clientX - current.x) * source.width / rect.width * (flipped ? -1 : 1),
      (event.clientY - current.y) * source.height / rect.height, current.handle);
  }

  function finish(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    const next = cancelled ? undefined : locate(event);
    drag.current = null;
    if (next && next !== current.geometry) onCommit(next);
    else onPreview();
    onDrawing(false);
  }

  function control(handle?: Handle) {
    return {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => start(event, handle),
      onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
        const next = locate(event);
        if (next) onPreview(next === drag.current?.geometry ? undefined : next);
      },
      onPointerUp: (event: PointerEvent<HTMLButtonElement>) => finish(event),
      onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => finish(event, true),
      onLostPointerCapture: (event: PointerEvent<HTMLButtonElement>) => finish(event, true),
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey || drag.current) return;
        const step = event.shiftKey ? 10 : 1;
        const x = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const y = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        if (!x && !y) return;
        event.preventDefault();
        const next = adjust(geometry, x * (flipped ? -1 : 1), y, handle);
        if (next !== geometry) onCommit(next);
      },
    };
  }

  const handleClass = "pointer-events-auto absolute grid size-7 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-control";
  return (
    <div ref={overlay} className="pointer-events-none absolute inset-0">
      <svg aria-hidden="true" viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-hidden">
        <ellipse cx={geometry.x / source.width} cy={geometry.y / source.height} rx={radii.x / source.width} ry={radii.y / source.height}
          fill="none" stroke="white" strokeOpacity={0.75} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        {arc && <path d={bottomCutSvgPath(arc)} fill="none" stroke="white" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
      </svg>
      {interactive && <>
        <button type="button" aria-label="Move cut shape" className={`${handleClass} cursor-move`}
          style={{ left: movePosition(geometry.x, source.width), top: movePosition(geometry.y, source.height) }} {...control()}>
          <span aria-hidden="true" className="size-3 rounded-full border border-black bg-white" />
        </button>
        {handles.map(handle => (
          <button key={handle.label} type="button" aria-label={`Resize cut shape from ${flipped && handle.x ? (handle.x < 0 ? "right" : "left") : handle.label}`}
            className={`${handleClass} ${handle.x ? "cursor-ew-resize" : "cursor-ns-resize"}`}
            style={{ left: position(geometry.x + handle.x * radii.x, source.width), top: position(geometry.y + handle.y * radii.y, source.height) }}
            {...control(handle)}>
            <span aria-hidden="true" className="size-3 rounded-sm border border-black bg-white shadow-sm" />
          </button>
        ))}
      </>}
    </div>
  );
}
