// Writes a single-file demo of the page with a simulated box to local/midi-demo.html.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build, type Rollup } from "vite";
import react from "@vitejs/plugin-react";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const OUT = path("../../../local/midi-demo.html");
const SEARCH =
  "A MIDI sequencer with drums, evolving melodic lines and chord loops, played from knobs. Dark, with violet controls. This demo simulates the box and plays simple sounds instead.";

const { output } = (await build({
  configFile: false,
  root: path(".."),
  logLevel: "warn",
  publicDir: false,
  plugins: [react()],
  resolve: {
    conditions: ["source", "module", "browser", "development|production"],
    alias: { "@connorjohnlind/midi/midi": path("midi-port.ts") },
  },
  define: { "import.meta.env.PROD": "false" },
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    cssCodeSplit: false,
    rollupOptions: { input: path("../src/main.tsx") },
  },
})) as Rollup.RollupOutput;

const script = output.find((file) => file.type === "chunk")!.code.replaceAll("</script", "<\\/script");
const css = output.find((file) => file.type === "asset" && file.fileName.endsWith(".css")) as Rollup.OutputAsset;
await mkdir(path("../../../local"), { recursive: true });
await writeFile(
  OUT,
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>midi demo</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="claude:search" content="${SEARCH}" />
    <style>${css.source}</style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module">${script}</script>
  </body>
</html>
`,
);
console.log(OUT);
