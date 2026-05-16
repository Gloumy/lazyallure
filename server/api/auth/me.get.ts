import { requireCurrentUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await requireCurrentUser(event)
  return {
    id: user.id,
    stravaAthleteId: user.stravaAthleteId,
    firstname: user.firstname,
    lastname: user.lastname,
    username: user.username,
    profilePicture: user.profilePicture,
    backfillDone: user.backfillDone,
    backfillStatus: user.backfillStatus as 'idle' | 'running' | 'error',
    backfillError: user.backfillError,
  }
})
