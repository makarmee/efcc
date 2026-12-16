import { CalendarDays, Check, CircleAlert } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { CARD_TYPE_RULES } from "../../domain/cards/card-rules.mts";
import type { SelectionChange } from "../../domain/cards/editor-state.mts";
import { listCardTypes } from "../../domain/cards/registry.mts";
import { useEditorStore } from "../../stores/editor-store-provider.mts";
import { AssetThumbnail } from "./asset-thumbnail";

const galleryGrid = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-2.5";
const templateGrid = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,5.75rem),1fr))] gap-2";

export function CardConfiguration({ galleryReady = true }: { galleryReady?: boolean }) {
  const prefix = useId();
  const selection = useEditorStore((state, select) => select.selection(state));
  const templates = useEditorStore((state, select) => select.availableTemplates(state));
  const frames = useEditorStore((state, select) => select.compatibleFrames(state));
  const template = useEditorStore((state, select) => select.template(state));
  const frame = useEditorStore((state, select) => select.frame(state));
  const date = useEditorStore((state, select) => select.player(state).date);
  const requestSelection = useEditorStore((state) => state.actions.requestSelection);
  const [error, setError] = useState("");
  const [galleryRequested, requestGallery] = useState(false);
  const showThumbnails = galleryReady || galleryRequested;
  const dateRequired = selection.cardType !== null && CARD_TYPE_RULES[selection.cardType].date === "required" && !date;
  const gallery = template?.archived ? [template, ...templates] : templates;
  const savedFrame = frame && !frames.some(({ id }) => id === frame.id) ? frame : undefined;

  function changeSelection(change: SelectionChange) {
    const result = requestSelection(change);
    if (result.status === "invalid-input") setError(result.issues.map(({ message }) => message).join(" "));
    else if ("message" in result) setError(result.message);
    else setError("");
  }

  return (
    <div data-card-configuration className="grid min-w-0 gap-5"
      onPointerDownCapture={() => { if (!showThumbnails) requestGallery(true); }}
      onFocusCapture={() => { if (!showThumbnails) requestGallery(true); }}>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">Card type</legend>
        <div className="grid grid-cols-2 gap-2">
          {listCardTypes().map((id) => (
            <Choice key={id} id={id} name={`${prefix}-type`} label={CARD_TYPE_RULES[id].name}
              checked={id === selection.cardType} choose={() => changeSelection({ kind: "card-type", cardType: id })} />
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">Templates</legend>
        {gallery.length === 0 ? <p className="text-sm text-muted">
          {selection.cardType === null ? "Choose a card type to see its templates." : "This card type has no templates."}
        </p> : (
          <div className={templateGrid}>
            {gallery.map((item) => (
              <Choice key={item.id} id={item.id} name={`${prefix}-template`} label={item.name} thumbnailPadding="p-1"
                checked={item.id === selection.templateId} choose={() => changeSelection({ kind: "template", templateId: item.id })}>
                <AssetThumbnail asset={item.background} thumbnail={item.thumbnail} dimensions={item.dimensions}
                  description="" galleryCard eager={item.id === selection.templateId} enabled={showThumbnails}
                  selected={item.id === selection.templateId} />
              </Choice>
            ))}
          </div>
        )}
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">Compatible frames</legend>
        {savedFrame && <p className="mb-2 text-sm text-muted">Using saved frame {savedFrame.name}. Choose a frame below to switch.</p>}
        {!template || frames.length === 0 ? <p className="text-sm text-muted">
          {template ? "This template has no compatible frames." : "Choose a template to see its frames."}
        </p> : (
          <div className={galleryGrid}>
            {frames.map((item) => (
              <Choice key={item.id} id={item.id} name={`${prefix}-frame`} label={item.name} description={item.boosterLabel}
                checked={item.id === selection.frameId} choose={() => changeSelection({ kind: "frame", frameId: item.id })}>
                <AssetThumbnail asset={item.asset} thumbnail={item.thumbnail} dimensions={template.dimensions}
                  description={`${item.name} thumbnail`} transparent enabled={showThumbnails} selected={item.id === selection.frameId} />
              </Choice>
            ))}
          </div>
        )}
      </fieldset>
      {dateRequired && <p role="status" className="flex items-start gap-2 text-sm text-muted">
        <CalendarDays aria-hidden="true" size={16} className="mt-0.5 shrink-0" /> Big Time requires a date before export.
      </p>}
      {error && <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
        <CircleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0" /> {error}
      </p>}
    </div>
  );
}

function Choice({ id, name, label, description, checked, choose, children, thumbnailPadding = "p-1.5" }: {
  id: string;
  name: string;
  label: string;
  description?: string;
  checked: boolean;
  choose: () => void;
  children?: ReactNode;
  thumbnailPadding?: "p-1" | "p-1.5";
}) {
  const title = `${name}-${id}-title`;
  const visualOnly = Boolean(children);
  return (
    <label className="relative block min-w-0 cursor-pointer">
      <input type="radio" name={name} value={id} checked={checked} onChange={choose} className="peer sr-only"
        aria-labelledby={title} aria-describedby={description ? `${title}-description` : undefined} />
      <span className={`relative grid h-full min-h-11 gap-2 rounded-control border border-control bg-surface hover:border-primary hover:bg-secondary
        peer-checked:border-primary peer-checked:bg-selection peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary
        ${visualOnly ? thumbnailPadding : "content-center px-2.5 py-2"}`}>
        {children}
        <span className={`flex min-w-0 items-start justify-between gap-1.5 text-sm ${visualOnly ? "pointer-events-none absolute top-2 right-2" : "items-center"}`}>
          <span className={visualOnly ? "sr-only" : "min-w-0"}>
            <span id={title} className={`block break-words ${checked ? "font-semibold" : "font-medium"}`}>{label}</span>
            {description && <span id={`${title}-description`} className="mt-0.5 block break-words text-xs text-muted">{description}</span>}
          </span>
          {(!visualOnly || checked) && <span aria-hidden="true" className={`grid size-4 shrink-0 place-items-center self-start rounded-full border
            ${checked ? "border-primary bg-primary text-primary-foreground" : "border-control"}`}>
            {checked && <Check size={12} strokeWidth={2.5} />}
          </span>}
        </span>
      </span>
    </label>
  );
}
