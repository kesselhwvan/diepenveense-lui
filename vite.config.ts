import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The part of the web address after the domain. Change to '/' on a custom domain.
const basePath = '/diepenveense-lui/'

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Vriendenapp',
        short_name: 'Vrienden',
        description: 'Privé-app voor een groep vrienden',
        lang: 'nl',
        display: 'standalone',
        // Keep these two in step with src/styles/theme.css.
        theme_color: '#1f5f8b',
        background_color: '#f5f6f8',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
