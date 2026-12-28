import { useState } from "react";
import type { PillProps } from "./types.ts";
import { useIsNarrow } from "../hooks/index.ts";
import { Spinner } from "../Spinner/Spinner.tsx";
import { hoverProps } from "../utils/hover.ts";
import { styles } from "./styles/Pill.styles.ts";

export const Pill = ({
  label,
  labelSubscript,
  prefix,
  prefixSubscript,
  mode,
  badge,
  accentColor,
  disabled,
  loading = false,
  onClick,
  onHoverChange,
}: PillProps) => {
  const [hovered, setHovered] = useState(false);
  const isNarrow = useIsNarrow();

  const isActive = mode !== undefined;
  const interactive = mode !== "display";

  return (
    <div style={styles.wrapper}>
      <div
        style={styles.pill(isActive, hovered, accentColor, disabled, interactive, isNarrow)}
        onClick={disabled || !interactive ? undefined : onClick}
        {...hoverProps((next) => {
          setHovered(next);
          onHoverChange?.(next);
        })}
      >
        {prefix && (
          <span style={styles.prefix(isActive, accentColor)}>
            {prefix}
            {prefixSubscript && <sub style={styles.prefixSubscript}>{`(${prefixSubscript})`}</sub>}
          </span>
        )}
        <span style={styles.label(isActive, accentColor)}>
          <span style={styles.content(loading)}>
            {label}
            {labelSubscript && <sub style={styles.labelSubscript}>{`(${labelSubscript})`}</sub>}
          </span>
          {loading && (
            <span style={styles.loadingOverlay}>
              <Spinner size={12} accentColor={accentColor} />
            </span>
          )}
        </span>
      </div>
      {badge !== undefined && <span style={styles.badge}>{badge}</span>}
    </div>
  );
};

Pill.displayName = "Pill";
