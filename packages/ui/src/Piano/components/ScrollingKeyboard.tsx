import { useEffect, useRef, type ReactNode } from "react";
import { MIN_WHITE_KEY_WIDTH, SCROLL_PAUSE_MS } from "../CONSTANTS.ts";
import { styles } from "../styles/ScrollingKeyboard.styles.ts";
import type { KeySpan } from "../types.ts";

type ScrollingKeyboardProps = {
  accentColor: string;
  children: ReactNode;
  /** Centers of the lit keys, as fractions of the keyboard's width. */
  litKeys: number[];
  /** Keys to center on until something lights up. */
  home: KeySpan | null;
  playing: boolean;
  whiteKeyCount: number;
};

/**
 * Keeps keys a readable width on a phone by scrolling the keyboard sideways.
 * It follows the lit keys, and the strip under it shows where they sit on the
 * whole keyboard.
 */
export const ScrollingKeyboard = ({
  accentColor,
  children,
  litKeys,
  home,
  playing,
  whiteKeyCount,
}: ScrollingKeyboardProps) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const touchedAtRef = useRef(-Infinity);
  const placedRef = useRef(false);

  const updateWindow = () => {
    const scroller = scrollerRef.current;
    const marker = windowRef.current;
    if (!scroller || !marker) return;
    const { clientWidth, scrollLeft, scrollWidth } = scroller;
    marker.style.left = `${(scrollLeft / scrollWidth) * 100}%`;
    marker.style.width = `${(clientWidth / scrollWidth) * 100}%`;
  };

  const markTouched = () => {
    touchedAtRef.current = performance.now();
  };

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const observer = new ResizeObserver(updateWindow);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  const lit = litKeys.length > 0;
  const start = lit ? Math.min(...litKeys) : home?.start;
  const end = lit ? Math.max(...litKeys) : home?.end;

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || start === undefined || end === undefined) return;
    // Home only sets the opening position; it never pulls the keyboard back.
    if (!lit && placedRef.current) return;
    // Let a hand on the keyboard win over the player.
    if (playing && performance.now() - touchedAtRef.current < SCROLL_PAUSE_MS) {
      return;
    }

    const { clientWidth, scrollLeft, scrollWidth } = scroller;
    const margin = scrollWidth / whiteKeyCount;
    const left = start * scrollWidth - margin;
    const right = end * scrollWidth + margin;
    const fits = right - left <= clientWidth;
    let target = scrollLeft;
    if (!placedRef.current || !fits) {
      target = (left + right - clientWidth) / 2;
    } else if (left < scrollLeft) {
      target = left;
    } else if (right > scrollLeft + clientWidth) {
      target = right - clientWidth;
    }

    const smooth = placedRef.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    placedRef.current = true;
    if (Math.abs(target - scrollLeft) < 1) return;
    scroller.scrollTo({ left: target, behavior: smooth ? "smooth" : "auto" });
  }, [end, lit, playing, start, whiteKeyCount]);

  return (
    <div style={styles.root}>
      <div
        ref={scrollerRef}
        className="cue-no-scrollbar"
        style={styles.scroller}
        onScroll={updateWindow}
        onPointerDown={markTouched}
        onTouchMove={markTouched}
        onWheel={markTouched}
        data-test="piano-scroller"
      >
        <div style={styles.track(whiteKeyCount * MIN_WHITE_KEY_WIDTH)}>{children}</div>
      </div>
      <div aria-hidden style={styles.map}>
        <div ref={windowRef} style={styles.mapWindow} />
        {litKeys.map((position) => (
          <div key={position} style={styles.mapKey(position, accentColor)} />
        ))}
      </div>
    </div>
  );
};

ScrollingKeyboard.displayName = "ScrollingKeyboard";
