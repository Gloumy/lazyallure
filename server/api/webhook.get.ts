export default defineEventHandler((event) => {
  const query = getQuery(event)
  const config = useRuntimeConfig()

  const mode = query['hub.mode']
  const token = query['hub.verify_token']
  const challenge = query['hub.challenge']

  if (
    mode === 'subscribe' &&
    typeof token === 'string' &&
    token === config.stravaWebhookVerifyToken &&
    typeof challenge === 'string'
  ) {
    return { 'hub.challenge': challenge }
  }

  throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
})
