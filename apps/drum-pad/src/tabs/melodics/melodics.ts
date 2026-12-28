import { createMelodics } from "@connorjohnlind/midi";
import { harmony, transport } from "../../services.ts";
import { save, saved } from "../../settings.ts";

export const melodics = createMelodics(harmony, saved.melodics);
melodics.state.onChange((state) => save("melodics", state));
export const melodicsPlayer = transport.add(melodics.play);
