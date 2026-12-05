import react from '@vitejs/plugin-react'
import { sri } from 'vite-plugin-sri3'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), sri()],
  server: {
    // En développement, /api est redirigé vers Spring Boot (même origine => cookies et CSRF simplifiés)
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  test: {
    environment: 'jsdom',
  },
})