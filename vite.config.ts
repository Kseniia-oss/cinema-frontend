import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    license: { fileName: 'THIRD-PARTY-LICENSES.txt' },
    rolldownOptions: { output: { comments: false } },
  },
})
