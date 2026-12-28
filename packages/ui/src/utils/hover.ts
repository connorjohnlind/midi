import type { PointerEvent } from "react";

/**
 * Hover handlers that ignore touch. A tap fires the same enter event as a
 * mouse, but nothing ever leaves, so the hover state would stick after it.
 */
export const hoverProps = (onChange: (hovered: boolean) => void) => ({
  onPointerEnter: (event: PointerEvent) => {
    if (event.pointerType !== "touch") onChange(true);
  },
  onPointerLeave: () => onChange(false),
});
