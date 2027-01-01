import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import packageJson from './package.json' with { type: 'json' }

// The part of the web address after the domain. Change to '/' on a custom domain.
const basePath = '/diepenveense-lui/'

/**
 * Lets the page show something before the app starts: puts the styles in the
 * page itself, and starts the app right after the first picture is on the screen.
 */
function showPageFirst(): Plugin {
  return {
    name: 'show-page-first',
    enforce: 'post',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle = {} }) {
        return html
          .replace(/<link rel="stylesheet"[^>]*href="[^"]*?(assets\/[^"]+)">/g, (link, file) => {
            const styles = bundle[file]
            if (styles?.type !== 'asset') return link
            delete bundle[file]
            return `<style>${styles.source}</style>`
          })
          .replace(
            /<script type="module" crossorigin src="([^"]+)"><\/script>/,
            (_, app) => `<link rel="modulepreload" crossorigin href="${app}">
    <script type="module">
      const start = () => import('${app}')
      requestAnimationFrame(() => setTimeout(start))
      // A page in the background gets no picture. Starting twice does nothing.
      setTimeout(start, 200)
    </script>`,
          )
      },
    },
  }
}

export default defineConfig({
  base: basePath,
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
    __BUILT_AT__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    showPageFirst(),
    VitePWA({
      // A new version is stored at once. src/update.ts decides when to show it.
      registerType: 'autoUpdate',
      injectRegister: false,
      workbox: { skipWaiting: true, clientsClaim: true, importScripts: ['push-sw.js'] },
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
