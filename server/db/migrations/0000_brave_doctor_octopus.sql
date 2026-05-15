CREATE TABLE "activities" (
	"id" bigint PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(255),
	"sport_type" varchar(100),
	"start_date" timestamp,
	"distance" double precision,
	"moving_time" integer,
	"elapsed_time" integer,
	"total_elevation_gain" double precision,
	"average_speed" double precision,
	"max_speed" double precision,
	"average_heartrate" double precision,
	"max_heartrate" double precision,
	"average_cadence" double precision,
	"suffer_score" integer,
	"score" double precision,
	"map_polyline" text,
	"start_latlng" double precision[],
	"private" boolean DEFAULT false NOT NULL,
	"trainer" boolean DEFAULT false NOT NULL,
	"commute" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "best_efforts" (
	"id" bigint PRIMARY KEY NOT NULL,
	"activity_id" bigint NOT NULL,
	"name" varchar(100),
	"distance" double precision,
	"elapsed_time" integer,
	"moving_time" integer,
	"start_date" timestamp,
	"pr_rank" integer
);
--> statement-breakpoint
CREATE TABLE "segment_efforts" (
	"id" bigint PRIMARY KEY NOT NULL,
	"activity_id" bigint NOT NULL,
	"segment_id" bigint NOT NULL,
	"name" varchar(255),
	"elapsed_time" integer,
	"moving_time" integer,
	"start_date" timestamp,
	"distance" double precision,
	"average_heartrate" double precision,
	"max_heartrate" double precision,
	"average_watts" double precision,
	"pr_rank" integer,
	"kom_rank" integer
);
--> statement-breakpoint
CREATE TABLE "segments" (
	"id" bigint PRIMARY KEY NOT NULL,
	"name" varchar(255),
	"activity_type" varchar(100),
	"distance" double precision,
	"average_grade" double precision,
	"maximum_grade" double precision,
	"elevation_high" double precision,
	"elevation_low" double precision,
	"total_elevation_gain" double precision,
	"start_latlng" double precision[],
	"end_latlng" double precision[]
);
--> statement-breakpoint
CREATE TABLE "splits" (
	"id" serial PRIMARY KEY NOT NULL,
	"activity_id" bigint NOT NULL,
	"split" integer,
	"distance" double precision,
	"elapsed_time" integer,
	"moving_time" integer,
	"elevation_difference" double precision,
	"average_speed" double precision,
	"average_heartrate" double precision,
	"average_grade_adjusted_speed" double precision,
	"pace_zone" integer
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"strava_athlete_id" bigint NOT NULL,
	"username" varchar(255),
	"firstname" varchar(255),
	"lastname" varchar(255),
	"profile_picture" text,
	"access_token" text NOT NULL,
	"refresh_token" text NOT NULL,
	"token_expires_at" timestamp NOT NULL,
	"backfill_done" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_strava_athlete_id_unique" UNIQUE("strava_athlete_id")
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "best_efforts" ADD CONSTRAINT "best_efforts_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "segment_efforts" ADD CONSTRAINT "segment_efforts_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "segment_efforts" ADD CONSTRAINT "segment_efforts_segment_id_segments_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."segments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "splits" ADD CONSTRAINT "splits_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;