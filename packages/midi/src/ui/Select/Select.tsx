import { useId } from "react";
import { styles } from "./styles.ts";
import type { SelectProps } from "./types.ts";

/** A menu with its name above it, or read aloud only with `hideLabel`. */
export const Select = <T extends string | number>({
  label,
  hideLabel = false,
  options,
  value,
  onValueChange,
  disabled,
  style,
}: SelectProps<T>) => {
  const id = useId();
  return (
    <div style={{ ...styles.root, ...style }}>
      {!hideLabel && (
        <label htmlFor={id} style={styles.label}>
          {label}
        </label>
      )}
      <select
        id={id}
        aria-label={hideLabel ? label : undefined}
        value={value}
        disabled={disabled}
        onChange={(event) => onValueChange(options[event.target.selectedIndex].value)}
        style={styles.select(disabled)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
};

Select.displayName = "Select";
