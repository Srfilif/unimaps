import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    watch: {
      // Bind-mounted sources inside Docker Desktop need polling for HMR.
      usePolling: process.env.VITE_USE_POLLING === 'true',
    },
    proxy: {
      // `pnpm dev` runs the API alongside Vite; keep the browser same-origin.
      '/api': {
        target: process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:5174',
      },
    },
  },
  preview: {
    host: true,
    port: 4173,
    strictPort: true,
  },
  optimizeDeps: {
    include: ['leaflet', 'leaflet.markercluster', 'zustand'],
  },
  build: {
    // Production source maps are intentionally disabled: the app ships to the
    // public web and source maps would expose the full source tree.
    sourcemap: false,
    target: 'es2022',
    rollupOptions: {
      output: {
        // Long-lived vendor chunks survive app-only deploys (assets are served
        // immutable for a year). leaflet.heat stays a lazy chunk.
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react';
          if (/[\\/]node_modules[\\/](leaflet|leaflet\.markercluster)[\\/]/.test(id)) return 'leaflet';
          if (/[\\/]node_modules[\\/]zustand[\\/]/.test(id)) return 'state';
          if (/[\\/]node_modules[\\/]fuse\.js[\\/]/.test(id)) return 'search';
          return undefined;
        },
      },
    },
  },
});
