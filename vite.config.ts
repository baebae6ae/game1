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
        // content hashes in the names so a new deploy never mixes with files a browser cached earlier
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
