import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
  },
  build: {
    // GitHub Pages publish folder (repo root /docs)
    outDir: '../docs',
    // docs/ also holds KE_HOACH_REFACTOR.md; don't let Vite wipe it
    emptyOutDir: false,
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/katex')) return 'katex';
          if (id.includes('node_modules/lucide-react')) return 'icons';
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/scheduler') ||
            id.includes('node_modules/@reduxjs') ||
            id.includes('node_modules/immer') ||
            id.includes('node_modules/reselect')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
});
