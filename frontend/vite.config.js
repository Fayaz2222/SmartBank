import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Production builds fall back to the deployed backend if VITE_API_URL was not
  // available at build time (Vite bakes this value into the bundle).
  define: command === 'build'
    ? {
        'import.meta.env.VITE_API_URL': JSON.stringify(
          process.env.VITE_API_URL || 'https://smartbank-backend.up.railway.app'
        ),
      }
    : {},
}))
