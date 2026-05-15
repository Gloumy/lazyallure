import { useDb } from '../server/db'
import { users } from '../server/db/schema'
import { runBackfill } from '../server/utils/backfill'

async function main(): Promise<void> {
  const userIdArg = process.argv[2]
  const db = useDb()
  const allUsers = await db.select().from(users)

  if (allUsers.length === 0) {
    console.error('No users in DB. Sign in via /login first.')
    process.exit(1)
  }

  const user = userIdArg
    ? allUsers.find((u) => u.id === userIdArg)
    : allUsers[0]

  if (!user) {
    console.error(`User ${userIdArg} not found.`)
    process.exit(1)
  }

  console.log(
    `Backfill for ${user.firstname ?? '?'} ${user.lastname ?? ''} (${user.id})`,
  )

  const { total, failed } = await runBackfill(user, {
    onPage: (page, count) => console.log(`Page ${page} → ${count} activities`),
    onProgress: (n) => {
      if (n % 10 === 0) console.log(`  ... ${n} synced`)
    },
  })

  console.log(`Done. ${total} synced, ${failed} failed.`)
  process.exit(0)
}

main().catch((err) => {
  console.error('Backfill failed:', err)
  process.exit(1)
})
