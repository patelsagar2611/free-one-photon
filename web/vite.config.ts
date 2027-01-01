import { defineConfig } from "vite";

export default defineConfig({
  // Makes every link relative, so the page works at whatever address GitHub Pages
  // gives it, in a folder or not.
  base: "./",

  // Leave this off. The minifier merges "font-stretch: 115%" into "font: ...", which
  // browsers reject, so the Bounce button loses its font. It only shows in the built
  // page, never in "npm run dev".
  build: { cssMinify: false },
});
