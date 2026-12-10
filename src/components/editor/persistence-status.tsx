import { CircleAlert, CloudOff, Database, DatabaseZap, HardDriveDownload, LoaderCircle } from "lucide-react";
import { useId, useRef } from "react";
import type { AutoSave, SaveStatus } from "../../domain/persistence/auto-save.mts";

const labels: Record<SaveStatus["kind"], string> = {
  restoring: "Restoring project…",
  ready: "Auto Save ready",
  dirty: "Unsaved changes",
  saving: "Saving…",
  saved: "Saved locally",
  unavailable: "Local storage unavailable",
  failed: "Save failed",
  recovery: "Saved card needs recovery",
  conflict: "Save conflict",
};
const buttonClass = "min-h-9 rounded-control border border-border bg-surface px-2.5 text-xs font-semibold text-foreground hover:border-primary";

export function PersistenceStatus({ status, save }: { status: SaveStatus; save: AutoSave }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useId();
  const attention = status.kind === "unavailable" || status.kind === "failed" || status.kind === "recovery" || status.kind === "conflict";
  const canReplace = status.kind === "recovery" || status.kind === "conflict";
  const Icon = status.kind === "restoring" ? HardDriveDownload : status.kind === "saving" ? LoaderCircle
    : status.kind === "unavailable" ? CloudOff : attention ? CircleAlert : status.kind === "saved" ? DatabaseZap : Database;

  return (
    <div data-save-status={status.kind} className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border/40 bg-surface px-4 py-1.5 text-xs sm:px-6 lg:justify-end">
      <div role="status" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className={`flex items-center gap-1.5 font-semibold ${attention ? "text-destructive" : "text-foreground"}`}>
          <Icon aria-hidden="true" size={14} className={status.kind === "saving" ? "motion-safe:animate-spin" : undefined} />
          {labels[status.kind]}
        </span>
        {status.message && <span className="min-w-0 wrap-anywhere text-muted">{status.message}</span>}
      </div>
      {attention && <button type="button" className={buttonClass} onClick={save.retry}>Retry</button>}
      {canReplace && (
        <button ref={trigger} type="button" aria-haspopup="dialog" className={buttonClass}
          onClick={() => {
            if (!dialog.current || dialog.current.open) return;
            dialog.current.returnValue = "";
            dialog.current.showModal();
          }}>Replace saved card</button>
      )}
      <dialog ref={dialog} aria-labelledby={title}
        onClose={() => {
          if (dialog.current?.returnValue === "replace") save.replaceSaved();
          else trigger.current?.focus();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-border/60 bg-surface p-5 text-foreground shadow-xl backdrop:bg-zinc-950/55">
        <h2 id={title} className="text-lg font-semibold">Replace the saved card?</h2>
        <p className="mt-2 text-sm text-muted">This will replace the local copy with the card currently in this tab.</p>
        <form method="dialog" className="mt-5 flex flex-wrap justify-end gap-2">
          <button value="cancel" className={buttonClass}>Cancel</button>
          <button value="replace" className={buttonClass}>Replace and save</button>
        </form>
      </dialog>
    </div>
  );
}
