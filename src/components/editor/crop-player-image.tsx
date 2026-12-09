import { useEffect, useId, useRef, useState } from "react";
import type { PlayerImage } from "../../domain/cards/player-image.mts";
import type { ImageResource } from "../../domain/images/browser-png.mts";
import type { RuntimeImage } from "../../domain/images/editor-image-runtime.mts";
import { CROP_EDGES, cropFromEdges, fitPlayerImage, getCropEdges, type CropEdges } from "../../domain/images/image-geometry.mts";
import { useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { textInputClass } from "./use-field-input";

const secondary = "min-h-11 rounded-control border border-muted/65 bg-surface px-3 text-sm font-medium hover:border-primary";

export function CropPlayerImage({ layer, asset, close }: {
  layer: PlayerImage;
  asset: RuntimeImage & { status: "ready"; resource: ImageResource };
  close: () => void;
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const [snapshot] = useState(() => ({ layer, selection: store.getState().project.selection, epoch: store.getProjectEpoch() }));
  const [initialEdges] = useState(() => getCropEdges(layer.transform.crop));
  const [edges, setEdges] = useState(initialEdges);
  const [preview, setPreview] = useState(layer.transform.crop);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dimensions = fitPlayerImage(asset.dimensions, { width: 560, height: 400 });
  const unchanged = CROP_EDGES.every((edge) => edges[edge] === initialEdges[edge]);
  const crop = unchanged ? snapshot.layer.transform.crop : cropFromEdges(edges);

  useEffect(() => {
    dialog.current?.showModal();
    heading.current?.focus();
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    context.clearRect(0, 0, element.width, element.height);
    context.drawImage(asset.resource.image, 0, 0, element.width, element.height);
  }, [asset.resource, dimensions.width, dimensions.height]);

  function edit(next: CropEdges) {
    setEdges(next);
    const crop = cropFromEdges(next);
    if (crop) setPreview(crop);
    setError("");
  }

  return (
    <dialog ref={dialog} aria-labelledby={`${id}-heading`} onClose={close}
      className="m-auto w-[calc(100%-1.5rem)] max-w-xl overflow-hidden rounded-xl border border-border/60 bg-surface p-0 text-foreground shadow-xl backdrop:bg-zinc-950/60">
      <form className="flex max-h-[calc(100dvh-1.5rem)] flex-col" onSubmit={(event) => {
        event.preventDefault();
        if (!crop) return;
        const { project, actions } = store.getState();
        if (snapshot.epoch !== store.getProjectEpoch() || project.selection !== snapshot.selection
          || project.images.find(({ id }) => id === snapshot.layer.id) !== snapshot.layer) {
          setError("The layer changed while cropping. Close this dialog and open Crop again.");
          return;
        }
        const result = actions.setImageCrop(layer.id, crop);
        if (result.status === "applied" || result.status === "noop") dialog.current?.close();
        else setError("The editor could not apply this crop.");
      }}>
        <header className="shrink-0 px-4 pt-4 pb-3 sm:px-6">
          <h2 id={`${id}-heading`} ref={heading} tabIndex={-1} className="text-lg font-semibold">Crop image</h2>
          <p className="mt-1 break-words text-sm text-muted">{asset.name}</p>
        </header>
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain border-y border-border/50 px-4 py-4 sm:px-6">
          <div role="img" aria-label="Crop rectangle over the original unflipped image"
            className="asset-checkerboard relative mx-auto h-auto max-h-72 max-w-full overflow-hidden rounded-control border border-border/55 bg-background"
            style={{ width: Math.min(dimensions.width, 288 * asset.dimensions.width / asset.dimensions.height),
              aspectRatio: `${asset.dimensions.width} / ${asset.dimensions.height}` }}>
            <canvas ref={canvas} width={Math.max(1, Math.round(dimensions.width))} height={Math.max(1, Math.round(dimensions.height))}
              className="absolute inset-0 size-full" />
            <div className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_100vmax_#0008]"
              style={{ left: `${preview.x * 100}%`, top: `${preview.y * 100}%`, width: `${preview.width * 100}%`, height: `${preview.height * 100}%` }} />
          </div>
          <p id={`${id}-help`} className="text-sm text-muted">Enter the percentage to trim from each edge of the original image.</p>
          <fieldset className="grid min-w-0 grid-cols-2 gap-2.5">
            <legend className="sr-only">Crop edges</legend>
            {CROP_EDGES.map((edge) => (
              <label key={edge} className="grid min-w-0 gap-1 text-sm font-medium">
                <span className="capitalize">{edge} (%)</span>
                <input className={textInputClass} type="text" inputMode="decimal" value={edges[edge]}
                  aria-invalid={!crop} aria-describedby={`${id}-help${!crop ? ` ${id}-invalid` : ""}`}
                  onChange={(event) => edit({ ...edges, [edge]: event.target.value })} />
              </label>
            ))}
          </fieldset>
          {!crop && <p id={`${id}-invalid`} role="status" className="text-sm text-destructive">Use nonnegative percentages. Opposite edges must add up to less than 100%.</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 px-4 py-3 sm:px-6">
          <button type="button" className={secondary} onClick={() => edit({ left: "0", top: "0", right: "0", bottom: "0" })}>Reset crop</button>
          <button type="button" className={secondary} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" disabled={!crop}
            className="min-h-11 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground enabled:hover:brightness-110 disabled:opacity-45">
            Apply crop
          </button>
        </footer>
      </form>
    </dialog>
  );
}
