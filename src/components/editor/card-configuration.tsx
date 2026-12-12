import { CalendarDays, Check, ChevronDown, CircleAlert } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { CARD_TYPE_RULES } from "../../domain/cards/card-rules.mts";
import type { SelectionChange } from "../../domain/cards/editor-state.mts";
import { listCardTypes } from "../../domain/cards/registry.mts";
import { useEditorStore } from "../../stores/editor-store-provider.mts";
import { AssetThumbnail } from "./asset-thumbnail";

const galleryGrid = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-2.5";

export function CardConfiguration() {
  const prefix = useId();
  const selection = useEditorStore((state, select) => select.selection(state));
  const series = useEditorStore((state, select) => select.availableSeries(state));
  const templates = useEditorStore((state, select) => select.availableTemplates(state));
  const frames = useEditorStore((state, select) => select.compatibleFrames(state));
  const template = useEditorStore((state, select) => select.template(state));
  const date = useEditorStore((state, select) => select.player(state).date);
  const requestSelection = useEditorStore((state) => state.actions.requestSelection);
  const [error, setError] = useState("");
  const dateRequired = selection.cardType !== null && CARD_TYPE_RULES[selection.cardType].date === "required" && !date;

  function changeSelection(change: SelectionChange) {
    const result = requestSelection(change);
    if (result.status === "invalid-input") setError(result.issues.map(({ message }) => message).join(" "));
    else if ("message" in result) setError(result.message);
    else setError("");
  }

  return (
    <div data-card-configuration className="grid min-w-0 gap-5">
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">Card type</legend>
        <div className="grid grid-cols-2 gap-2">
          {listCardTypes().map((id) => (
            <Choice key={id} id={id} name={`${prefix}-type`} label={CARD_TYPE_RULES[id].name}
              checked={id === selection.cardType} choose={() => changeSelection({ kind: "card-type", cardType: id })} />
          ))}
        </div>
      </fieldset>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
        Series
        <span className="relative min-w-0">
          <select value={selection.seriesId ?? ""} disabled={series.length === 0}
            onChange={(event) => changeSelection({ kind: "series", seriesId: event.target.value })}
            className="min-h-11 w-full min-w-0 appearance-none rounded-control border border-muted/70 bg-surface py-2 pr-9 pl-3 text-base font-normal text-foreground hover:border-primary disabled:opacity-55 sm:text-sm">
            {selection.seriesId === null && <option value="" disabled>{series.length ? "Select a series" : "No series available"}</option>}
            {series.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
          <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
        </span>
      </label>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">Templates</legend>
        {templates.length === 0 ? <p className="text-sm text-muted">
          {selection.seriesId === null ? "Choose a series to see its templates." : "This series has no templates."}
        </p> : (
          <div className={galleryGrid}>
            {templates.map((item) => (
              <Choice key={item.id} id={item.id} name={`${prefix}-template`} label={item.name}
                checked={item.id === selection.templateId} choose={() => changeSelection({ kind: "template", templateId: item.id })}>
                <AssetThumbnail asset={item.background} thumbnail={item.thumbnail} dimensions={item.dimensions}
                  description={`${item.name} thumbnail`} eager={item.id === selection.templateId} />
              </Choice>
            ))}
          </div>
        )}
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">{template?.provisional ? "Provisional frame choices" : "Compatible frames"}</legend>
        {!template || frames.length === 0 ? <p className="text-sm text-muted">
          {template ? "This template has no compatible frames." : "Choose a template to see its frames."}
        </p> : (
          <div className={galleryGrid}>
            {frames.map((item) => (
              <Choice key={item.id} id={item.id} name={`${prefix}-frame`} label={item.name} description={item.boosterLabel}
                checked={item.id === selection.frameId} choose={() => changeSelection({ kind: "frame", frameId: item.id })}>
                <AssetThumbnail asset={item.asset} thumbnail={item.thumbnail} dimensions={template.dimensions}
                  description={`${item.name} thumbnail`} transparent />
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

function Choice({ id, name, label, description, checked, choose, children }: {
  id: string;
  name: string;
  label: string;
  description?: string;
  checked: boolean;
  choose: () => void;
  children?: ReactNode;
}) {
  const title = `${name}-${id}-title`;
  return (
    <label className="relative block min-w-0 cursor-pointer">
      <input type="radio" name={name} value={id} checked={checked} onChange={choose} className="peer sr-only"
        aria-labelledby={title} aria-describedby={description ? `${title}-description` : undefined} />
      <span className={`grid h-full min-h-11 gap-2 rounded-control border border-muted/60 bg-surface hover:border-primary
        peer-checked:border-primary peer-checked:bg-primary/8 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary
        ${children ? "p-1.5" : "content-center px-2.5 py-2"}`}>
        {children}
        <span className={`flex min-w-0 items-start justify-between gap-1.5 text-sm ${children ? "px-0.5 pb-0.5" : "items-center"}`}>
          <span className="min-w-0">
            <span id={title} className={`block break-words ${checked ? "font-semibold" : "font-medium"}`}>{label}</span>
            {description && <span id={`${title}-description`} className="mt-0.5 block break-words text-xs text-muted">{description}</span>}
          </span>
          <span aria-hidden="true" className={`grid size-4 shrink-0 place-items-center self-start rounded-full border
            ${checked ? "border-primary bg-primary text-primary-foreground" : "border-muted/70"}`}>
            {checked && <Check size={12} strokeWidth={2.5} />}
          </span>
        </span>
      </span>
    </label>
  );
}
