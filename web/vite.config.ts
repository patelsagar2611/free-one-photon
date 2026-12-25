import { defineConfig } from "vite";

export default defineConfig({
  // Makes every link relative, so the page works at whatever address GitHub Pages
  // gives it: /FreeOnePhoton/ now, or /free-one-photon/ if the repo is renamed.
  base: "./",

  // Leave this off. The minifier merges "font-stretch: 115%" into "font: ...", which
  // browsers reject, so the Bounce button loses its font. It only shows in the built
  // page, never in "npm run dev".
  build: { cssMinify: false },
});
