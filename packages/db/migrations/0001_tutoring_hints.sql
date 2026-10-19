CREATE SCHEMA "tutoring";
--> statement-breakpoint
CREATE TABLE "tutoring"."hint_cache" (
	"key_hash" text PRIMARY KEY NOT NULL,
	"model" text NOT NULL,
	"text" text NOT NULL,
	"hits" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tutoring"."hint_events" (
	"id" text PRIMARY KEY NOT NULL,
	"learner_id" text NOT NULL,
	"session_id" text NOT NULL,
	"exercise_id" text NOT NULL,
	"kind" text NOT NULL,
	"level" integer NOT NULL,
	"source" text NOT NULL,
	"reason" text,
	"model" text,
	"input_tokens" integer,
	"output_tokens" integer,
	"latency_ms" integer,
	"helpful" boolean,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "hint_events_learner_created_idx" ON "tutoring"."hint_events" USING btree ("learner_id","created_at");--> statement-breakpoint
CREATE INDEX "hint_events_source_created_idx" ON "tutoring"."hint_events" USING btree ("source","created_at");