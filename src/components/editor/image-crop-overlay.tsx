import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { ImageCrop } from "../../domain/cards/player-image.mts";
import { adjustCrop, getCropShape, type CropHandle } from "../../domain/images/crop-geometry.mts";

const handles = [
  { x: -1, y: -1, name: "top left", cursor: "cursor-nwse-resize" },
  { x: 1, y: -1, name: "top right", cursor: "cursor-nesw-resize" },
  { x: -1, y: 1, name: "bottom left", cursor: "cursor-nesw-resize" },
  { x: 1, y: 1, name: "bottom right", cursor: "cursor-nwse-resize" },
] as const;

export function ImageCropOverlay({ crop, dimensions, interactive, onDrawing, onChange }: {
  crop: ImageCrop;
  dimensions: CardDimensions;
  interactive: boolean;
  onDrawing: (active: boolean) => void;
  onChange: (crop: ImageCrop) => void;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; crop: ImageCrop; x: number; y: number; handle?: CropHandle }>(null);
  const frame = useRef<number>(undefined);
  const latest = useRef<ImageCrop>(null);
  const [draft, setDraft] = useState<ImageCrop>();
  const { x, y, width, height } = draft ?? crop;
  const rounded = getCropShape(crop) !== "rectangle";
  const hole = rounded
    ? `M ${x} ${y + height / 2} a ${width / 2} ${height / 2} 0 1 0 ${width} 0 a ${width / 2} ${height / 2} 0 1 0 ${-width} 0 Z`
    : `M ${x} ${y} h ${width} v ${height} h ${-width} Z`;

  useEffect(() => () => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
  }, []);

  function start(event: PointerEvent<HTMLButtonElement>, handle?: CropHandle) {
    const element = overlay.current;
    if (!element || !interactive || !event.isPrimary || event.button !== 0 || drag.current) return;
    const { width, height, left, top } = element.getBoundingClientRect();
    if (!width || !height) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    element.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, crop, x: (event.clientX - left) / width, y: (event.clientY - top) / height, handle };
    onDrawing(true);
  }

  function adjusted(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    const { width, height, left, top } = event.currentTarget.getBoundingClientRect();
    if (!width || !height) return;
    return adjustCrop(current.crop, dimensions, {
      x: (event.clientX - left) / width - current.x,
      y: (event.clientY - top) / height - current.y,
    }, current.handle);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const next = adjusted(event);
    if (!next) return;
    latest.current = next;
    if (frame.current === undefined) frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      setDraft(latest.current ?? undefined);
    });
  }

  function finish(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    if (drag.current?.id !== event.pointerId) return;
    const next = cancelled ? undefined : adjusted(event);
    drag.current = null;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    latest.current = null;
    setDraft(undefined);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    onDrawing(false);
    if (next) onChange(next);
  }

  function nudge(event: KeyboardEvent<HTMLButtonElement>, handle?: CropHandle) {
    if (!interactive || drag.current || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? 10 : 2;
    const x = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
    const y = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
    if (!x && !y) return;
    event.preventDefault();
    onChange(adjustCrop(crop, dimensions, { x: x / dimensions.width, y: y / dimensions.height }, handle));
  }

  return (
    <div ref={overlay} className="pointer-events-none absolute inset-0"
      onPointerMove={move} onPointerUp={(event) => finish(event)}
      onPointerCancel={(event) => finish(event, true)} onLostPointerCapture={(event) => finish(event, true)}>
      <svg aria-hidden="true" viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d={`M 0 0 H 1 V 1 H 0 Z ${hole}`} fill="black" fillOpacity={0.6} fillRule="evenodd" />
        {rounded && <rect x={x} y={y} width={width} height={height} fill="none" stroke="white"
          strokeOpacity={0.6} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />}
        <path d={hole} fill="none" stroke="white" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      </svg>
      {interactive && <>
        <button type="button" aria-label="Move crop with arrow keys"
          className={`pointer-events-auto absolute touch-none cursor-move focus-visible:outline-primary ${rounded ? "rounded-[50%]" : ""}`}
          style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` }}
          onPointerDown={(event) => start(event)} onKeyDown={(event) => nudge(event)} />
        {handles.map((handle) => (
          <button key={handle.name} type="button" aria-label={`Resize crop from ${handle.name} with arrow keys`}
            className={`pointer-events-auto absolute grid size-7 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-control ${handle.cursor}`}
            style={{ left: `${(x + (handle.x > 0 ? width : 0)) * 100}%`, top: `${(y + (handle.y > 0 ? height : 0)) * 100}%` }}
            onPointerDown={(event) => start(event, handle)} onKeyDown={(event) => nudge(event, handle)}>
            <span aria-hidden="true" className="size-3 rounded-sm border border-black bg-white shadow-sm" />
          </button>
        ))}
      </>}
    </div>
  );
}
