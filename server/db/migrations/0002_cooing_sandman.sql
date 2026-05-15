-- segment_efforts.id was a bigint based on Strava effort IDs, but those overflow
-- JavaScript's Number.MAX_SAFE_INTEGER (~9e15) — multiple distinct efforts ended
-- up colliding on the same truncated id at INSERT time. Switch to a local serial
-- PK; we never reference the Strava effort id elsewhere.
--
-- Existing rows are dropped because their ids are corrupt anyway. Re-running the
-- backfill will repopulate.
TRUNCATE TABLE "segment_efforts";
--> statement-breakpoint
ALTER TABLE "segment_efforts" DROP CONSTRAINT "segment_efforts_pkey";--> statement-breakpoint
ALTER TABLE "segment_efforts" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "segment_efforts" ADD COLUMN "id" serial PRIMARY KEY;
