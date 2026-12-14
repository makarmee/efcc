import { Download, Share2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CARD_TYPE_RULES, EXPORT_SCALES, type ExportScale } from "../../domain/cards/card-rules.mts";
import { createExportSession, type PreparedPng } from "../../domain/export/export-session.mts";
import { completedCardIssues, DEFAULT_EXPORT_SCALE, defaultPngName, getPngOutput, sanitizePngName } from "../../domain/export/export-model.mts";
import { canSharePng, downloadPng, sharePng } from "../../domain/export/file-actions.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { playerImageIssues, prepareCardExport } from "../preview/prepare-card-export.mts";
import { getPreviewLayers } from "../preview/preview-model.mts";
import { CARD_FONT_FALLBACK_NOTICE, usesCardFontFallback } from "../preview/rendering-assets.mts";
import { useLiveImageRegistry } from "./image-assets-provider";
import { textInputClass } from "./use-field-input";

const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-border px-3 text-sm font-semibold enabled:hover:border-primary disabled:opacity-50";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-primary px-3 text-sm font-semibold text-primary-foreground enabled:hover:brightness-110 disabled:opacity-50";
const describe = (error: unknown) => error instanceof Error ? error.message : "The browser could not export the card. Try again.";

export function ExportDialog({ restoring }: { restoring: boolean }) {
  const store = useEditorStoreApi();
  const runtime = useLiveImageRegistry();
  const project = useEditorStore((state, select) => select.project(state));
  const template = useEditorStore((state, select) => select.template(state));
  const frame = useEditorStore((state, select) => select.frame(state));
  const [exporter] = useState(() => createExportSession(store, {
    acquire: ({ project }) => runtime.acquireOriginals(project),
    prepare: (plan, signal) => prepareCardExport(plan, runtime, signal),
    async render(plan, artwork, signal) {
      const { renderCardPng } = await import("../preview/render-card-png");
      // Yield before rasterizing so the browser can paint the generating status.
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      return renderCardPng(plan, artwork, signal);
    },
  }));
  const status = useSyncExternalStore(exporter.subscribe, exporter.get, exporter.getInitial);
  const [scale, setScale] = useState<ExportScale>(DEFAULT_EXPORT_SCALE);
  const [name, setName] = useState<string>();
  const [shareAvailable, setShareAvailable] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [notice, setNotice] = useState<{ result: PreparedPng; text: string; error?: true }>();
  const shareAttempt = useRef<symbol | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => exporter.connect(), [exporter]);

  const defaultName = defaultPngName(project.player.name, project.selection.cardType);
  const filename = sanitizePngName(name ?? defaultName, defaultName);
  const issues = completedCardIssues(store, store.getState());
  const playerIssues = playerImageIssues(project, runtime.get);
  const usesFallback = template && frame && usesCardFontFallback(getPreviewLayers(template, frame, project.player, project.typography));
  let dimensionIssue: string | undefined;
  if (template) {
    try { getPngOutput(template.dimensions, scale); } catch (error) { dimensionIssue = describe(error); }
  }
  const blocked = restoring || Boolean(issues.length || dimensionIssue);
  const exportFile = useMemo(() => status.result && typeof File === "function"
    ? new File([status.result.blob], filename, { type: "image/png" }) : undefined, [filename, status.result]);
  const canShare = shareAvailable && (!exportFile || canSharePng(navigator, window.isSecureContext, exportFile));
  const cardType = project.selection.cardType;
  const actionNotice = notice?.result === status.result ? notice : undefined;

  function close() {
    shareAttempt.current = null;
    exporter.clear();
    setSharing(false);
    trigger.current?.focus();
  }

  async function download() {
    const result = await exporter.generate(scale);
    if (!result || !dialog.current?.open || !exporter.hasCurrent(result)) return;
    try {
      downloadPng(result.blob, filename);
      setNotice({ result, text: "Download requested." });
    } catch (error) {
      setNotice({ result, text: describe(error), error: true });
    }
  }

  async function share() {
    const result = status.result;
    if (!result || !exportFile || !exporter.hasCurrent(result) || shareAttempt.current) return;
    const attempt = Symbol();
    shareAttempt.current = attempt;
    setSharing(true);
    const outcome = await sharePng(navigator, window.isSecureContext, exportFile);
    if (shareAttempt.current !== attempt) return;
    shareAttempt.current = null;
    setSharing(false);
    if (!dialog.current?.open || !exporter.hasCurrent(result)) return;
    if (outcome === "shared") setNotice({ result, text: "The file was handed to the browser’s share sheet." });
    if (outcome === "cancelled") setNotice({ result, text: "Sharing was cancelled." });
    if (outcome === "unsupported" || outcome === "failed") {
      setNotice({ result, text: "The browser could not share this file. Download the PNG to share it manually.", error: true });
    }
  }

  const progress = status.kind === "preparing" ? "Checking artwork and fonts…" : status.kind === "generating" ? "Generating PNG…"
    : status.kind === "prepared" ? "PNG ready." : status.message;
  const message = actionNotice?.text ?? (sharing ? "Opening the share sheet…" : progress);

  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-controls={id} disabled={restoring}
        className="flex min-h-10 items-center gap-2 rounded-control border border-border/60 bg-background px-3 text-sm font-semibold text-foreground enabled:hover:border-primary disabled:opacity-50"
        onClick={() => {
          if (!dialog.current || dialog.current.open) return;
          setScale(DEFAULT_EXPORT_SCALE);
          setName(undefined);
          setNotice(undefined);
          setShareAvailable(canSharePng(navigator, window.isSecureContext));
          dialog.current.showModal();
          heading.current?.focus();
        }}><Download aria-hidden="true" size={18} className="shrink-0" /> Export</button>
      <dialog id={id} ref={dialog} aria-labelledby={`${id}-title`} onClose={close}
        className="m-auto w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-xl border border-border/60 bg-surface p-0 text-foreground shadow-xl backdrop:bg-zinc-950/60">
        <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
          <header className="shrink-0 border-b border-border/50 px-4 py-4 sm:px-6">
            <h2 ref={heading} tabIndex={-1} id={`${id}-title`} className="text-lg font-semibold">Export card</h2>
            <p className="mt-1 wrap-anywhere text-sm text-muted">
              {[project.player.name.trim(), cardType && CARD_TYPE_RULES[cardType].name, template?.name, frame?.name].filter(Boolean).join(" · ") || "Untitled card"}
            </p>
          </header>
          <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
            {issues.length > 0 && (
              <section aria-label="Card requirements" className="rounded-control border border-destructive/45 p-3 text-sm">
                <p className="font-semibold text-destructive">Complete the card before exporting</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
              </section>
            )}
            {playerIssues.length > 0 && (
              <ul aria-label="Player image readiness" className="space-y-1 rounded-control border border-destructive/45 px-3 py-2 text-sm text-destructive">
                {playerIssues.map((issue) => <li key={issue}>{issue}</li>)}
              </ul>
            )}
            {usesFallback && <p className="text-sm text-muted">{CARD_FONT_FALLBACK_NOTICE}</p>}
            <fieldset className="space-y-2" disabled={status.busy || sharing} aria-describedby={`${id}-size`}>
              <legend className="text-sm font-medium">Resolution</legend>
              <div className="grid grid-cols-3 gap-2">
                {EXPORT_SCALES.map((ratio) => (
                  <label key={ratio} className="relative flex min-w-0 cursor-pointer">
                    <input type="radio" className="peer sr-only" name={`${id}-scale`} value={ratio} checked={scale === ratio}
                      onChange={() => { exporter.clear(); setScale(ratio); }} />
                    <span className="grid min-h-11 flex-1 place-items-center rounded-control border border-border bg-background text-sm font-semibold peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-disabled:opacity-50">
                      {ratio}×
                    </span>
                  </label>
                ))}
              </div>
              <p id={`${id}-size`} className="text-sm text-muted">
                {template
                  ? <><span className="font-semibold text-foreground tabular-nums">{template.dimensions.width * scale} × {template.dimensions.height * scale} px</span> · PNG with transparency</>
                  : "Choose a card template to see the PNG dimensions."}
              </p>
              {dimensionIssue && <p role="alert" className="text-sm text-destructive">{dimensionIssue}</p>}
            </fieldset>
            <label className="grid gap-1.5 text-sm font-medium">
              Filename
              <input type="text" value={name ?? defaultName} onChange={(event) => setName(event.target.value)} readOnly={status.busy || sharing}
                className={textInputClass} aria-describedby={(name ?? defaultName) !== filename ? `${id}-filename` : undefined} />
            </label>
            {(name ?? defaultName) !== filename && <p className="wrap-anywhere text-xs text-muted" id={`${id}-filename`}>File will be named {filename}</p>}
            {!canShare && <p className="text-xs text-muted">Direct file sharing is unavailable. Download the PNG to share it manually.</p>}
            <p role="status" data-export-status={status.kind}
              className={`empty:hidden text-sm ${status.kind === "error" || actionNotice?.error ? "text-destructive" : "text-muted"}`}>{message}</p>
          </div>
          <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border/50 px-4 py-3 sm:px-6">
            <button type="button" onClick={() => dialog.current?.close()} className={secondary}>Close</button>
            {canShare && <button type="button" disabled={blocked || status.busy || sharing}
              onClick={() => { if (status.result) void share(); else void exporter.generate(scale); }} className={secondary}>
              <Share2 aria-hidden="true" size={18} className="shrink-0" /> {status.result ? "Share PNG" : "Prepare to share"}
            </button>}
            <button type="button" disabled={blocked || status.busy || sharing} onClick={() => { void download(); }} className={primary}>
              <Download aria-hidden="true" size={18} className="shrink-0" /> Download PNG
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
