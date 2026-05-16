CREATE TABLE "activity_streams" (
	"activity_id" bigint PRIMARY KEY NOT NULL,
	"time" jsonb,
	"distance" jsonb,
	"altitude" jsonb,
	"heartrate" jsonb,
	"velocity_smooth" jsonb,
	"cadence" jsonb,
	"watts" jsonb,
	"grade_smooth" jsonb,
	"fetched_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_streams" ADD CONSTRAINT "activity_streams_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;