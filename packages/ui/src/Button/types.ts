import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  mode?: "default" | "icon" | "pagination";
  variant?: "primary" | "ghost";
  active?: boolean;
  accentColor?: string;
  loading?: boolean;
  loadingDelay?: number;
  loadingLabel?: string;
  onHoverChange?: (hovered: boolean) => void;
  children: ReactNode;
};
