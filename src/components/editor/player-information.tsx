import { Minus, Plus } from "lucide-react";
import { useId } from "react";
import { CARD_TYPE_RULES } from "../../domain/cards/card-rules.mts";
import {
  countPlayerNameCharacters, formatCardDate, PLAYER_NAME_LIMIT, PLAYER_RATING_LIMITS, playerPositionSchema,
} from "../../domain/cards/player.mts";
import type { HistoryGroup } from "../../stores/editor-history.mts";
import { useEditorStore } from "../../stores/editor-store-provider.mts";
import { parseNumericInput } from "./field-input-model.mts";
import { fieldButtonClass, textInputClass, useFieldInput } from "./use-field-input";

export function PlayerInformation() {
  const cardType = useEditorStore((state, select) => select.selection(state).cardType);

  return (
    <div className="grid min-w-0 gap-4">
      <p className="text-xs text-muted">Player details are required for export.</p>
      <PlayerName />
      <OverallRating />
      <PlayerPosition />
      {cardType && CARD_TYPE_RULES[cardType].date === "required" && <CardDate />}
    </div>
  );
}

function PlayerName() {
  const id = useId();
  const name = useEditorStore((state, select) => select.player(state).name);
  const setName = useEditorStore((state) => state.actions.setPlayerName);
  const { active, bindText, commit } = useFieldInput();
  const value = active?.value ?? name;

  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <label htmlFor={id} className="font-medium">Player name</label>
        <span id={`${id}-count`} className="text-xs text-muted tabular-nums">{countPlayerNameCharacters(value)} / {PLAYER_NAME_LIMIT} characters</span>
      </div>
      <input id={id} type="text" value={value} aria-required="true" aria-invalid={Boolean(active?.error)}
        aria-describedby={`${id}-count${active?.error ? ` ${id}-error` : ""}`}
        className={textInputClass}
        {...bindText((value, key) => commit(value, setName(value, key)))} />
      {active?.error && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{active.error}</p>}
    </div>
  );
}

function OverallRating() {
  const id = useId();
  const rating = useEditorStore((state, select) => select.player(state).rating);
  const setRating = useEditorStore((state) => state.actions.setOverallRating);
  const { active, keep, bindText, commit } = useFieldInput();
  const { min, max } = PLAYER_RATING_LIMITS;
  const feedback = `Enter a whole number from ${min} to ${max}.`;

  function changeRating(value: string, key?: HistoryGroup) {
    const next = value === "" ? null : parseNumericInput(value, false);
    if (next === undefined) keep(value, feedback);
    else commit(value, setRating(next, key), feedback);
  }

  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">Overall rating</label>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-2">
        <button type="button" aria-label="Decrease overall rating" disabled={rating === null || rating <= min}
          onClick={() => changeRating(String((rating ?? min) - 1))} className={fieldButtonClass}>
          <Minus aria-hidden="true" size={16} />
        </button>
        <input id={id} type="text" inputMode="numeric" value={active?.value ?? rating ?? ""}
          aria-required="true" aria-invalid={Boolean(active?.error)}
          aria-describedby={`${id}-hint${active?.error ? ` ${id}-error` : ""}`}
          className={`${textInputClass} text-center tabular-nums`}
          {...bindText(changeRating)} />
        <button type="button" aria-label="Increase overall rating" disabled={rating !== null && rating >= max}
          onClick={() => changeRating(String(rating === null ? min : rating + 1))} className={fieldButtonClass}>
          <Plus aria-hidden="true" size={16} />
        </button>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted">{min}–{max} · Whole numbers</p>
      {active?.error && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{active.error}</p>}
    </div>
  );
}

function PlayerPosition() {
  const id = useId();
  const position = useEditorStore((state, select) => select.player(state).position);
  const setPosition = useEditorStore((state) => state.actions.setPlayerPosition);

  return (
    <label htmlFor={id} className="grid min-w-0 gap-1.5 text-sm font-medium">
      Position
      <select id={id} value={position ?? ""} aria-required="true" className={`${textInputClass} font-normal`}
        onChange={(event) => {
          const value = event.target.value;
          if (!value) setPosition(null);
          else {
            const result = playerPositionSchema.safeParse(value);
            if (result.success) setPosition(result.data);
          }
        }}>
        <option value="">Select a position</option>
        {playerPositionSchema.options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

function CardDate() {
  const id = useId();
  const date = useEditorStore((state, select) => select.player(state).date);
  const setDate = useEditorStore((state) => state.actions.setCardDate);
  const { active, keep, commit, groupFor, endEditing, endOnEnter } = useFieldInput();

  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">Card date</label>
      <input id={id} type="date" value={active?.value ?? date ?? ""} required
        aria-invalid={Boolean(active?.error)} aria-describedby={`${id}-hint${active?.error ? ` ${id}-error` : ""}`}
        className={`${textInputClass} appearance-none`}
        onInput={(event) => {
          const { value, validity } = event.currentTarget;
          if (validity.badInput) keep(value, "Enter a complete, valid calendar date.");
          else commit(value, setDate(value || null, groupFor(event.currentTarget)), "Enter a valid calendar date.");
        }}
        onKeyDown={endOnEnter}
        onBlur={(event) => {
          if (active) event.currentTarget.value = date ?? "";
          endEditing();
        }} />
      <p id={`${id}-hint`} className="text-xs text-muted">{date ? `Card format · ${formatCardDate(date)}` : "Required for Big Time export."}</p>
      {active?.error && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{active.error}</p>}
    </div>
  );
}
