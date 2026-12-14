"use client";

import { Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  // The saved preference is only available after the server markup hydrates.
  const hydrated = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  return (
    <label className="flex items-center gap-2 rounded-control border border-border/60 bg-surface pl-2.5 text-sm font-medium">
      <Sun aria-hidden="true" size={16} className="text-muted" />
      <span className="sr-only">Theme</span>
      <select
        className="min-h-11 rounded-control bg-surface pr-2.5 text-base font-medium text-foreground sm:text-sm"
        value={hydrated ? theme ?? "system" : "system"}
        onChange={(event) => setTheme(event.target.value)}
        disabled={!hydrated}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
