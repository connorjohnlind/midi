// Draws the Chords mock once per chord of every loop, plus four full-page stills. Writes to local/chords/.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = fileURLToPath(new URL("../../local/chords", import.meta.url));
const STILLS = {
  "chords-1-doors": ["1-plain-to-strange", 2, 3],
  "chords-2-pin": ["2-one-held-note", 0, 2],
  "chords-3-shift": ["3-one-shape-sliding", 0, 1],
  "chords-4-line": ["4-the-creeping-line", 0, 2],
};

const loops = JSON.parse(fs.readFileSync(new URL("loops.json", import.meta.url), "utf8"));
fs.mkdirSync(path.join(OUT, "frames"), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 393, height: 770 }, deviceScaleFactor: 2 });
await page.goto(new URL("../mock/chords.html", import.meta.url).href);
await page.evaluate(() => document.fonts.ready);
const show = (name, pass, chord) =>
  page.evaluate((args) => show(...args), [name, loops[name], pass, chord, pass + 1]);

const frames = {};
for (const [name, loop] of Object.entries(loops)) {
  frames[name] = [];
  for (const [pass, chords] of loop.passes.entries()) {
    for (const chord of chords.keys()) {
      const { X, top, h } = await show(name, pass, chord);
      const file = `frames/${name}-${pass}-${chord}.png`;
      await page.screenshot({ path: path.join(OUT, file) });
      frames[name].push({ file, column: X[chord], top, height: h });
    }
  }
}
fs.writeFileSync(path.join(OUT, "frames.json"), JSON.stringify(frames));

for (const [still, view] of Object.entries(STILLS)) {
  await show(...view);
  await page.screenshot({ path: path.join(OUT, `${still}.png`), fullPage: true });
}
await browser.close();
