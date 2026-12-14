export function ControlTooltip({ children, align = "center", above = false }: {
  children: string;
  align?: "start" | "center" | "end";
  above?: boolean;
}) {
  return (
    <span aria-hidden="true" data-tooltip={children}
      className={`ui-tooltip${align === "center" ? "" : ` ui-tooltip-${align}`}${above ? " ui-tooltip-above" : ""}`} />
  );
}
