type KnobBase = {
  label: string;
  /** Text inside the ring. */
  centerLabel?: string;
  /** A small line under the name, such as what the value does. */
  hint?: string;
  /** From 0 to 1. */
  value: number;
  size?: number;
  accentColor?: string;
  showLabel?: boolean;
  /** A thin ring around the text, or a solid cap with a mark, in a ring of lights. */
  look?: "ring" | "cap";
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
        /** Makes the knob endless: called with whole steps up or down. `value` only draws the ring. */
        onTurn: (steps: number) => void;
        /** Called on a double-tap. */
        onReset?: () => void;
        onChange?: undefined;
      }
  );
