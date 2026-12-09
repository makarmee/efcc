import { CircleAlert } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { TemplateCatalog } from "../../domain/cards/catalog.mts";
import { formatCardDate } from "../../domain/cards/player.mts";
import type { TypographySettings } from "../../domain/cards/template.mts";
import type { EditorStoreState } from "../../stores/editor-store.mts";
import { useEditorStore } from "../../stores/editor-store-provider.mts";
import { getConfirmedResolution, getSelectionTargetName, TEXT_FIELD_LABELS } from "./card-configuration-model.mts";
import { useImageAsset } from "./image-assets-provider";
import { PlayerImageThumbnail } from "./player-image-thumbnail";

type Pending = NonNullable<EditorStoreState["ui"]["pendingTransition"]>;
const secondary = "min-h-11 rounded-control border border-muted/60 px-4 text-sm font-semibold hover:bg-background";
const primary = "min-h-11 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground enabled:hover:brightness-110 disabled:opacity-45";

export function SelectionConflictDialog({ catalog }: { catalog: TemplateCatalog }) {
  const id = useId();
  const modal = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement>(null);
  const staleClose = useRef<HTMLButtonElement>(null);
  const pending = useEditorStore((state) => state.ui.pendingTransition);
  const cancelTransition = useEditorStore((state) => state.actions.cancelTransition);
  const pendingId = pending?.id;

  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    if (pendingId === undefined) {
      if (dialog.open) staleClose.current?.focus();
      return;
    }
    if (!dialog.open) {
      const active = document.activeElement;
      opener.current = active instanceof HTMLElement && active.closest("[data-card-configuration]") ? active : null;
      dialog.showModal();
    }
    title.current?.focus();
  }, [pendingId]);

  function cancel() {
    if (pendingId !== undefined) cancelTransition(pendingId);
    modal.current?.close();
  }

  function restoreFocus() {
    const original = opener.current;
    const fallback = document.querySelector<HTMLElement>("[data-card-configuration] input:checked, [role=tab][aria-selected=true]");
    (original?.isConnected && original.getClientRects().length ? original : fallback)?.focus();
    opener.current = null;
  }

  return (
    <dialog ref={modal} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
      className="m-auto w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-xl border border-border/60 bg-surface p-0 text-foreground shadow-xl backdrop:bg-zinc-950/60"
      onKeyDown={wrapTabFocus} onClose={restoreFocus} onCancel={(event) => { event.preventDefault(); cancel(); }}>
      <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
        <header className="shrink-0 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          <h2 id={`${id}-title`} ref={title} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <CircleAlert aria-hidden="true" size={19} className="shrink-0 text-primary" />
            {pending ? "Resolve selection conflicts" : "Selection request expired"}
          </h2>
          <p id={`${id}-description`} className="mt-2 text-sm leading-relaxed text-muted">
            {pending ? <>Switch to <strong className="font-semibold text-foreground">{getSelectionTargetName(catalog, pending.change) ?? "the requested selection"}</strong> after reviewing the changes below.</>
              : "This request is no longer pending. The current project has been kept. Close this dialog and request the selection again."}
          </p>
        </header>
        {pending ? <ConflictForm key={pending.id} pending={pending} cancel={cancel} close={() => modal.current?.close()} />
          : <footer className="flex justify-end border-t border-border/40 px-4 py-3 sm:px-6">
            <button ref={staleClose} type="button" className={secondary} onClick={cancel}>Close</button>
          </footer>}
      </div>
    </dialog>
  );
}

function wrapTabFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;
  const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("input:not(:disabled), button:not(:disabled)"));
  const first = controls[0];
  const last = controls[controls.length - 1];
  const current = document.activeElement;
  if (event.shiftKey && (current === first || !controls.some((control) => control === current))) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && current === last) {
    event.preventDefault();
    first?.focus();
  }
}

function ConflictForm({ pending, cancel, close }: {
  pending: Pending;
  cancel: () => void;
  close: () => void;
}) {
  const images = useEditorStore((state, select) => select.images(state));
  const resolveTransition = useEditorStore((state) => state.actions.resolveTransition);
  const [removeImageIds, setRemoveImageIds] = useState<string[]>([]);
  const [clearDate, setClearDate] = useState(false);
  const [resetFontSizes, setResetFontSizes] = useState<(keyof TypographySettings)[]>([]);
  const [error, setError] = useState("");
  const imageLimit = pending.conflicts.find((item) => item.code === "image-limit");
  const dateConflict = pending.conflicts.find((item) => item.code === "date-not-applicable");
  const fonts = pending.conflicts.filter((item) => "field" in item);
  const resolution = getConfirmedResolution(pending.conflicts, images, {
    removeImageIds, resetFontSizes, ...(clearDate ? { clearDate: true } : {}),
  });

  return (
    <form className="flex min-h-0 flex-col" onSubmit={(event) => {
      event.preventDefault();
      if (!resolution) return;
      const result = resolveTransition(pending.id, resolution);
      if (result.status === "applied" || result.status === "noop") close();
      else if (result.status === "invalid-input") setError(result.issues.map(({ message }) => message).join(" "));
      else if (result.status === "transition-conflict") setError(result.conflicts.map(({ message }) => message).join(" "));
      else setError(result.message);
    }}>
      <div className="overflow-y-auto overscroll-contain border-y border-border/40 bg-background px-4 py-4 sm:px-6">
        <div className="grid gap-5">
          {imageLimit && <fieldset className="min-w-0">
            <legend className="text-sm font-semibold">Player images</legend>
            <p className="mt-1 text-sm text-muted">
              The target allows {imageLimit.maximum} {imageLimit.maximum === 1 ? "image layer" : "image layers"}. Choose the layers to remove from the card.
            </p>
            <div className="mt-2 grid gap-1.5">
              {images.map(({ id, assetId }, index) => (
                <ImageResolutionOption key={id} layerId={id} assetId={assetId} order={index}
                  checked={removeImageIds.includes(id)}
                  toggle={() => setRemoveImageIds((previous) => toggleChoice(previous, id))} />
              ))}
            </div>
            <p role="status" className="mt-2 text-xs font-medium text-muted tabular-nums">
              {images.length - removeImageIds.length} will remain · {imageLimit.maximum} allowed
            </p>
          </fieldset>}
          {dateConflict && <fieldset className="min-w-0">
            <legend className="text-sm font-semibold">Card date</legend>
            <p className="mt-1 mb-2 text-sm text-muted">The requested card type does not use a date.</p>
            <ResolutionOption label={`Clear ${formatCardDate(dateConflict.date)}`} checked={clearDate}
              toggle={() => setClearDate((previous) => !previous)} />
          </fieldset>}
          {fonts.length > 0 && <fieldset className="grid min-w-0 gap-2">
            <legend className="mb-2 text-sm font-semibold">Font sizes</legend>
            {fonts.map((item) => (
              <ResolutionOption key={item.field}
                label={`${TEXT_FIELD_LABELS[item.field]} · ${item.code === "font-size-out-of-range" ? "Use template default" : "Remove custom size"}`}
                detail={`Current: ${item.size} px · ${item.code === "font-size-out-of-range"
                  ? `Allowed: ${item.min}–${item.max} px` : "The target does not use this field"}`}
                checked={resetFontSizes.includes(item.field)}
                toggle={() => setResetFontSizes((previous) => toggleChoice(previous, item.field))} />
            ))}
          </fieldset>}
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      </div>
      <footer className="flex shrink-0 flex-wrap justify-end gap-2 px-4 py-3 sm:px-6">
        <button type="button" onClick={cancel} className={secondary}>Cancel</button>
        <button type="submit" disabled={!resolution} className={primary}>Apply changes</button>
      </footer>
    </form>
  );
}

function ImageResolutionOption({ layerId, assetId, order, checked, toggle }: {
  layerId: string; assetId: string; order: number; checked: boolean; toggle: () => void;
}) {
  const asset = useImageAsset(assetId);
  return <ResolutionOption label={asset ? `Remove ${asset.name}` : `Remove layer ${order + 1}`}
    detail={asset ? `Layer ${order + 1} · Back to front` : layerId} checked={checked} toggle={toggle}
    thumbnail={<PlayerImageThumbnail assetId={assetId} />} />;
}

function ResolutionOption({ label, detail, checked, toggle, thumbnail }: {
  label: string;
  detail?: string;
  checked: boolean;
  toggle: () => void;
  thumbnail?: ReactNode;
}) {
  const id = useId();

  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-control border border-border/55 bg-surface px-3 py-2 text-sm">
      <input type="checkbox" checked={checked} onChange={toggle} aria-labelledby={id} aria-describedby={detail ? `${id}-detail` : undefined}
        className="mt-0.5 size-4 shrink-0 accent-primary" />
      {thumbnail}
      <span className="min-w-0">
        <span id={id} className="block font-medium">{label}</span>
        {detail && <span id={`${id}-detail`} className="mt-0.5 block break-words text-xs text-muted">{detail}</span>}
      </span>
    </label>
  );
}

function toggleChoice<Value>(values: Value[], value: Value): Value[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}
