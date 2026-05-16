import {
  pgTable,
  uuid,
  bigint,
  varchar,
  text,
  timestamp,
  doublePrecision,
  integer,
  boolean,
  serial,
  jsonb,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  stravaAthleteId: bigint('strava_athlete_id', { mode: 'number' }).notNull().unique(),
  username: varchar('username', { length: 255 }),
  firstname: varchar('firstname', { length: 255 }),
  lastname: varchar('lastname', { length: 255 }),
  profilePicture: text('profile_picture'),
  accessToken: text('access_token').notNull(),
  refreshToken: text('refresh_token').notNull(),
  tokenExpiresAt: timestamp('token_expires_at').notNull(),
  backfillDone: boolean('backfill_done').default(false).notNull(),
  backfillStatus: varchar('backfill_status', { length: 16 }).default('idle').notNull(),
  backfillError: text('backfill_error'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const activities = pgTable('activities', {
  id: bigint('id', { mode: 'number' }).primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }),
  sportType: varchar('sport_type', { length: 100 }),
  startDate: timestamp('start_date'),
  distance: doublePrecision('distance'),
  movingTime: integer('moving_time'),
  elapsedTime: integer('elapsed_time'),
  totalElevationGain: doublePrecision('total_elevation_gain'),
  averageSpeed: doublePrecision('average_speed'),
  maxSpeed: doublePrecision('max_speed'),
  averageHeartrate: doublePrecision('average_heartrate'),
  maxHeartrate: doublePrecision('max_heartrate'),
  averageCadence: doublePrecision('average_cadence'),
  sufferScore: integer('suffer_score'),
  score: doublePrecision('score'),
  mapPolyline: text('map_polyline'),
  startLatlng: doublePrecision('start_latlng').array(),
  private: boolean('private').default(false).notNull(),
  trainer: boolean('trainer').default(false).notNull(),
  commute: boolean('commute').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const segments = pgTable('segments', {
  id: bigint('id', { mode: 'number' }).primaryKey(),
  name: varchar('name', { length: 255 }),
  activityType: varchar('activity_type', { length: 100 }),
  distance: doublePrecision('distance'),
  averageGrade: doublePrecision('average_grade'),
  maximumGrade: doublePrecision('maximum_grade'),
  elevationHigh: doublePrecision('elevation_high'),
  elevationLow: doublePrecision('elevation_low'),
  totalElevationGain: doublePrecision('total_elevation_gain'),
  startLatlng: doublePrecision('start_latlng').array(),
  endLatlng: doublePrecision('end_latlng').array(),
})

export const bestEfforts = pgTable('best_efforts', {
  id: bigint('id', { mode: 'number' }).primaryKey(),
  activityId: bigint('activity_id', { mode: 'number' })
    .notNull()
    .references(() => activities.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }),
  distance: doublePrecision('distance'),
  elapsedTime: integer('elapsed_time'),
  movingTime: integer('moving_time'),
  startDate: timestamp('start_date'),
  prRank: integer('pr_rank'),
})

export const segmentEfforts = pgTable('segment_efforts', {
  // Strava effort IDs overflow JS Number (~1.9e18 > MAX_SAFE_INTEGER).
  // We don't reference them anywhere — re-sync deletes by activity_id and
  // reinserts — so a local serial PK is enough.
  id: serial('id').primaryKey(),
  activityId: bigint('activity_id', { mode: 'number' })
    .notNull()
    .references(() => activities.id, { onDelete: 'cascade' }),
  segmentId: bigint('segment_id', { mode: 'number' })
    .notNull()
    .references(() => segments.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }),
  elapsedTime: integer('elapsed_time'),
  movingTime: integer('moving_time'),
  startDate: timestamp('start_date'),
  distance: doublePrecision('distance'),
  averageHeartrate: doublePrecision('average_heartrate'),
  maxHeartrate: doublePrecision('max_heartrate'),
  averageWatts: doublePrecision('average_watts'),
  prRank: integer('pr_rank'),
  komRank: integer('kom_rank'),
})

export const activityStreams = pgTable('activity_streams', {
  activityId: bigint('activity_id', { mode: 'number' })
    .primaryKey()
    .references(() => activities.id, { onDelete: 'cascade' }),
  time: jsonb('time').$type<number[]>(),
  distance: jsonb('distance').$type<number[]>(),
  altitude: jsonb('altitude').$type<number[]>(),
  heartrate: jsonb('heartrate').$type<number[]>(),
  velocitySmooth: jsonb('velocity_smooth').$type<number[]>(),
  cadence: jsonb('cadence').$type<number[]>(),
  watts: jsonb('watts').$type<number[]>(),
  gradeSmooth: jsonb('grade_smooth').$type<number[]>(),
  fetchedAt: timestamp('fetched_at').defaultNow().notNull(),
})

export const splits = pgTable('splits', {
  id: serial('id').primaryKey(),
  activityId: bigint('activity_id', { mode: 'number' })
    .notNull()
    .references(() => activities.id, { onDelete: 'cascade' }),
  split: integer('split'),
  distance: doublePrecision('distance'),
  elapsedTime: integer('elapsed_time'),
  movingTime: integer('moving_time'),
  elevationDifference: doublePrecision('elevation_difference'),
  averageSpeed: doublePrecision('average_speed'),
  averageHeartrate: doublePrecision('average_heartrate'),
  averageGradeAdjustedSpeed: doublePrecision('average_grade_adjusted_speed'),
  paceZone: integer('pace_zone'),
})

export const usersRelations = relations(users, ({ many }) => ({
  activities: many(activities),
}))

export const activitiesRelations = relations(activities, ({ one, many }) => ({
  user: one(users, {
    fields: [activities.userId],
    references: [users.id],
  }),
  bestEfforts: many(bestEfforts),
  segmentEfforts: many(segmentEfforts),
  splits: many(splits),
}))

export const segmentsRelations = relations(segments, ({ many }) => ({
  efforts: many(segmentEfforts),
}))

export const bestEffortsRelations = relations(bestEfforts, ({ one }) => ({
  activity: one(activities, {
    fields: [bestEfforts.activityId],
    references: [activities.id],
  }),
}))

export const segmentEffortsRelations = relations(segmentEfforts, ({ one }) => ({
  activity: one(activities, {
    fields: [segmentEfforts.activityId],
    references: [activities.id],
  }),
  segment: one(segments, {
    fields: [segmentEfforts.segmentId],
    references: [segments.id],
  }),
}))

export const splitsRelations = relations(splits, ({ one }) => ({
  activity: one(activities, {
    fields: [splits.activityId],
    references: [activities.id],
  }),
}))

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Activity = typeof activities.$inferSelect
export type NewActivity = typeof activities.$inferInsert
export type Segment = typeof segments.$inferSelect
export type NewSegment = typeof segments.$inferInsert
export type BestEffort = typeof bestEfforts.$inferSelect
export type NewBestEffort = typeof bestEfforts.$inferInsert
export type SegmentEffort = typeof segmentEfforts.$inferSelect
export type NewSegmentEffort = typeof segmentEfforts.$inferInsert
export type Split = typeof splits.$inferSelect
export type NewSplit = typeof splits.$inferInsert
export type ActivityStreams = typeof activityStreams.$inferSelect
export type NewActivityStreams = typeof activityStreams.$inferInsert
