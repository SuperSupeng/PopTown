import { checkWebTree } from './scripts/public-files.mjs'
import { streetDocuments } from './shared/routes.mjs'
import { defineConfig } from 'vite'
import { attachBay } from './server/bay-room.mjs'
import { attachCupAPI } from './server/cup-api.mjs'
import react from '@vitejs/plugin-react'

const townApiTarget = process.env.POPTOWN_API_ORIGIN || 'http://127.0.0.1:8790'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'poptown-bay',
      configResolved(config) {
        if (config.publicDir) checkWebTree(config.publicDir)
        config.server.fs.deny.push(
          '**/.private/**',
          '**/.agents/**',
          '**/.codex/**',
          '**/.dev.vars*',
          '**/*.db*',
          '**/.wrangler/**',
          '**/.art-sources/**',
          '**/release/**',
          '**/*.sqlite*',
        )
      },
      configureServer(server) {
        const api = attachCupAPI(server)
        attachBay(server.httpServer, api.connect)
      },
      configurePreviewServer(server) {
        const api = attachCupAPI(server)
        attachBay(server.httpServer, api.connect)
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5176,
    strictPort: false,
    proxy: {
      '/api': { target: townApiTarget, changeOrigin: false },
      '/mcp': { target: townApiTarget, changeOrigin: false },
      ...Object.fromEntries(
        streetDocuments.map((path) => [path, { target: townApiTarget, changeOrigin: false }]),
      ),
      '/ws': { target: townApiTarget, ws: true, changeOrigin: false },
    },
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
    // Phaser (~1.47 MB) is split into its own chunk and lazy-loaded only on /main and /screen.
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser/')) return 'phaser'
        },
      },
    },
  },
})
