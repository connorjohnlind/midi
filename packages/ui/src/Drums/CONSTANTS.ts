export const DEFAULT_TOTAL_STEPS = 16;
export const DEFAULT_GROUP_SIZE = 4;
// The most steps a phone fits on one line.
export const MAX_STEPS_PER_LINE = 8;
export const DEFAULT_PLAYBACK_BPM = 120;

// Matches TOKENS.ANIMATION.SLIDE (0.22s) — how long a revealed row keeps its
// entrance-animation flag before it is cleared.
export const REVEAL_ANIMATION_MS = 220;

export const PULSE_ATTACK_MS = 90;
export const PULSE_HOLD_MS = 54;
export const PULSE_RELEASE_MS = 150;
// How far a pulse starts ahead of its hit, so that it peaks about when the hit is heard.
export const PULSE_LEAD_MS = 70;
// How often the pulses are checked against the player's clock, and how far off they may be.
export const PULSE_SYNC_INTERVAL_MS = 250;
export const PULSE_SYNC_TOLERANCE_MS = 12;
