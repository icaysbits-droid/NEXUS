import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    watch: {
      usePolling: true,
    },
  },
  build: {
    // El JS se divide por rol/pantalla (React.lazy) y exceljs/jspdf/html2canvas se cargan con
    // import() al exportar. El CSS se queda en una sola hoja (~13 KB gzip), cargada al inicio y en
    // el orden fijo que marca App.jsx, para que la cascada no dependa de qué pantalla se abrió primero.
    cssCodeSplit: false,
  },
})
