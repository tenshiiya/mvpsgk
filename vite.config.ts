import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Подготовить зависимости карты и её рабочего потока до открытия /cadastre.
  optimizeDeps: {
    include: ['@mapbox/vector-tile', 'pbf', 'comlink', 'idb-keyval', 'polygon-clipping', 'proj4'],
  },
  server: {
    host: true,
    port: 5173,
  },
})
