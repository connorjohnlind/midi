import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

/** Writes the service worker with the files this build made. */
const serviceWorker = (): Plugin => ({
  name: "service-worker",
  apply: "build",
  // After the pages are written.
  enforce: "post",
  generateBundle(_, bundle) {
    const built = Object.keys(bundle).filter((file) => !file.includes("preview"));
    const files = [...built, ...readdirSync(path("public")).filter((file) => file !== "preview")].sort();
    const contents = files.map((file) => {
      const output = bundle[file];
      if (!output) return readFileSync(path(`public/${file}`));
      return output.type === "chunk" ? output.code : output.source;
    });
    const version = contents
      .reduce((hash, content) => hash.update(content), createHash("sha256"))
      .digest("hex")
      .slice(0, 12);
    const source = readFileSync(path("src/sw.js"), "utf8")
      .replace("self.__FILES__", JSON.stringify(files))
      .replace("self.__VERSION__", JSON.stringify(version));
    this.emitFile({ type: "asset", fileName: "sw.js", source });
  },
});

export default defineConfig({
  plugins: [react(), serviceWorker()],
  base: "./",
  resolve: { conditions: ["source", "module", "browser", "development|production"] },
  build: { rollupOptions: { input: [path("index.html"), path("preview.html")] } },
  server: { host: true },
});
