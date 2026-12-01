import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The backend's port: 8000 for `npm run dev`, another one for the end-to-end tests.
const apiPort = process.env.ACCOUNTABLE_API_PORT ?? '8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    strictPort: true,
    // 127.0.0.1 rather than localhost, which Node can resolve to the IPv6 address uvicorn isn't listening on.
    proxy: { '/api': { target: `http://127.0.0.1:${apiPort}` } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Stylesheets stay out of the tests, but a test may read one as text (colors.test.ts reads index.css).
    css: { include: [/\.css\?raw$/] },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
})
