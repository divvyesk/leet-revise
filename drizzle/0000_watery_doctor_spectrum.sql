CREATE TYPE "public"."attempt_source" AS ENUM('extension', 'graphql_backfill', 'manual');--> statement-breakpoint
CREATE TYPE "public"."complexity" AS ENUM('o_1', 'o_log_n', 'o_n', 'o_n_log_n', 'o_n_squared', 'o_2_n', 'o_n_factorial');--> statement-breakpoint
CREATE TYPE "public"."difficulty" AS ENUM('easy', 'medium', 'hard');--> statement-breakpoint
CREATE TYPE "public"."fsrs_state" AS ENUM('new', 'learning', 'review', 'relearning');--> statement-breakpoint
CREATE TYPE "public"."grade" AS ENUM('again', 'hard', 'good', 'easy');--> statement-breakpoint
CREATE TYPE "public"."review_mode" AS ENUM('recall', 'resolve', 'transfer');--> statement-breakpoint
CREATE TABLE "accounts" (
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"provider_account_id" text NOT NULL,
	"refresh_token" text,
	"access_token" text,
	"expires_at" integer,
	"token_type" text,
	"scope" text,
	"id_token" text,
	"session_state" text,
	CONSTRAINT "accounts_provider_provider_account_id_pk" PRIMARY KEY("provider","provider_account_id")
);
--> statement-breakpoint
CREATE TABLE "attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"problem_slug" text NOT NULL,
	"code" text,
	"language" text,
	"status" text DEFAULT 'Accepted' NOT NULL,
	"runtime_ms" integer,
	"memory_mb" real,
	"submitted_at" timestamp with time zone NOT NULL,
	"review_session_id" text,
	"telemetry_json" jsonb,
	"source" "attempt_source" NOT NULL,
	"self_reported_grade" "grade",
	"external_url" text,
	"superseded_by_attempt_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extension_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "notes" (
	"user_id" text NOT NULL,
	"problem_slug" text NOT NULL,
	"approach_md" text,
	"stated_time_cx" "complexity",
	"stated_space_cx" "complexity",
	"justification_md" text,
	"complexity_verified" boolean,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notes_user_id_problem_slug_pk" PRIMARY KEY("user_id","problem_slug")
);
--> statement-breakpoint
CREATE TABLE "pattern_states" (
	"user_id" text NOT NULL,
	"pattern_slug" text NOT NULL,
	"stability" real,
	"difficulty" real,
	"retrievability_at_last_review" real,
	"last_reviewed_at" timestamp with time zone,
	"due_at" timestamp with time zone,
	"lapses" integer DEFAULT 0 NOT NULL,
	"review_count" integer DEFAULT 0 NOT NULL,
	"state" "fsrs_state" DEFAULT 'new' NOT NULL,
	"last_transfer_check_at" timestamp with time zone,
	CONSTRAINT "pattern_states_user_id_pattern_slug_pk" PRIMARY KEY("user_id","pattern_slug")
);
--> statement-breakpoint
CREATE TABLE "patterns" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"template_code" text,
	"difficulty_tier" integer DEFAULT 1 NOT NULL,
	"prerequisite_slugs" text[] DEFAULT '{}' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "patterns_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "problem_states" (
	"user_id" text NOT NULL,
	"problem_slug" text NOT NULL,
	"first_solved_at" timestamp with time zone,
	"last_attempted_at" timestamp with time zone,
	"total_attempts" integer DEFAULT 0 NOT NULL,
	"best_runtime_ms" integer,
	"review_use_count" integer DEFAULT 0 NOT NULL,
	"last_used_as_review_at" timestamp with time zone,
	"is_burned" boolean DEFAULT false NOT NULL,
	"burned_at" timestamp with time zone,
	"stability" real,
	"difficulty_fsrs" real,
	"due_at" timestamp with time zone,
	"lapses" integer DEFAULT 0 NOT NULL,
	"review_count" integer DEFAULT 0 NOT NULL,
	"state" "fsrs_state" DEFAULT 'new' NOT NULL,
	CONSTRAINT "problem_states_user_id_problem_slug_pk" PRIMARY KEY("user_id","problem_slug")
);
--> statement-breakpoint
CREATE TABLE "problems" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"leetcode_id" integer,
	"canonical_patterns" text[] DEFAULT '{}' NOT NULL,
	"sheet_memberships" text[] DEFAULT '{}' NOT NULL,
	"optimal_time_cx" "complexity",
	"optimal_space_cx" "complexity",
	"estimated_minutes" integer,
	CONSTRAINT "problems_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "review_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"pattern_slug" text,
	"problem_slug" text,
	"mode" "review_mode" NOT NULL,
	"derived_grade" "grade" NOT NULL,
	"grade_inputs_json" jsonb,
	"confidence" real DEFAULT 1 NOT NULL,
	"source" "attempt_source" NOT NULL,
	"reviewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"elapsed_stability" real,
	"new_stability" real,
	"review_session_id" text,
	"elapsed_minutes" integer
);
--> statement-breakpoint
CREATE TABLE "review_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"planned_items_json" jsonb,
	"budget_minutes" integer,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"abandoned_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"session_token" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sheets" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"ordered_problem_slugs" text[] DEFAULT '{}' NOT NULL,
	CONSTRAINT "sheets_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"email" text,
	"email_verified" timestamp with time zone,
	"image" text,
	"leetcode_username" text,
	"leetcode_verified_at" timestamp with time zone,
	"daily_capacity_minutes" integer DEFAULT 60 NOT NULL,
	"capacity_by_weekday" jsonb,
	"target_retention" real DEFAULT 0.9 NOT NULL,
	"interview_date" timestamp with time zone,
	"active_sheet_slug" text,
	"burn_threshold" integer DEFAULT 3 NOT NULL,
	"onboarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification_tokens" (
	"identifier" text NOT NULL,
	"token" text NOT NULL,
	"expires" timestamp with time zone NOT NULL,
	CONSTRAINT "verification_tokens_identifier_token_pk" PRIMARY KEY("identifier","token")
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extension_tokens" ADD CONSTRAINT "extension_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pattern_states" ADD CONSTRAINT "pattern_states_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem_states" ADD CONSTRAINT "problem_states_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_logs" ADD CONSTRAINT "review_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_sessions" ADD CONSTRAINT "review_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "attempts_dedupe_idx" ON "attempts" USING btree ("user_id","problem_slug","submitted_at");--> statement-breakpoint
CREATE INDEX "attempts_user_problem_idx" ON "attempts" USING btree ("user_id","problem_slug");--> statement-breakpoint
CREATE INDEX "attempts_user_submitted_idx" ON "attempts" USING btree ("user_id","submitted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "extension_tokens_hash_idx" ON "extension_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "extension_tokens_user_idx" ON "extension_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "pattern_states_due_idx" ON "pattern_states" USING btree ("user_id","due_at");--> statement-breakpoint
CREATE INDEX "problem_states_due_idx" ON "problem_states" USING btree ("user_id","due_at");--> statement-breakpoint
CREATE INDEX "problems_difficulty_idx" ON "problems" USING btree ("difficulty");--> statement-breakpoint
CREATE INDEX "review_logs_user_reviewed_idx" ON "review_logs" USING btree ("user_id","reviewed_at");--> statement-breakpoint
CREATE INDEX "review_logs_pattern_idx" ON "review_logs" USING btree ("user_id","pattern_slug");--> statement-breakpoint
CREATE INDEX "review_sessions_user_idx" ON "review_sessions" USING btree ("user_id","started_at");