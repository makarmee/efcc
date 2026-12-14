import { Redo2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";

const textFields = 'textarea, select, input:not([type="range"], [type="radio"], [type="checkbox"], [type="file"], [type="button"])';
const buttonClass = "flex min-h-11 items-center gap-1.5 px-2.5 font-medium text-foreground enabled:hover:bg-primary/10 enabled:hover:text-primary disabled:cursor-not-allowed disabled:text-muted";

export function HistoryControls({ disabled = false }: { disabled?: boolean }) {
  const store = useEditorStoreApi();
  const canUndo = useEditorStore((state, select) => select.canUndo(state));
  const canRedo = useEditorStore((state, select) => select.canRedo(state));
  const memoryReduced = useEditorStore((state, select) => select.memoryReducedHistory(state));
  const [error, setError] = useState("");
  const buttons = useRef<HTMLDivElement>(null);
  const description = useId();

  const perform = useCallback((direction: "undo" | "redo") => {
    const result = store.getState().actions[direction]();
    setError(result.status === "history-error" ? result.message : "");
  }, [store]);

  useEffect(() => {
    const root = buttons.current?.closest("[data-editor-session]");
    if (!root) return;
    let active = root.contains(document.activeElement);

    function track(event: Event) {
      active = event.target instanceof Node && Boolean(root?.contains(event.target));
    }

    function shortcut(event: KeyboardEvent) {
      const target = event.target;
      if (disabled || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey === event.metaKey
        || event.key.toLowerCase() !== "z" || !(target instanceof HTMLElement)
        || !(root?.contains(target) || (active && target === document.body))
        || target.isContentEditable || target.closest(textFields) || document.querySelector("dialog[open]")) return;
      const state = store.getState();
      const available = event.shiftKey ? store.selectors.canRedo(state) : store.selectors.canUndo(state);
      if (!available) return;
      event.preventDefault();
      perform(event.shiftKey ? "redo" : "undo");
    }

    document.addEventListener("pointerdown", track, true);
    document.addEventListener("focusin", track);
    document.addEventListener("keydown", shortcut);
    return () => {
      document.removeEventListener("pointerdown", track, true);
      document.removeEventListener("focusin", track);
      document.removeEventListener("keydown", shortcut);
    };
  }, [disabled, perform, store]);

  const message = error || (memoryReduced ? "Older history was removed to stay within the image memory limit." : "");
  return (
    <div ref={buttons} className="relative col-start-1 row-start-2 flex w-fit items-center rounded-control border border-border/50 text-sm sm:row-auto">
      <button type="button" disabled={disabled || !canUndo} aria-keyshortcuts="Control+Z Meta+Z" aria-describedby={description}
        title="Undo (Ctrl or Cmd + Z)" className={`${buttonClass} rounded-l-control`} onClick={() => perform("undo")}>
        <Undo2 aria-hidden="true" size={16} /> Undo
      </button>
      <button type="button" disabled={disabled || !canRedo} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z" aria-describedby={description}
        title="Redo (Ctrl or Cmd + Shift + Z)" className={`${buttonClass} rounded-r-control border-l border-border/40`}
        onClick={() => perform("redo")}>
        <Redo2 aria-hidden="true" size={16} /> Redo
      </button>
      <span id={description} role="status"
        className={message ? "absolute top-full left-0 z-20 mt-2 w-56 rounded-control border border-border bg-surface p-2 text-xs text-foreground shadow-md sm:left-auto sm:right-0" : "sr-only"}>
        {message}
      </span>
    </div>
  );
}
