import { useValue } from "@connorjohnlind/ui";
import { kit } from "./state.ts";

type ChipsProps<T> = {
  label: string;
  options: { value: T; label: string; isOff?: boolean }[];
  value: T | null;
  onChoose: (value: T) => void;
  /** How many to a row, or as many as fit. */
  columns?: number;
  showsLabel?: boolean;
};
/** Every choice in view, one tap away. */
export function Chips<T extends string | number>({
  label,
  options,
  value,
  onChoose,
  columns,
  showsLabel,
}: ChipsProps<T>) {
  return (
    <div className={showsLabel ? "chip-row" : undefined}>
      {showsLabel && <span aria-hidden="true">{label}</span>}
      <div
        className={columns ? "chips" : "chips free"}
        role="group"
        aria-label={label}
        style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            disabled={option.isOff}
            onClick={() => onChoose(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
/** Every line by its name, or the track it plays. */
export const useLineChoices = () =>
  useValue(kit).parts.map((part, value) => ({ value, label: part.name || `${part.pad + 1}` }));
