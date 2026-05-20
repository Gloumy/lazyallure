// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from 'node:url'

const variablesPath = fileURLToPath(
  new URL('./app/assets/styles/variables.scss', import.meta.url),
)

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  app: {
    head: {
      titleTemplate: (chunk) => (chunk ? `${chunk} · lazyallure` : 'lazyallure'),
    },
  },

  // App is auth-gated and personal — disable SSR for all pages to avoid
  // hydration headaches with Leaflet / Chart.js. Using `routeRules` rather
  // than the global `ssr: false` because the latter breaks vite's server entry
  // resolution in Nuxt 4.
  routeRules: {
    '/**': { ssr: false },
  },

  devServer: { port: 3003 },

  // Build a standalone Node server (.output/server/index.mjs) — run under PM2
  // in production. Listens on $PORT / $HOST.
  nitro: {
    preset: 'node-server',
  },

  modules: ['nuxt-auth-utils'],

  css: ['leaflet/dist/leaflet.css', '~/assets/styles/main.scss'],

  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: `@use "${variablesPath}" as *;\n`,
        },
      },
    },
  },

  runtimeConfig: {
    databaseUrl: '', // DATABASE_URL
    stravaWebhookVerifyToken: '', // STRAVA_WEBHOOK_VERIFY_TOKEN
    // nuxt-auth-utils picks up NUXT_OAUTH_STRAVA_CLIENT_ID / _SECRET and NUXT_SESSION_PASSWORD automatically
    session: {
      maxAge: 60 * 60 * 24 * 90, // 90 days — sessions survive browser restarts
    },
    public: {
      baseUrl: '', // BASE_URL
    },
  },
})
