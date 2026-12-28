import { useState } from "react";
import type { ToggleProps } from "./types.ts";
import { styles } from "./styles/Toggle.styles.ts";
import { hoverProps } from "../utils/hover.ts";
import { useIsNarrow } from "../hooks/index.ts";

export const Toggle = ({
  mode = "segmented",
  options,
  rows,
  value,
  onValueChange,
  allowReselect = false,
  offValue,
  size = "default",
  uniformWidth = false,
  fullWidth = false,
  accentColor,
  ariaLabel,
  disabled,
  style,
  onClick,
  ...props
}: ToggleProps) => {
  const isNarrow = useIsNarrow();
  const [hoveredValue, setHoveredValue] = useState<string | null>(null);
  const [focusedValue, setFocusedValue] = useState<string | null>(null);
  const standalone = options.length === 1 && offValue !== undefined;
  const iconOption = options[0];
  const multi = Array.isArray(value);
  const isActive = (option: string) => (multi ? value.includes(option) : option === value);
  // Destructuring loses the link between `value` and `onValueChange` that
  // ToggleProps enforces, so each branch restates its callback's type.
  const select = (option: string) => {
    if (!multi) {
      (onValueChange as (value: string) => void)(option);
      return;
    }
    (onValueChange as (value: string[]) => void)(
      value.includes(option) ? value.filter((other) => other !== option) : [...value, option],
    );
  };

  if ((mode === "icon" || mode === "iconOnly") && iconOption) {
    const active = isActive(iconOption.value);
    const isDisabled = disabled || iconOption.disabled;
    const label = typeof iconOption.label === "string" ? iconOption.label : iconOption.ariaLabel;

    return (
      <button
        {...props}
        type="button"
        aria-pressed={active}
        aria-label={iconOption.ariaLabel ?? ariaLabel}
        title={label}
        disabled={isDisabled}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          if (isDisabled) return;
          select(active && offValue !== undefined ? offValue : iconOption.value);
        }}
        {...hoverProps((hovered) => setHoveredValue(hovered ? iconOption.value : null))}
        onFocus={() => setFocusedValue(iconOption.value)}
        onBlur={() => setFocusedValue(null)}
        style={{
          ...styles.iconOption(
            active,
            hoveredValue === iconOption.value,
            focusedValue === iconOption.value,
            !!isDisabled,
            size,
            mode === "iconOnly",
            isNarrow,
            accentColor,
          ),
          ...style,
        }}
      >
        <span style={styles.content}>{iconOption.icon}</span>
      </button>
    );
  }
  const segmentedSize = size === "xs" ? "compact" : size;
  const optionRows = rows ?? [options];
  const multiRow = optionRows.length > 1;

  return (
    <div
      role={standalone ? undefined : multi ? "group" : "radiogroup"}
      aria-label={ariaLabel}
      style={styles.root(fullWidth, multiRow)}
    >
      {optionRows.map((rowOptions, rowIndex) => (
        <div key={rowIndex} role={multiRow ? "presentation" : undefined} style={styles.row(fullWidth)}>
          {rowOptions.map((option, index) => {
            const active = isActive(option.value);
            const label = typeof option.label === "string" ? option.label : option.ariaLabel;

            return (
              <button
                key={`${rowIndex}-${option.value}-${index}`}
                type="button"
                role={multi ? undefined : standalone ? "switch" : "radio"}
                aria-checked={multi ? undefined : active}
                aria-pressed={multi ? active : undefined}
                aria-label={option.ariaLabel}
                title={label}
                disabled={option.disabled}
                onClick={() => {
                  if (option.disabled) return;
                  if (standalone) select(active ? offValue : option.value);
                  else if (multi || !active || allowReselect) select(option.value);
                }}
                {...hoverProps((hovered) => setHoveredValue(hovered ? option.value : null))}
                onFocus={() => setFocusedValue(option.value)}
                onBlur={() => setFocusedValue(null)}
                style={{
                  ...styles.option(
                    active,
                    hoveredValue === option.value,
                    focusedValue === option.value,
                    !!option.disabled,
                    segmentedSize,
                    size === "xs",
                    uniformWidth,
                    isNarrow,
                    accentColor,
                    option.flex,
                  ),
                  ...styles.optionRadius(index, rowIndex, rowOptions.length, optionRows.length),
                  ...(multiRow
                    ? styles.multiRowOptionBorders(index, rowIndex, rowOptions.length, optionRows.length)
                    : null),
                }}
              >
                <span style={styles.content}>
                  {option.icon}
                  {option.label != null && <span style={styles.label}>{option.label}</span>}
                </span>
                {multiRow && (
                  <span
                    aria-hidden="true"
                    style={styles.optionBorderOverlay(
                      active,
                      hoveredValue === option.value,
                      !!option.disabled,
                      accentColor,
                    )}
                  />
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
};

Toggle.displayName = "Toggle";
