// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from 'node:url'

const variablesPath = fileURLToPath(
  new URL('./app/assets/styles/variables.scss', import.meta.url),
)

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  devServer: { port: 3003 },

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
