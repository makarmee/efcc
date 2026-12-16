import { House } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { ControlTooltip } from "../ui/control-tooltip";
import { ThemeSwitcher } from "../ui/theme-switcher";
import { ExportDialog } from "./export-dialog";
import { HistoryControls } from "./history-controls";

export function EditorHeader({ restoring, saveBeforeLeaving }: {
  restoring: boolean;
  saveBeforeLeaving: () => Promise<boolean>;
}) {
  const router = useRouter();
  const leaving = useRef(false);
  return (
    <header className="relative z-20 grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-border bg-surface px-4 py-3 sm:flex sm:gap-4 sm:px-6">
      <Link href="/" prefetch={false} className="ui-tooltip-anchor flex min-h-11 min-w-0 items-center gap-2.5 rounded-control sm:mr-auto"
        aria-label="EFCC home" onNavigate={(event) => {
          event.preventDefault();
          if (leaving.current) return;
          leaving.current = true;
          void saveBeforeLeaving().then((saved) => {
            if (saved) router.push("/");
          }).finally(() => { leaving.current = false; });
        }}>
        <div className="grid size-9 shrink-0 place-items-center rounded-control bg-selection text-primary">
          <House aria-hidden="true" size={20} />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg leading-none font-extrabold tracking-tight">EFCC<span className="text-primary">.</span></h1>
          <p className="mt-1 text-xs leading-tight text-muted">eFootball Card Creator</p>
        </div>
        <ControlTooltip align="start">EFCC home</ControlTooltip>
      </Link>
      <HistoryControls disabled={restoring} />
      <div className="col-start-2 row-start-1 justify-self-end sm:row-auto">
        <ThemeSwitcher />
      </div>
      <div className="col-start-2 row-start-2 justify-self-end sm:row-auto">
        <ExportDialog restoring={restoring} />
      </div>
    </header>
  );
}
