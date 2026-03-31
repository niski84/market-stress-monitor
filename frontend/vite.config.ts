import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In dev, proxy /api calls to the Go server so no CORS is needed.
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    // Ensure the Go server can serve SPA routes correctly.
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
})
