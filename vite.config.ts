import { defineConfig } from 'vite';

// base './' so the same build works on GitHub Pages (/game1/) and as a local file.
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 800,
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
