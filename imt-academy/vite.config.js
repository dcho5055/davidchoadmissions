import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        ko: resolve(__dirname, 'ko/index.html'),
        start: resolve(__dirname, 'start/index.html'),
        koStart: resolve(__dirname, 'ko/start/index.html'),
        portal: resolve(__dirname, 'portal/index.html'),
        admin: resolve(__dirname, 'admin/index.html'),
        tutor: resolve(__dirname, 'tutor/index.html'),
      },
    },
  },
})
