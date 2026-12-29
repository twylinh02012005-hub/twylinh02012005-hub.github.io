import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Khuôn của bảng tính Excel.
  assetsInclude: ['**/*.xlsx'],
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Mỗi nhóm kéo theo cả thư viện nó dùng, nên react-vendor phải được chọn trước icons.
          // [\\/] khớp dấu phân cách đường dẫn của cả Windows lẫn Linux.
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|react-redux|react-router|scheduler|@reduxjs|redux|redux-thunk|immer|reselect|use-sync-external-store)[\\/]/,
              priority: 40,
            },
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 30 },
            { name: 'katex', test: /node_modules[\\/]katex[\\/]/, priority: 20 },
            { name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
});
