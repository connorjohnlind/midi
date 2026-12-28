import type { CSSProperties } from "react";

export type SelectOption<T extends string | number> = { value: T; label: string };

export type SelectProps<T extends string | number> = {
  label: string;
  hideLabel?: boolean;
  options: SelectOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  disabled?: boolean;
  style?: CSSProperties;
};
