// Manage the Strava push subscription (webhook).
//   npm run webhook -- status   show the current subscription
//   npm run webhook -- create   register the callback (replaces any existing)
//   npm run webhook -- delete   remove the current subscription
//
// Strava allows exactly one subscription per application and validates the
// callback synchronously, so BASE_URL must be publicly reachable.
import {
  getWebhookSubscription,
  createWebhookSubscription,
  deleteWebhookSubscription,
} from '../server/utils/strava'

const BASE_URL = process.env.BASE_URL
const VERIFY_TOKEN = process.env.NUXT_STRAVA_WEBHOOK_VERIFY_TOKEN

function callbackUrl(): string {
  if (!BASE_URL) {
    console.error('BASE_URL is not set in .env')
    process.exit(1)
  }
  return `${BASE_URL.replace(/\/$/, '')}/api/webhook`
}

async function status(): Promise<void> {
  const sub = await getWebhookSubscription()
  if (!sub) {
    console.log('No webhook subscription registered.')
    return
  }
  console.log('Webhook subscription:')
  console.log(`  id:           ${sub.id}`)
  console.log(`  callback_url: ${sub.callback_url}`)
  console.log(`  created_at:   ${sub.created_at}`)
  console.log(`  updated_at:   ${sub.updated_at}`)
}

async function create(): Promise<void> {
  if (!VERIFY_TOKEN) {
    console.error('NUXT_STRAVA_WEBHOOK_VERIFY_TOKEN is not set in .env')
    process.exit(1)
  }
  const url = callbackUrl()

  if (url.includes('localhost') || url.includes('127.0.0.1')) {
    console.error(
      `Callback URL ${url} is not publicly reachable.\n` +
        'Strava validates the callback synchronously — point BASE_URL at a ' +
        'public domain or an ngrok/cloudflared tunnel before running create.',
    )
    process.exit(1)
  }

  const existing = await getWebhookSubscription()
  if (existing) {
    if (existing.callback_url === url) {
      console.log(
        `Subscription already exists for ${url} (id ${existing.id}). Nothing to do.`,
      )
      return
    }
    console.log(
      `Replacing existing subscription ${existing.id} (${existing.callback_url})…`,
    )
    await deleteWebhookSubscription(existing.id)
  }

  const sub = await createWebhookSubscription(url, VERIFY_TOKEN)
  console.log(`Webhook subscription created: id ${sub.id} → ${url}`)
}

async function remove(): Promise<void> {
  const sub = await getWebhookSubscription()
  if (!sub) {
    console.log('No webhook subscription to delete.')
    return
  }
  await deleteWebhookSubscription(sub.id)
  console.log(`Deleted webhook subscription ${sub.id}.`)
}

async function main(): Promise<void> {
  const cmd = process.argv[2]
  switch (cmd) {
    case 'status':
      await status()
      break
    case 'create':
      await create()
      break
    case 'delete':
      await remove()
      break
    default:
      console.error('Usage: npm run webhook -- <status|create|delete>')
      process.exit(1)
  }
  process.exit(0)
}

main().catch((err) => {
  console.error('Webhook command failed:', err instanceof Error ? err.message : err)
  process.exit(1)
})
