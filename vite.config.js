import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Set BASE_PATH at build time, e.g. BASE_PATH=/anthropic-interview-prep/ npm run build
// Defaults to '/' for local dev.
const base = process.env.BASE_PATH || '/'

export default defineConfig({
  base,
  plugins: [react()],
})
