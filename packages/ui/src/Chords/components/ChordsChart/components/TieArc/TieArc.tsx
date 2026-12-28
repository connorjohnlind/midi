import { styles } from "../../../../styles/Chords.styles.ts";

export const TieArc = () => (
  <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true" style={styles.tie}>
    <path d="M1 1 Q5 6 9 1" stroke="currentColor" strokeWidth="1" strokeLinecap="round" fill="none" />
  </svg>
);

TieArc.displayName = "TieArc";
