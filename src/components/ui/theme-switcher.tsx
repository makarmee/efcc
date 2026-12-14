"use client";

import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { useTheme } from "next-themes";
import { ControlTooltip } from "./control-tooltip";

const themes = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  // The saved preference is only available after the server markup hydrates.
  const hydrated = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const [opening, setOpening] = useState<"selected" | "first" | "last" | null>(null);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const selected = (hydrated && themes.find(({ value }) => value === theme)) || themes[2];
  const Icon = selected.icon;

  useEffect(() => {
    if (!opening) return;
    const items = menu.current?.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]");
    const firstItem = opening === "first" ? items?.[0] : opening === "last" ? items?.[themes.length - 1]
      : menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]');
    firstItem?.focus({ preventScroll: true });

    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpening(null);
    }

    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [opening]);

  function closeMenu() {
    trigger.current?.focus();
    setOpening(null);
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Tab") {
      closeMenu();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]"));
    const index = items.findIndex((item) => item === document.activeElement);
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
      : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  }

  return (
    <div ref={root} className="theme-switcher" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpening(null);
    }}>
      <button ref={trigger} type="button" className="ui-button ui-tooltip-anchor theme-trigger"
        aria-label={hydrated ? `Theme: ${selected.label}` : "Theme"} aria-haspopup="menu"
        aria-expanded={Boolean(opening)} aria-controls={opening ? id : undefined}
        onClick={() => setOpening(opening ? null : "selected")}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          setOpening(event.key === "ArrowDown" ? "first" : "last");
        }}
        disabled={!hydrated}>
        <span className={`flex flex-1 items-center gap-2${hydrated ? "" : " invisible"}`}>
          <Icon aria-hidden="true" size={16} className="text-primary" />
          {selected.label}
        </span>
        <ChevronDown aria-hidden="true" size={16} className="text-muted" />
        <ControlTooltip align="end">Change appearance</ControlTooltip>
      </button>
      {opening && (
        <div ref={menu} id={id} role="menu" aria-label="Theme" className="theme-options" onKeyDown={onMenuKeyDown}>
          {themes.map(({ value, label, icon: MenuIcon }) => (
            <button key={value} type="button" role="menuitemradio" tabIndex={-1}
              aria-checked={selected.value === value} className="theme-option"
              onClick={() => { setTheme(value); closeMenu(); }}>
              <MenuIcon aria-hidden="true" size={16} />
              <span className="flex-1">{label}</span>
              {selected.value === value && <Check aria-hidden="true" size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
