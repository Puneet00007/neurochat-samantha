import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 8080,
    allowedHosts: true,
    fs: { allow: ['..'] }, // allow importing nanban/shared/*.mjs (single source of truth)
    proxy: {
      '/api': 'http://localhost:8081',
    },
  },
})
