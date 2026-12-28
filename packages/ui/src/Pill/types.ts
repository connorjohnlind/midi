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
  onClick?: () => void;
  onHoverChange?: (hovered: boolean) => void;
};
