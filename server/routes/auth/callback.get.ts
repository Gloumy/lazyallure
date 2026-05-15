import { eq } from 'drizzle-orm'
import { useDb } from '../../db'
import { users } from '../../db/schema'

export default defineOAuthStravaEventHandler({
  config: {
    scope: ['activity:read_all'],
    approvalPrompt: 'auto',
  },

  async onSuccess(event, { user: stravaUser, tokens }) {
    const db = useDb()
    const tokenExpiresAt = new Date(tokens.expires_at * 1000)

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.stravaAthleteId, stravaUser.id))
      .limit(1)

    let dbUser
    if (existing) {
      const [updated] = await db
        .update(users)
        .set({
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          tokenExpiresAt,
          firstname: stravaUser.firstname ?? existing.firstname,
          lastname: stravaUser.lastname ?? existing.lastname,
          username: stravaUser.username ?? existing.username,
          profilePicture: stravaUser.profile ?? existing.profilePicture,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.id))
        .returning()
      dbUser = updated
    } else {
      const [created] = await db
        .insert(users)
        .values({
          stravaAthleteId: stravaUser.id,
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          tokenExpiresAt,
          firstname: stravaUser.firstname ?? null,
          lastname: stravaUser.lastname ?? null,
          username: stravaUser.username ?? null,
          profilePicture: stravaUser.profile ?? null,
        })
        .returning()
      dbUser = created
    }

    await setUserSession(event, {
      user: {
        id: dbUser.id,
        stravaAthleteId: dbUser.stravaAthleteId,
        firstname: dbUser.firstname,
        lastname: dbUser.lastname,
        username: dbUser.username,
        profilePicture: dbUser.profilePicture,
      },
      loggedInAt: Date.now(),
    })

    return sendRedirect(event, '/')
  },

  onError(event, error) {
    console.error('[strava-oauth]', error)
    return sendRedirect(event, '/login?error=oauth')
  },
})
