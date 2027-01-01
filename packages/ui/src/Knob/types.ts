type KnobBase = {
  label: string;
  /** Text on the cap. */
  centerLabel?: string;
  /** A small line under the name, such as what the value does. */
  hint?: string;
  /** From 0 to 1. */
  value: number;
  size?: number;
  accentColor?: string;
  showLabel?: boolean;
};

export type KnobProps = KnobBase &
  (
    | {
        onChange: (value: number) => void;
        /** Where a double-tap returns to. */
        start?: number;
        onTurn?: undefined;
      }
    | {
        /** Makes the knob endless: called with whole steps up or down. `value` only draws the lights. */
        onTurn: (steps: number) => void;
        /** Called on a double-tap. */
        onReset?: () => void;
        onChange?: undefined;
      }
  );
