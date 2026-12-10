import { Download, Layers } from "lucide-react";
import { ThemeSwitcher } from "../ui/theme-switcher";
import { HistoryControls } from "./history-controls";

export function EditorHeader({ restoring }: { restoring: boolean }) {
  return (
    <header className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-b border-border/40 bg-surface px-4 py-3 sm:flex sm:gap-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5 sm:mr-auto">
        <div className="grid size-9 shrink-0 place-items-center rounded-control bg-primary text-primary-foreground">
          <Layers aria-hidden="true" size={21} strokeWidth={1.8} />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg leading-none font-bold tracking-tight">EFCC</h1>
          <p className="mt-1 text-xs leading-tight text-muted">eFootball Card Creator</p>
        </div>
      </div>
      <HistoryControls disabled={restoring} />
      <div className="col-start-2 row-start-1 justify-self-end sm:row-auto">
        <ThemeSwitcher />
      </div>
      <div className="col-start-2 row-start-2 justify-self-end sm:row-auto">
        <span className="sr-only" id="export-unavailable">PNG export from the main editor is not available yet.</span>
        <button
          type="button" disabled aria-describedby="export-unavailable" title="Editor export is not available yet"
          className="flex min-h-10 items-center gap-2 rounded-control border border-border/50 bg-background px-3 text-sm font-semibold text-muted disabled:cursor-not-allowed"
        >
          <Download aria-hidden="true" size={16} /> Export
        </button>
      </div>
    </header>
  );
}
