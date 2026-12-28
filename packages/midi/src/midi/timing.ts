// The middle of the range that fits two readings on a Digitakt II through a WIDI Core:
// 1/192 late at 60 BPM and 1/128 late at 85 BPM.
const USUAL_DELAY_MS = 22;
/** Boxes on a cable, and the H4MIDI WC on one. Over Bluetooth, the H4MIDI WC is named WIDI Core. */
const DIRECT_USB = /digitakt|digitone|h4midi/i;

/** The connection delay to make up for, in milliseconds. A box or interface on a cable isn't corrected. */
export function usualDelay(deviceName: string): number {
  return DIRECT_USB.test(deviceName) ? 0 : USUAL_DELAY_MS;
}
