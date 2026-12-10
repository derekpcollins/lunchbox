/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Serves /api/sync during `npm run dev`, with an in-memory store and the
 * household code "dev" (unless SYNC_CODE is set), so sync works locally.
 */
function devSyncApi(): Plugin {
  return {
    name: 'dev-sync-api',
    apply: 'serve',
    configureServer(server) {
      process.env.SYNC_CODE ??= 'dev'
      server.middlewares.use('/api/sync', async (req, res) => {
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const mod = (await server.ssrLoadModule('/api/sync.ts')) as { POST: (r: Request) => Promise<Response> }
        const response = await mod.POST(
          new Request(`http://localhost${req.url ?? ''}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
          }),
        )
        res.statusCode = response.status
        response.headers.forEach((value, key) => res.setHeader(key, value))
        res.end(await response.text())
      })
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    devSyncApi(),
    // Precaches the built app so it loads with no network, and makes it installable.
    VitePWA({
      registerType: 'autoUpdate',
      // Icons are already covered by workbox.globPatterns below.
      includeManifestIcons: false,
      manifest: {
        name: 'Lunchbox',
        short_name: 'Lunchbox',
        description: 'Plan the lunch box and snack box each weekday morning.',
        theme_color: '#FDBC02',
        background_color: '#FBF3E2',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        orientation: 'portrait',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Cache every built file, icons included, so the whole app works offline.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
  },
})
