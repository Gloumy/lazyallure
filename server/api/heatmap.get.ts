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
    .filter((r): r is { id: number; sportType: string | null; polyline: string } =>
      r.polyline != null && r.polyline.length > 0,
    )
    .map((r) => ({ id: r.id, sportType: r.sportType, polyline: r.polyline }))

  return { items }
})
