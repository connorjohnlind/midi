// Writes a single-file demo of the page with simulated MIDI to local/drum-pad-demo.html.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const read = (path, encoding = "utf8") => readFile(new URL(path, import.meta.url), encoding);

let css = await read("../public/style.css");
for (const font of ["Selawik-Regular", "Selawik-Semibold"]) {
  const data = await read(`../public/fonts/${font}.woff2`, "base64");
  css = css.replace(`fonts/${font}.woff2`, () => `data:font/woff2;base64,${data}`);
}

// Each module keeps its own scope, so names can repeat between files.
const modules = {
  "./clock.js": "../public/clock.js",
  "./engine.js": "../public/engine.js",
  "./knob.js": "../public/knob.js",
  "./pads.js": "../public/pads.js",
  "./timing.js": "../public/timing.js",
  "./sequencer.js": "../public/sequencer.js",
  "./sequencer-view.js": "../public/sequencer-view.js",
  "./midi-port.js": "./midi-port.js",
};
const wrapped = await Promise.all(Object.entries(modules).map(async ([name, path]) => wrap(name, await read(path))));
const script = `const modules = {};\n${wrapped.join("\n")}\n${linkImports(await read("../public/main.js"))}`;

const search =
  "A 4 by 4 drum pad and a four-line Euclidean sequencer that send MIDI notes. The sequencer follows the box's clock and has six knobs. Dark, with violet pads. This demo simulates MIDI and beeps instead.";

const demoStyle =
  "#demo-box { min-height: 44px; border: 1px dashed var(--border-hover); border-radius: 8px; background: none; color: var(--text-primary); font: inherit; font-weight: 600; }";

const html = (await read("../public/index.html"))
  .replace("</title>", () => ` demo</title>\n    <meta name="claude:search" content="${search}" />`)
  .replace(/ *<link rel="(manifest|icon)".*\n/g, "")
  .replace(/ *<a id="preview".*\n/, "")
  .replace(/<link rel="stylesheet".*>/, () => `<style>\n${css}${demoStyle}\n</style>`)
  .replace(
    "</main>",
    "  <p>Demo: MIDI is simulated, so notes beep here instead of playing your hardware.</p>\n    </main>",
  )
  .replace(/<script type="module"[\s\S]*<\/script>/, () => `<script type="module">\n${script}</script>`);

const out = new URL("../../../local/drum-pad-demo.html", import.meta.url);
await mkdir(new URL(".", out), { recursive: true });
await writeFile(out, html);
console.log(out.pathname);

function linkImports(source) {
  return source.replace(/^import (\{.*\}) from "(.*)";$/gm, 'const $1 = modules["$2"];');
}

function wrap(name, source) {
  const exported = [...source.matchAll(/^export (?:async )?(?:const|function|class) (\w+)/gm)].map(([, id]) => id);
  const body = linkImports(source).replace(/^export /gm, "");
  return `modules["${name}"] = (() => {\n${body}\nreturn { ${exported.join(", ")} };\n})();`;
}
