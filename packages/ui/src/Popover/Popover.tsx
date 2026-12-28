import { useEffect, useId, useRef, useState } from "react";
import { Button } from "../Button/Button.tsx";
import { styles } from "./styles/Popover.styles.ts";
import type { PopoverProps } from "./types.ts";

/** An icon button that opens a small panel under it, for controls used rarely. */
export const Popover = ({ label, icon, children, accentColor }: PopoverProps) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    // Capture, so Escape closes the panel and nothing behind it.
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("keydown", closeOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [open]);

  return (
    <div ref={rootRef} style={styles.root}>
      <Button
        type="button"
        mode="icon"
        variant="ghost"
        active={open}
        onClick={() => setOpen((prev) => !prev)}
        accentColor={accentColor}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={label}
        title={label}
      >
        {icon}
      </Button>
      {open && (
        <div id={panelId} role="group" aria-label={label} style={styles.panel}>
          {children}
        </div>
      )}
    </div>
  );
};

Popover.displayName = "Popover";
