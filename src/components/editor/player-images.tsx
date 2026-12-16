import { ArrowDown, ArrowUp, Check, SquarePen, Trash2, Upload } from "lucide-react";
import { useId, useState, useSyncExternalStore } from "react";
import type { PlayerImage } from "../../domain/cards/player-image.mts";
import { PLAYER_IMAGE_MIME_TYPES } from "../../domain/images/player-image-file.mts";
import { useEditorStore } from "../../stores/editor-store-provider.mts";
import { ControlTooltip } from "../ui/control-tooltip";
import { useImageAsset, useImageRuntime } from "./image-assets-provider";
import { ImageTransformControls } from "./image-transform-controls";
import { PlayerImageThumbnail } from "./player-image-thumbnail";
import { fieldButtonClass } from "./use-field-input";

const acceptedImages = [...PLAYER_IMAGE_MIME_TYPES, ".png", ".jpeg", ".jpg", ".webp"].join(",");

export function PlayerImages({ onEdit }: { onEdit: (id: string, trigger: HTMLButtonElement) => void }) {
  const id = useId();
  const runtime = useImageRuntime();
  const upload = useSyncExternalStore(runtime.subscribeUpload, runtime.uploadState, runtime.uploadState);
  const images = useEditorStore((state, select) => select.images(state));
  const active = useEditorStore((state, select) => select.activeImage(state));
  const limits = useEditorStore((state, select) => select.imageLimits(state));
  const template = useEditorStore((state, select) => select.template(state));
  const [dragging, setDragging] = useState(false);
  const full = limits?.max != null && images.length >= limits.max;
  const disabled = upload.busy || full || !template;
  const max = limits?.max;

  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid min-w-0 gap-2">
        <p className="text-sm font-medium" id={`${id}-count`}>{max == null ? `${images.length} image layers` : `${images.length} of ${max} image layers`}</p>
        <label className={`relative grid min-h-20 cursor-pointer place-items-center gap-1.5 rounded-control border border-dashed px-3 py-4 text-center
          focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary
          ${dragging ? "border-primary bg-selection" : "border-control bg-secondary"} ${disabled ? "cursor-default opacity-60" : "hover:border-primary"}`}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes("Files")) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = disabled ? "none" : "copy";
            setDragging(!disabled);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void runtime.upload(Array.from(event.dataTransfer.files));
          }}>
          <input type="file" accept={acceptedImages} multiple={max !== 1} disabled={disabled} className="sr-only"
            aria-label="Upload player images" aria-describedby={`${id}-count ${id}-upload-help`}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              void runtime.upload(files);
            }} />
          <Upload aria-hidden="true" size={18} className="text-primary" />
          <span className="text-sm font-semibold">{upload.busy ? "Checking images…" : "Choose or drop images"}</span>
          <span id={`${id}-upload-help`} className="max-w-[28ch] text-xs font-normal text-muted">
            {full ? "Remove a layer before adding another image." : !template ? "Choose a template first." : "Still PNG, JPEG, or WebP · Up to 10 MB each"}
          </span>
        </label>
        <div role="status" className="text-xs text-muted empty:hidden">
          {upload.busy ? "Checking image format and size in your browser." : upload.added > 0 ? `Added ${upload.added} ${upload.added === 1 ? "layer" : "layers"}.` : ""}
        </div>
        {upload.errors.length > 0 && (
          <ul role="alert" className="max-h-44 space-y-1 overflow-auto rounded-control border border-destructive/45 px-2.5 py-2 text-xs text-destructive">
            {upload.errors.map((error, index) => <li key={index} className="wrap-anywhere">{error}</li>)}
          </ul>
        )}
      </div>
      {images.length > 0 && (
        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-1.5 text-sm">Image layers</legend>
          <p className="text-xs text-muted">Front to back</p>
          {images.toReversed().map((layer, index) => (
            <ImageLayerRow key={layer.id} layer={layer} name={`${id}-layer`} order={index}
              atFront={index === 0} atBack={index === images.length - 1} selected={active?.id === layer.id} onEdit={onEdit} />
          ))}
        </fieldset>
      )}
      {active && <ImageTransformControls key={active.id} layer={active} />}
    </div>
  );
}

function ImageLayerRow({ layer, name, order, atFront, atBack, selected, onEdit }: {
  layer: PlayerImage; name: string; order: number; atFront: boolean; atBack: boolean; selected: boolean;
  onEdit: (id: string, trigger: HTMLButtonElement) => void;
}) {
  const asset = useImageAsset(layer.assetId);
  const renderAsset = useImageAsset(layer.maskId ?? layer.assetId);
  const runtime = useImageRuntime();
  const { selectImage, removeImageLayer, moveImageBackward, moveImageForward } = useEditorStore((state) => state.actions);
  const label = asset?.name ?? `Image layer ${order + 1}`;
  return (
    <div data-image-layer={layer.id} className={`grid min-w-0 gap-1.5 rounded-panel border p-1.5 ${selected ? "border-primary bg-selection" : "border-border bg-background"}`}>
      <label className="relative block min-w-0 cursor-pointer">
        <input name={name} type="radio" className="peer sr-only" checked={selected} aria-label={`Select ${label}, layer ${order + 1}`}
          onChange={() => selectImage(layer.id)} />
        <span className="flex min-h-12 min-w-0 items-center gap-2 rounded-control peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-primary">
          <PlayerImageThumbnail assetId={layer.maskId ?? layer.assetId} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium" title={label}>{label}</span>
            {renderAsset?.status !== "ready" && <span className="block text-xs text-muted">{renderAsset?.status === "loading" ? "Loading" : "Image unavailable"}</span>}
          </span>
          {selected && <Check aria-hidden="true" size={16} className="mr-1 shrink-0 text-primary" />}
        </span>
      </label>
      {renderAsset?.status === "error" && (
        <div className="grid gap-1 px-1 text-xs">
          <p role="status" className="text-destructive">{renderAsset.message}</p>
          <button type="button" className="ui-button justify-self-start px-2 text-xs"
            onClick={() => runtime.retry(layer.maskId ?? layer.assetId)}>Retry preview</button>
        </div>
      )}
      <div className="flex justify-end gap-1">
        <button type="button" aria-label={`Edit ${label}, layer ${order + 1}`} aria-haspopup="dialog"
          disabled={asset?.status !== "ready"} className={`${fieldButtonClass} ui-tooltip-anchor`}
          onClick={(event) => onEdit(layer.id, event.currentTarget)}>
          <SquarePen aria-hidden="true" size={16} />
          <ControlTooltip align="end" above>Edit image</ControlTooltip>
        </button>
        <button type="button" aria-label={`Move ${label} forward`} disabled={atFront}
          className={`${fieldButtonClass} ui-tooltip-anchor`} onClick={() => moveImageForward(layer.id)}>
          <ArrowUp aria-hidden="true" size={16} />
          <ControlTooltip align="end" above>Move forward</ControlTooltip>
        </button>
        <button type="button" aria-label={`Move ${label} backward`} disabled={atBack}
          className={`${fieldButtonClass} ui-tooltip-anchor`} onClick={() => moveImageBackward(layer.id)}>
          <ArrowDown aria-hidden="true" size={16} />
          <ControlTooltip align="end" above>Move backward</ControlTooltip>
        </button>
        <button type="button" aria-label={`Remove ${label}`}
          className={`${fieldButtonClass} ui-tooltip-anchor enabled:hover:border-destructive enabled:hover:text-destructive`}
          onClick={(event) => {
            const panel = event.currentTarget.closest("fieldset")?.parentElement;
            removeImageLayer(layer.id);
            requestAnimationFrame(() => {
              const target = panel?.querySelector<HTMLInputElement>('input[type="radio"]:checked')
                ?? panel?.querySelector<HTMLInputElement>('input[type="file"]:enabled');
              target?.focus();
            });
          }}>
          <Trash2 aria-hidden="true" size={16} />
          <ControlTooltip align="end" above>Remove layer</ControlTooltip>
        </button>
      </div>
    </div>
  );
}
