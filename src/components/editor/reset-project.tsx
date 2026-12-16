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
        className="ui-button w-full text-muted hover:border-destructive hover:text-destructive"
      >
        <RotateCcw aria-hidden="true" size={18} /> Reset card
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
        className="ui-dialog w-[calc(100%-2rem)] max-w-sm p-5 sm:p-6"
      >
        <h2 id={`${id}-title`} className="text-lg">Reset this card?</h2>
        <p id={`${id}-description`} className="mt-2 text-sm leading-relaxed text-muted">
          This clears the current card and opens a blank draft. You can undo the reset during this session.
        </p>
        <form method="dialog" className="mt-5 flex flex-wrap justify-end gap-2">
          <button ref={cancelButton} value="cancel" className="ui-button px-4">
            Cancel
          </button>
          <button ref={confirmButton} value="reset" className="ui-button ui-button-danger px-4">
            Reset card
          </button>
        </form>
      </dialog>
    </>
  );
}
