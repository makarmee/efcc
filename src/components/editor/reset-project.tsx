import { RotateCcw } from "lucide-react";
import { useId, useRef } from "react";
import { useEditorStore } from "../../stores/editor-store-provider.mts";

export function ResetProject() {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const resetProject = useEditorStore((state) => state.actions.resetProject);

  return (
    <>
      <button
        ref={trigger} type="button" aria-haspopup="dialog" aria-controls={id}
        onClick={() => {
          const modal = dialog.current;
          if (!modal || modal.open) return;
          modal.returnValue = "";
          modal.showModal();
          cancelButton.current?.focus();
        }}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-control border border-border/60 bg-surface px-3 text-sm font-medium text-muted hover:border-destructive/60 hover:text-destructive"
      >
        <RotateCcw aria-hidden="true" size={16} /> Reset All
      </button>
      <dialog
        ref={dialog} id={id} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const first = cancelButton.current;
          const last = confirmButton.current;
          if (event.shiftKey && event.target === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && event.target === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
        onClose={() => {
          if (dialog.current?.returnValue === "reset") resetProject();
          trigger.current?.focus();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-border/60 bg-surface p-5 text-foreground shadow-xl backdrop:bg-zinc-950/55 sm:p-6"
      >
        <h2 id={`${id}-title`} className="text-lg font-semibold">Reset this card?</h2>
        <p id={`${id}-description`} className="mt-2 text-sm leading-relaxed text-muted">
          Your current card settings will be cleared and the editor will return to its default draft.
        </p>
        <form method="dialog" className="mt-5 flex flex-wrap justify-end gap-2">
          <button ref={cancelButton} value="cancel" className="min-h-11 rounded-control border border-border px-4 text-sm font-medium hover:bg-background">
            Cancel
          </button>
          <button ref={confirmButton} value="reset" className="min-h-11 rounded-control bg-destructive px-4 text-sm font-semibold text-white hover:brightness-110 dark:text-zinc-950">
            Reset card
          </button>
        </form>
      </dialog>
    </>
  );
}
