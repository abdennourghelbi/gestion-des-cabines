import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: './', // CRUCIAL for Electron: allows assets to be loaded via relative paths on file:// protocol
  plugins: [react()],
  server: {
    port: 5176,        // Fixed port for Electron — avoids conflicts with Docker (5174) and default Vite (5173)
    strictPort: true,  // Fail immediately instead of silently picking a different port
    // Proxy /api/ and /media/ to Django in dev — mirrors production Nginx behavior.
    // This makes the relative URL '/api' work identically in dev and prod.
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom')) {
              return 'vendor';
            }
            if (id.includes('lucide-react') || id.includes('react-hot-toast')) {
              return 'ui';
            }
            if (id.includes('recharts')) {
              return 'charts';
            }
          }
        }
      }
    }
  }
})
