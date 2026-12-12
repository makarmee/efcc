import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useId, useRef } from "react";
import { isEditableFontSize, TEXT_FIELDS, type TemplateTypography } from "../../domain/cards/template.mts";
import type { HistoryGroup } from "../../stores/editor-history.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { TEXT_FIELD_LABELS } from "./card-configuration-model.mts";
import { parseNumericInput } from "./field-input-model.mts";
import { textInputClass, useFieldInput } from "./use-field-input";

const resetClass = "flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-muted/65 bg-surface px-2.5 text-xs font-medium hover:border-primary hover:text-primary";

export function TypographyControls() {
  const template = useEditorStore((state, select) => select.template(state));
  const resetAll = useEditorStore((state) => state.actions.resetAllFontSizes);

  if (!template) return <p className="text-sm text-muted">Choose a template to adjust font sizes.</p>;

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex justify-end">
        <button type="button" onClick={() => resetAll()} className={resetClass}>
          <RotateCcw aria-hidden="true" size={14} /> Reset all font sizes
        </button>
      </div>
      {TEXT_FIELDS.map((field) => {
        const style = template.typography[field];
        return style && <FontSizeControl key={field} field={field} limits={style.fontSize} />;
      })}
    </div>
  );
}

function FontSizeControl({ field, limits }: {
  field: keyof TemplateTypography;
  limits: TemplateTypography["name"]["fontSize"];
}) {
  const id = useId();
  const store = useEditorStoreApi();
  const { min, max, default: defaultSize } = limits;
  const size = useEditorStore((state, select) => select.typography(state)[field]) ?? defaultSize;
  const setSize = useEditorStore((state) => state.actions.setFontSize);
  const finishHistory = useEditorStore((state) => state.actions.finishHistoryTransaction);
  const reset = useEditorStore((state) => state.actions.resetFontSize);
  const { active, keep, clear, bindText, commit } = useFieldInput();
  const slider = useRef<{ key: HistoryGroup; epoch: number } | undefined>(undefined);
  const finishSlider = useCallback(() => {
    const transaction = slider.current;
    slider.current = undefined;
    if (transaction) finishHistory(transaction.key);
  }, [finishHistory]);
  useEffect(() => finishSlider, [finishSlider]);
  const label = TEXT_FIELD_LABELS[field];
  const limitsDescription = `${min}–${max} px · Default ${defaultSize} px`;
  const feedback = limits.step ? `Enter a whole-pixel size from ${min} to ${max} px.` : `Enter a size from ${min} to ${max} px.`;
  const step = limits.step ?? ([min, max, defaultSize, size].every(Number.isInteger) ? 1 : "any");
  const retained = !isEditableFontSize(limits, size);
  const sliderValue = retained ? Math.min(max, Math.max(min, Math.round(size))) : size;

  function changeSize(value: string, next: number | undefined, key?: HistoryGroup) {
    if (next === undefined) keep(value, feedback);
    else commit(value, setSize(field, next, key), feedback);
  }

  return (
    <fieldset className="min-w-0 rounded-control border border-border/55 px-2.5 pt-1.5 pb-2.5">
      <legend className="px-1 text-sm font-medium">{label}</legend>
      <div className="grid min-w-0 gap-0.5">
        <label className="sr-only" htmlFor={`${id}-slider`}>{label} font size</label>
        <input id={`${id}-slider`} type="range" min={min} max={max} step={step} value={sliderValue}
          aria-valuetext={`${sliderValue} pixels`} aria-describedby={`${id}-limits`} disabled={min === max}
          className="min-h-11 w-full min-w-0 cursor-pointer rounded-control accent-primary disabled:cursor-default disabled:opacity-55"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            slider.current ??= { key: Symbol(), epoch: store.getProjectEpoch() };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={finishSlider} onPointerCancel={finishSlider} onLostPointerCapture={finishSlider} onBlur={finishSlider}
          onChange={(event) => {
            const transaction = slider.current;
            if (!transaction || transaction.epoch === store.getProjectEpoch()) {
              changeSize(event.target.value, event.target.valueAsNumber, transaction?.key);
            }
          }} />
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <label className="flex w-24 min-w-0 items-center gap-1.5 text-xs text-muted">
            <span className="sr-only">{label} font size in pixels</span>
            <input type="text" inputMode={limits.step ? "numeric" : "decimal"} value={active?.value ?? size} readOnly={min === max}
              aria-invalid={Boolean(active?.error)} aria-describedby={`${id}-limits${active?.error ? ` ${id}-error` : ""}`}
              className={`${textInputClass} text-center tabular-nums`}
              {...bindText((value, key) => changeSize(value, parseNumericInput(value, !limits.step), key))} />
            <span aria-hidden="true">px</span>
          </label>
          <button type="button" aria-label={`Reset ${label.toLowerCase()} font size`} className={resetClass}
            onClick={() => { reset(field); clear(); }}>
            <RotateCcw aria-hidden="true" size={13} /> Reset
          </button>
        </div>
        <p id={`${id}-limits`} className="mt-1.5 text-xs text-muted">
          {limitsDescription}{retained && ` · Saved size ${size} px retained until edited or reset`}
        </p>
        {active?.error && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{active.error}</p>}
      </div>
    </fieldset>
  );
}
