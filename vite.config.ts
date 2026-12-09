/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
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
