import { useState } from "react";
import { CIRCLE_KEYS } from "./CONSTANTS.ts";
import { TEXT } from "./TEXT.ts";
import type { CircleKey, CircleProps } from "./types.ts";
import { styles } from "./styles/Circle.styles.ts";
import { hoverProps } from "../utils/hover.ts";

export const Circle = ({ selectedKey, onKeySelect, accentColor, title = TEXT.CENTER_LABEL }: CircleProps) => {
  const [hoveredKey, setHoveredKey] = useState<CircleKey | null>(null);
  const [focusedKey, setFocusedKey] = useState<CircleKey | null>(null);

  return (
    <div role="group" aria-label={title} style={styles.container}>
      <div aria-hidden="true" style={styles.ring} />
      <div aria-hidden="true" style={styles.innerRing} />
      <div aria-hidden="true" style={styles.centerLabel}>
        {title}
      </div>
      {CIRCLE_KEYS.map((item) => {
        const selected = selectedKey === item.key;
        const interactive = hoveredKey === item.key || focusedKey === item.key;

        return (
          <button
            key={item.key}
            type="button"
            aria-label={TEXT.KEY_ARIA_LABEL(item.key)}
            aria-pressed={selected}
            style={styles.button(selected, interactive, item.x, item.y, accentColor)}
            onClick={() => onKeySelect?.(item.key)}
            onFocus={() => setFocusedKey(item.key)}
            onBlur={() => setFocusedKey(null)}
            {...hoverProps((hovered) => setHoveredKey(hovered ? item.key : null))}
          >
            {item.key}
          </button>
        );
      })}
    </div>
  );
};

Circle.displayName = "Circle";
