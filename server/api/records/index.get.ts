import { asc, eq, isNotNull } from 'drizzle-orm'
import { useDb } from '../../db'
import { activities, bestEfforts } from '../../db/schema'
import { requireCurrentUser } from '../../utils/auth'
import { slugifyDistance } from '../../../shared/utils/slug'
import type { RecordsListResponse, RecordEntry } from '../../../shared/types/records'

export default defineEventHandler(async (event): Promise<RecordsListResponse> => {
  const user = await requireCurrentUser(event)
  const db = useDb()

  const rows = await db
    .select({
      effortId: bestEfforts.id,
      name: bestEfforts.name,
      distance: bestEfforts.distance,
      elapsedTime: bestEfforts.elapsedTime,
      startDate: bestEfforts.startDate,
      activityId: activities.id,
      activityName: activities.name,
      sportType: activities.sportType,
    })
    .from(bestEfforts)
    .innerJoin(activities, eq(bestEfforts.activityId, activities.id))
    .where(eq(activities.userId, user.id))
    .orderBy(asc(bestEfforts.elapsedTime))

  // Group by name; first row (sorted by time asc) is the PR
  const byName = new Map<string, { best: typeof rows[0]; attempts: number }>()
  for (const row of rows) {
    if (!row.name || row.elapsedTime == null) continue
    const entry = byName.get(row.name)
    if (entry) {
      entry.attempts++
    } else {
      byName.set(row.name, { best: row, attempts: 1 })
    }
  }

  const items: RecordEntry[] = Array.from(byName.values())
    .map(({ best, attempts }) => ({
      name: best.name!,
      slug: slugifyDistance(best.name!),
      distance: best.distance,
      bestTime: best.elapsedTime,
      bestDate: best.startDate ? best.startDate.toISOString() : null,
      activityId: best.activityId,
      activityName: best.activityName,
      sportType: best.sportType,
      attempts,
    }))
    .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))

  return { items }
})
