import { and, eq, isNotNull, ne } from 'drizzle-orm'
import { useDb } from '../db'
import { activities } from '../db/schema'
import { requireCurrentUser } from '../utils/auth'
import type { HeatmapResponse } from '../../shared/types/heatmap'

export default defineEventHandler(async (event): Promise<HeatmapResponse> => {
  const user = await requireCurrentUser(event)
  const db = useDb()

  const rows = await db
    .select({
      id: activities.id,
      sportType: activities.sportType,
      polyline: activities.mapPolyline,
      name: activities.name,
      startDate: activities.startDate,
      distance: activities.distance,
      movingTime: activities.movingTime,
    })
    .from(activities)
    .where(
      and(
        eq(activities.userId, user.id),
        isNotNull(activities.mapPolyline),
        ne(activities.mapPolyline, ''),
      ),
    )

  const items = rows
    .filter((r) => r.polyline != null && r.polyline.length > 0)
    .map((r) => ({
      id: r.id,
      sportType: r.sportType,
      polyline: r.polyline!,
      name: r.name,
      startDate: r.startDate ? r.startDate.toISOString() : null,
      distance: r.distance,
      movingTime: r.movingTime,
    }))

  return { items }
})
