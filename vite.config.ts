import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '^/(api|swagger|chatHub)(/|$|[?])': {
        target: 'https://cinemaproject-bcg8hrafhhcjbwad.norwayeast-01.azurewebsites.net',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  build: {
    license: { fileName: 'THIRD-PARTY-LICENSES.txt' },
    rolldownOptions: { output: { comments: false } },
  },
})
