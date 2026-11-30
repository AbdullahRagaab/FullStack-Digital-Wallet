import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The browser calls /api on its own site. In dev and preview, forward it to the backend,
// the same way the production host does.
const apiTarget = process.env.DEV_API_TARGET || 'http://localhost:5000';
const proxy = { '/api': { target: apiTarget, changeOrigin: false } };

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy,
  },
  preview: { proxy },
});

