import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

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
