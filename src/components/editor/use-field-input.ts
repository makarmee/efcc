import { useCallback, useEffect, useRef, useState, type ChangeEvent, type CompositionEvent, type KeyboardEvent } from "react";
import type { EditorState } from "../../domain/cards/editor-state.mts";
import type { HistoryGroup } from "../../stores/editor-history.mts";
import type { EditorActionResult } from "../../stores/editor-store.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { currentFieldDraft, type FieldDraft } from "./field-input-model.mts";

export const textInputClass = "min-h-11 w-full min-w-0 rounded-control border border-muted/75 bg-surface px-3 text-base text-foreground aria-invalid:border-destructive sm:text-sm";
export const fieldButtonClass = "grid min-h-11 min-w-11 place-items-center rounded-control border border-muted/65 bg-surface text-foreground enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-45";

export function useFieldInput() {
  const store = useEditorStoreApi();
  const [draft, setDraft] = useState<FieldDraft | null>(null);
  const group = useRef<HistoryGroup | undefined>(undefined);
  const composing = useRef<{ project: EditorState; epoch: number } | null>(null);
  const active = useEditorStore((state) => currentFieldDraft(draft, state.project));

  const finish = useCallback(() => {
    const key = group.current;
    group.current = undefined;
    if (key) store.getState().actions.finishHistoryTransaction(key);
  }, [store]);
  useEffect(() => finish, [finish]);

  function keep(value: string, error?: string) {
    setDraft({ snapshot: store.getState().project, value, error });
  }

  function clear() {
    setDraft(null);
  }

  function commit(value: string, result: EditorActionResult, feedback?: string) {
    if (result.status === "applied" || result.status === "noop") {
      clear();
    } else {
      const message = result.status === "invalid-input"
        ? result.issues.map((issue) => issue.message).join(" ")
        : "message" in result ? result.message : "The editor could not apply this value.";
      keep(value, feedback ?? message);
    }
  }

  function groupFor(element: HTMLInputElement) {
    if (element.ownerDocument.activeElement === element) return group.current ??= Symbol();
  }

  function endEditing() {
    composing.current = null;
    finish();
    clear();
  }

  function endOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing && !composing.current) endEditing();
  }

  function bindText(change: (value: string, key?: HistoryGroup) => void) {
    function compositionCurrent() {
      return composing.current?.project === store.getState().project && composing.current.epoch === store.getProjectEpoch();
    }
    return {
      onBlur: endEditing,
      onKeyDown: endOnEnter,
      onCompositionStart() {
        composing.current = { project: store.getState().project, epoch: store.getProjectEpoch() };
      },
      onCompositionEnd(event: CompositionEvent<HTMLInputElement>) {
        const current = compositionCurrent();
        composing.current = null;
        if (current) change(event.currentTarget.value, groupFor(event.currentTarget));
      },
      onChange(event: ChangeEvent<HTMLInputElement>) {
        const { currentTarget } = event;
        if (composing.current) {
          if (compositionCurrent()) keep(currentTarget.value);
        } else {
          change(currentTarget.value, groupFor(currentTarget));
        }
      },
    };
  }

  return { active, keep, clear, commit, groupFor, bindText, endEditing, endOnEnter };
}
