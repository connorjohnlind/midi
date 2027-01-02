import { type ReactNode, useEffect, useRef, useState } from "react";
import { useIsTouch } from "./hooks.ts";

const CONTROLS = "button, a, input, select, label, [role=slider]";

type HalfProps = {
  label: string;
  className?: string;
  children: ReactNode;
};

/**
 * One of the two cards of a tab. On a phone it is closed until you tap it, so that a finger on it scrolls the page.
 * Open, it can be used and scrolled, until you tap beside it or scroll the page.
 */
export const Half = ({ label, className = "", children }: HalfProps) => {
  const isTouch = useIsTouch();
  const card = useRef<HTMLElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isClosed = isTouch && !isOpen;

  useEffect(() => {
    if (!isTouch || !isOpen) return;
    const isOutside = ({ target }: Event) => target instanceof Element && !card.current!.contains(target);
    // Start, Record and the like can be pressed without closing it.
    const onUp = (event: Event) => {
      if (isOutside(event) && !(event.target as Element).closest(CONTROLS)) setIsOpen(false);
    };
    // The browser takes the finger over when it starts to scroll.
    const onScroll = (event: Event) => {
      if (isOutside(event)) setIsOpen(false);
    };
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onScroll);
    return () => {
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onScroll);
    };
  }, [isTouch, isOpen]);

  const open = () => {
    if (!isClosed) return;
    setIsOpen(true);
    // Its top stays there when another page of it is higher or lower.
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.current!.scrollIntoView({ block: "start", behavior: isStill ? "auto" : "smooth" });
  };
  return (
    <section
      ref={card}
      className={["card half", className, isTouch && (isOpen ? "in-use" : "closed")].filter(Boolean).join(" ")}
      aria-label={label}
      onClick={open}
      // A keyboard or a screen reader goes straight to a control.
      onFocus={open}
    >
      {children}
    </section>
  );
};
