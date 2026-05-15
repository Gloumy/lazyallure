// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  css: ['~/assets/styles/main.scss'],

  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: '@use "~/assets/styles/variables" as *;',
        },
      },
    },
  },

  runtimeConfig: {
    databaseUrl: '', // DATABASE_URL
    stravaClientId: '', // STRAVA_CLIENT_ID
    stravaClientSecret: '', // STRAVA_CLIENT_SECRET
    stravaWebhookVerifyToken: '', // STRAVA_WEBHOOK_VERIFY_TOKEN
    sessionSecret: '', // NUXT_SESSION_SECRET
    public: {
      baseUrl: '', // BASE_URL
    },
  },
})
