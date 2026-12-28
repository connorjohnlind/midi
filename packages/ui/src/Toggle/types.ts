import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";

export type ToggleSize = "compact" | "default";

export type ToggleOption = {
  value: string;
  label?: ReactNode;
  icon?: ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
  /**
   * Per-option CSS `flex` shorthand. When set, the option sizes to this value
   * instead of the uniform/content default — e.g. `"4 1 0"` to grow
   * proportionally to 4. Pair with `fullWidth` so the row has space to
   * distribute. Narrow options clip their label with an ellipsis.
   */
  flex?: CSSProperties["flex"];
};

type ToggleValueProps =
  | {
      mode?: "segmented" | "icon" | "iconOnly";
      value: string;
      onValueChange: (value: string) => void;
    }
  | {
      /** Segments that switch on and off on their own. */
      mode: "multi";
      /** The options that are on. */
      value: string[];
      onValueChange: (value: string[]) => void;
    };

export type ToggleProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "value"> &
  ToggleValueProps & {
    options: ToggleOption[];
    rows?: ToggleOption[][];
    allowReselect?: boolean;
    offValue?: string;
    size?: "xs" | ToggleSize;
    uniformWidth?: boolean;
    /** Stretch the segmented root to fill its container so per-option `flex` (and
     * `uniformWidth`) can distribute the available width. */
    fullWidth?: boolean;
    accentColor?: string;
    ariaLabel?: string;
  };
