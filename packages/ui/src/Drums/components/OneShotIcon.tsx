import { Repeat, Slash } from "lucide-react";
import { styles } from "../styles/Drums.styles.ts";

type OneShotIconProps = {
  size: number;
};

export const OneShotIcon = ({ size }: OneShotIconProps) => (
  <span style={styles.iconOverlayWrap}>
    <Repeat size={size} style={styles.rowRevealIconStatic} />
    <Slash size={size} style={styles.iconOverlaySlash} />
  </span>
);

OneShotIcon.displayName = "OneShotIcon";
