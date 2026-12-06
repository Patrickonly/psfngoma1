import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// React 19 + Vite. Dev server on :3000, API proxied to the Express backend on :4000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    host: true,
    proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: true } },
  },
  preview: { port: 3000 },
  build: { chunkSizeWarningLimit: 1600 },
});
