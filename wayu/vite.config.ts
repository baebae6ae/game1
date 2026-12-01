import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

// the AdSense client id from ads.config.json, for the site-verification tag in index.html (%VITE_ADSENSE_CLIENT%)
const ads = JSON.parse(readFileSync(new URL('./ads.config.json', import.meta.url), 'utf8'));
process.env.VITE_ADSENSE_CLIENT = ads.client || '';

// 와유 — a separate page from the action game. It keeps its own root and config so the game's build is untouched.
// Output goes to dist/wayu/, so after the game's own build both can be served from one site (…/wayu/).
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  build: {
    outDir: fileURLToPath(new URL('../dist/wayu', import.meta.url)),
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
    target: 'es2020',
    rollupOptions: { output: { entryFileNames: 'assets/[name]-[hash].js', chunkFileNames: 'assets/[name]-[hash].js', assetFileNames: 'assets/[name]-[hash][extname]' } },
  },
  server: { port: 5174 },
});
