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
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'logo.webp'],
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
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
