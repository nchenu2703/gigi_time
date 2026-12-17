import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// base './' : l'appli fonctionne quel que soit le nom du dépôt GitHub Pages
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // enregistrement fait dans src/main.jsx
      includeAssets: ['apple-touch-icon.png', 'favicon.svg', 'gift-192.png', 'gift-512.png', 'gift-apple-touch-icon.png', 'manifest-cadeau.webmanifest'],
      manifest: {
        name: 'Gigi time',
        short_name: 'Gigi time',
        description: 'Suivi de films et séries',
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0e0f13',
        theme_color: '#0e0f13',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // La nouvelle version prend la main tout de suite, sans attendre la fermeture de l'appli
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        // La page d'installation du cadeau garde son propre HTML (nom et icône « Secret Santa »)
        navigateFallbackDenylist: [/\/cadeau\//],
        runtimeCaching: [
          {
            // Affiches TMDB gardées en cache pour l'affichage hors ligne
            urlPattern: /^https:\/\/image\.tmdb\.org\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tmdb-images',
              expiration: { maxEntries: 1500, maxAgeSeconds: 60 * 60 * 24 * 60 }
            }
          }
        ]
      }
    })
  ]
})
