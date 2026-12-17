import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // While developing, the Java server answers these addresses.
    proxy: {
      '/api': 'http://localhost:8080',
      '/uploads': 'http://localhost:8080',
    },
  },
  build: {
    // "npm run build" puts the website inside the Java app, so one program serves everything.
    outDir: '../backend/src/main/resources/static',
    emptyOutDir: true,
  },
})
