import {
  pgTable,
  pgEnum,
  text,
  integer,
  real,
  boolean,
  timestamp,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

const uuid = () => crypto.randomUUID();

/* ------------------------------------------------------------------ enums */

export const difficultyEnum = pgEnum('difficulty', ['easy', 'medium', 'hard']);

export const attemptSourceEnum = pgEnum('attempt_source', [
  'extension',
  'graphql_backfill',
  'manual',
]);

export const gradeEnum = pgEnum('grade', ['again', 'hard', 'good', 'easy']);

export const fsrsStateEnum = pgEnum('fsrs_state', [
  'new',
  'learning',
  'review',
  'relearning',
]);

export const reviewModeEnum = pgEnum('review_mode', [
  'recall',
  'resolve',
  'transfer',
]);

// Stored as slugs; the UI maps these to O(1), O(log n), ... for display.
export const complexityEnum = pgEnum('complexity', [
  'o_1',
  'o_log_n',
  'o_n',
  'o_n_log_n',
  'o_n_squared',
  'o_2_n',
  'o_n_factorial',
]);

/* ------------------------------------------------------- auth.js core tables */

export const users = pgTable('users', {
  id: text('id').primaryKey().$defaultFn(uuid),

  // auth.js required columns
  name: text('name'),
  email: text('email').unique(),
  emailVerified: timestamp('email_verified', { withTimezone: true }),
  image: text('image'),

  // spec section 4
  leetcodeUsername: text('leetcode_username'),
  leetcodeVerifiedAt: timestamp('leetcode_verified_at', { withTimezone: true }),
  dailyCapacityMinutes: integer('daily_capacity_minutes').notNull().default(60),
  // per-weekday override, e.g. { "0": 30, "6": 120 }. Falls back to the column above.
  capacityByWeekday: jsonb('capacity_by_weekday'),
  targetRetention: real('target_retention').notNull().default(0.9),
  interviewDate: timestamp('interview_date', { withTimezone: true }),
  activeSheetSlug: text('active_sheet_slug'),
  burnThreshold: integer('burn_threshold').notNull().default(3),
  onboardedAt: timestamp('onboarded_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const accounts = pgTable(
  'accounts',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })]
);

export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  'verification_tokens',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })]
);

/* --------------------------------------------------------- extension tokens */

// Scoped tokens the extension stores in chrome.storage.local (spec 2).
// Only the hash is persisted; the plaintext is shown once at creation.
export const extensionTokens = pgTable(
  'extension_tokens',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    label: text('label'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('extension_tokens_hash_idx').on(t.tokenHash),
    index('extension_tokens_user_idx').on(t.userId),
  ]
);

/* ------------------------------------------------------- reference / catalog */

export const patterns = pgTable('patterns', {
  id: text('id').primaryKey().$defaultFn(uuid),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  templateCode: text('template_code'),
  difficultyTier: integer('difficulty_tier').notNull().default(1),
  prerequisiteSlugs: text('prerequisite_slugs').array().notNull().default([]),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const problems = pgTable(
  'problems',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    difficulty: difficultyEnum('difficulty').notNull(),
    leetcodeId: integer('leetcode_id'),
    canonicalPatterns: text('canonical_patterns').array().notNull().default([]),
    sheetMemberships: text('sheet_memberships').array().notNull().default([]),
    optimalTimeCx: complexityEnum('optimal_time_cx'),
    optimalSpaceCx: complexityEnum('optimal_space_cx'),
    estimatedMinutes: integer('estimated_minutes'),
  },
  (t) => [index('problems_difficulty_idx').on(t.difficulty)]
);

export const sheets = pgTable('sheets', {
  id: text('id').primaryKey().$defaultFn(uuid),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  orderedProblemSlugs: text('ordered_problem_slugs').array().notNull().default([]),
});

/* -------------------------------------------------------------- attempts log */

// Append-only. Every accepted submission is a new row, never an update (spec 4).
export const attempts = pgTable(
  'attempts',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    problemSlug: text('problem_slug').notNull(),
    code: text('code'),
    language: text('language'),
    status: text('status').notNull().default('Accepted'),
    runtimeMs: integer('runtime_ms'),
    memoryMb: real('memory_mb'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull(),
    reviewSessionId: text('review_session_id'),
    telemetryJson: jsonb('telemetry_json'),
    source: attemptSourceEnum('source').notNull(),
    selfReportedGrade: gradeEnum('self_reported_grade'),
    // The grade this attempt actually produced. review_logs only records
    // *reviews*, so without this the grade derived for a first solve would be
    // computed, applied to the schedule, and then lost.
    derivedGrade: gradeEnum('derived_grade'),
    gradeReason: text('grade_reason'),
    externalUrl: text('external_url'),
    supersededByAttemptId: text('superseded_by_attempt_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Idempotency: the extension retry queue will send duplicates (spec 2).
    uniqueIndex('attempts_dedupe_idx').on(
      t.userId,
      t.problemSlug,
      t.submittedAt
    ),
    index('attempts_user_problem_idx').on(t.userId, t.problemSlug),
    index('attempts_user_submitted_idx').on(t.userId, t.submittedAt),
  ]
);

/* ------------------------------------------------------ per-user solve state */

// Rotation bookkeeping (spec 5.4). Scheduling state lives on pattern_states
// from Phase 2 onward; the FSRS columns here drive the Phase 1 problem-level
// scheduler and stay useful afterwards for "is this instance stale".
export const problemStates = pgTable(
  'problem_states',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    problemSlug: text('problem_slug').notNull(),
    firstSolvedAt: timestamp('first_solved_at', { withTimezone: true }),
    lastAttemptedAt: timestamp('last_attempted_at', { withTimezone: true }),
    totalAttempts: integer('total_attempts').notNull().default(0),
    bestRuntimeMs: integer('best_runtime_ms'),

    // rotation
    reviewUseCount: integer('review_use_count').notNull().default(0),
    lastUsedAsReviewAt: timestamp('last_used_as_review_at', {
      withTimezone: true,
    }),
    isBurned: boolean('is_burned').notNull().default(false),
    burnedAt: timestamp('burned_at', { withTimezone: true }),

    // Phase 1 problem-level FSRS
    stability: real('stability'),
    difficultyFsrs: real('difficulty_fsrs'),
    dueAt: timestamp('due_at', { withTimezone: true }),
    lapses: integer('lapses').notNull().default(0),
    reviewCount: integer('review_count').notNull().default(0),
    state: fsrsStateEnum('state').notNull().default('new'),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.problemSlug] }),
    index('problem_states_due_idx').on(t.userId, t.dueAt),
  ]
);

// FSRS state lives HERE from Phase 2 (spec 4).
export const patternStates = pgTable(
  'pattern_states',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    patternSlug: text('pattern_slug').notNull(),
    stability: real('stability'),
    difficulty: real('difficulty'),
    retrievabilityAtLastReview: real('retrievability_at_last_review'),
    lastReviewedAt: timestamp('last_reviewed_at', { withTimezone: true }),
    dueAt: timestamp('due_at', { withTimezone: true }),
    lapses: integer('lapses').notNull().default(0),
    reviewCount: integer('review_count').notNull().default(0),
    state: fsrsStateEnum('state').notNull().default('new'),
    lastTransferCheckAt: timestamp('last_transfer_check_at', {
      withTimezone: true,
    }),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.patternSlug] }),
    index('pattern_states_due_idx').on(t.userId, t.dueAt),
  ]
);

/* ------------------------------------------------------------- review record */

export const reviewSessions = pgTable(
  'review_sessions',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    plannedItemsJson: jsonb('planned_items_json'),
    budgetMinutes: integer('budget_minutes'),
    startedAt: timestamp('started_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    abandonedAt: timestamp('abandoned_at', { withTimezone: true }),
  },
  (t) => [index('review_sessions_user_idx').on(t.userId, t.startedAt)]
);

export const reviewLogs = pgTable(
  'review_logs',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    patternSlug: text('pattern_slug'),
    problemSlug: text('problem_slug'),
    mode: reviewModeEnum('mode').notNull(),
    derivedGrade: gradeEnum('derived_grade').notNull(),
    // raw telemetry that produced the grade, for calibration debugging (spec 4)
    gradeInputsJson: jsonb('grade_inputs_json'),
    // 1.0 extension, 0.7/0.5 manual, 0.3 poller (spec 5.2)
    confidence: real('confidence').notNull().default(1),
    source: attemptSourceEnum('source').notNull(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    elapsedStability: real('elapsed_stability'),
    newStability: real('new_stability'),
    reviewSessionId: text('review_session_id'),
    elapsedMinutes: integer('elapsed_minutes'),
  },
  (t) => [
    index('review_logs_user_reviewed_idx').on(t.userId, t.reviewedAt),
    index('review_logs_pattern_idx').on(t.userId, t.patternSlug),
  ]
);

/* --------------------------------------------------------------------- notes */

export const notes = pgTable(
  'notes',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    problemSlug: text('problem_slug').notNull(),
    approachMd: text('approach_md'),
    statedTimeCx: complexityEnum('stated_time_cx'),
    statedSpaceCx: complexityEnum('stated_space_cx'),
    justificationMd: text('justification_md'),
    complexityVerified: boolean('complexity_verified'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.problemSlug] })]
);
