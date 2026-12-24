import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { version } from './package.json' with { type: 'json' }

// The part of the web address after the domain. Change to '/' on a custom domain.
const basePath = '/diepenveense-lui/'

export default defineConfig({
  base: basePath,
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    VitePWA({
      // A new version is stored at once. src/update.ts decides when to show it.
      registerType: 'autoUpdate',
      injectRegister: false,
      workbox: { skipWaiting: true, clientsClaim: true },
      includeAssets: ['favicon.png', 'logo.webp'],
      // Phones download these once, when installing the app. The app does not use them.
      includeManifestIcons: false,
      manifest: {
        name: 'Diepenveense Lui',
        short_name: 'Diepenveense Lui',
        description: 'Privé-app voor een groep vrienden',
        lang: 'nl',
        display: 'standalone',
        // Keep these two in step with src/styles/theme.css.
        theme_color: '#ffd600',
        background_color: '#faf9f7',
        icons: [
          { src: 'logo-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'logo-512.png', sizes: '512x512', type: 'image/png' },
          // Android cuts this one into a circle or another shape, so the logo is smaller.
          { src: 'logo-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
