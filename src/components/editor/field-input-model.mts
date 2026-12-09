import type { EditorState } from "../../domain/cards/editor-state.mts";

export type FieldDraft = {
  snapshot: EditorState;
  value: string;
  error?: string;
};

export function currentFieldDraft(draft: FieldDraft | null, project: EditorState): FieldDraft | null {
  return draft?.snapshot === project ? draft : null;
}

export function parseNumericInput(value: string, allowFraction: boolean): number | undefined {
  const pattern = allowFraction ? /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/ : /^[0-9]+$/;
  if (!pattern.test(value)) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}
