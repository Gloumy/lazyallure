import type { H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import { useDb } from '../db'
import { users, type User } from '../db/schema'

export async function requireCurrentUser(event: H3Event): Promise<User> {
  const session = await getUserSession(event)
  const userId = session.user?.id
  if (!userId) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
  const db = useDb()
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  if (!user) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
  return user
}
