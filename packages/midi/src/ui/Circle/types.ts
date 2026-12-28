export type CircleKey = "C" | "G" | "D" | "A" | "E" | "B" | "F#" | "Db" | "Ab" | "Eb" | "Bb" | "F";

export type CircleKeyItem = {
  key: CircleKey;
  x: string;
  y: string;
};

export type CircleProps = {
  selectedKey?: CircleKey;
  onKeySelect?: (key: CircleKey) => void;
  accentColor?: string;
  title?: string;
};
