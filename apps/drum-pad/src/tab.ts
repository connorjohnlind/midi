import { createValue } from "@connorjohnlind/midi";
import { save, saved } from "./settings.ts";

export const TAB_OPTIONS = [
  { value: "drums", label: "Drums" },
  { value: "bass", label: "Bass" },
  { value: "chords", label: "Chords" },
  { value: "melodics", label: "Melody" },
] as const;
export type TabName = (typeof TAB_OPTIONS)[number]["value"];

/** The tab shown, on the page and on an E16's screen. */
export const tab = createValue<TabName>(TAB_OPTIONS.find(({ value }) => value === saved.tab)?.value ?? "drums");

export function chooseTab(name: TabName) {
  if (name === tab.get()) return;
  tab.set(name);
  save("tab", name);
}
export const labelOf = (name: TabName) => TAB_OPTIONS.find(({ value }) => value === name)!.label;
