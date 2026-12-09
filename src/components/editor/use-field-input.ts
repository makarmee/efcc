import { useState } from "react";
import type { EditorActionResult } from "../../stores/editor-store.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { currentFieldDraft, type FieldDraft } from "./field-input-model.mts";

export const textInputClass = "min-h-11 w-full min-w-0 rounded-control border border-muted/75 bg-surface px-3 text-base text-foreground aria-invalid:border-destructive sm:text-sm";
export const fieldButtonClass = "grid min-h-11 min-w-11 place-items-center rounded-control border border-muted/65 bg-surface text-foreground enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-45";

export function useFieldInput() {
  const store = useEditorStoreApi();
  const [draft, setDraft] = useState<FieldDraft | null>(null);
  const active = useEditorStore((state) => currentFieldDraft(draft, state.project));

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

  return { active, keep, clear, commit };
}
