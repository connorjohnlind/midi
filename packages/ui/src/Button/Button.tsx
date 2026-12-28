import { forwardRef, useEffect, useRef, useState } from "react";
import { Spinner } from "../Spinner/Spinner.tsx";
import type { ButtonProps } from "./types.ts";
import { styles } from "./styles/Button.styles.ts";
import { hoverProps } from "../utils/hover.ts";

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      mode = "default",
      variant = "primary",
      active = false,
      accentColor,
      children,
      style,
      disabled,
      loading = false,
      loadingDelay = 0,
      loadingLabel,
      "aria-label": ariaLabel,
      onHoverChange,
      onFocus,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const [spinnerVisible, setSpinnerVisible] = useState(false);
    const spinnerTimerRef = useRef<number | null>(null);
    const isDisabled = disabled || loading;

    useEffect(() => {
      if (spinnerTimerRef.current !== null) {
        window.clearTimeout(spinnerTimerRef.current);
        spinnerTimerRef.current = null;
      }
      if (loading) {
        spinnerTimerRef.current = window.setTimeout(() => setSpinnerVisible(true), loadingDelay);
      } else {
        setSpinnerVisible(false);
      }
      return () => {
        if (spinnerTimerRef.current !== null) {
          window.clearTimeout(spinnerTimerRef.current);
        }
      };
    }, [loading, loadingDelay]);

    return (
      <button
        ref={ref}
        aria-busy={loading ? true : undefined}
        aria-label={loading && loadingLabel ? loadingLabel : ariaLabel}
        style={{
          ...styles.button(
            mode,
            variant,
            hovered,
            focused,
            active || spinnerVisible,
            accentColor,
            isDisabled && !spinnerVisible,
          ),
          ...style,
        }}
        disabled={isDisabled}
        {...hoverProps((next) => {
          setHovered(next);
          onHoverChange?.(next);
        })}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...props}
      >
        <span style={styles.content(spinnerVisible)}>{children}</span>
        {spinnerVisible && (
          <span style={styles.loadingOverlay}>
            <Spinner size={14} accentColor={accentColor} label={loadingLabel} decorative />
          </span>
        )}
      </button>
    );
  },
);

Button.displayName = "Button";
