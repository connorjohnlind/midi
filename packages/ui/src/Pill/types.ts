export type PillMode = "single" | "multi" | "display";

export type PillProps = {
  label: string;
  labelSubscript?: string;
  prefix?: string;
  prefixSubscript?: string;
  mode?: PillMode;
  badge?: number;
  accentColor?: string;
  disabled?: boolean;
  /** Shows a spinner over the label, for a sound that isn't ready yet. The pill can still be pressed. */
  loading?: boolean;
  onClick?: () => void;
  onHoverChange?: (hovered: boolean) => void;
};
