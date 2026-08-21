import {
  fsrs,
  generatorParameters,
  createEmptyCard,
  Rating,
  State,
} from 'ts-fsrs';

const GRADE_TO_RATING = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

const STATE_TO_SLUG = {
  [State.New]: 'new',
  [State.Learning]: 'learning',
  [State.Review]: 'review',
  [State.Relearning]: 'relearning',
};

const SLUG_TO_STATE = {
  new: State.New,
  learning: State.Learning,
  review: State.Review,
  relearning: State.Relearning,
};

/**
 * Confidence weights per ingest path (spec 5.2).
 *
 * A low-confidence review still moves the schedule, just less, so a run of
 * self-reported successes cannot inflate stability the way an unweighted
 * update would. Damping fails safe: intervals stay shorter and the cost of
 * being wrong is a few extra reviews rather than silent forgetting.
 */
export const CONFIDENCE = {
  extension: 1.0,
  manual_detailed: 0.7, // manual entry with time taken and attempt count
  manual_basic: 0.5, // manual entry, grade only
  graphql_backfill: 0.3, // solve detected, nothing else known
};

export function confidenceFor({ source, hasTiming }) {
  if (source === 'extension') return CONFIDENCE.extension;
  if (source === 'graphql_backfill') return CONFIDENCE.graphql_backfill;
  return hasTiming ? CONFIDENCE.manual_detailed : CONFIDENCE.manual_basic;
}

function scheduler(targetRetention = 0.9) {
  return fsrs(
    generatorParameters({
      request_retention: targetRetention,
      // FSRS's short-term steps re-show a card minutes later. That is a
      // flashcard behaviour and it is wrong for this domain — nobody re-solves
      // a problem ten minutes after clearing it. Day-scale intervals only.
      enable_short_term: false,
      enable_fuzz: true,
    })
  );
}

/** Turn a persisted problem_states / pattern_states row into an FSRS card. */
export function toCard(row, { now = new Date() } = {}) {
  if (!row || row.state === 'new' || row.stability == null) {
    return createEmptyCard(now);
  }
  return {
    due: row.dueAt ?? now,
    stability: row.stability,
    difficulty: row.difficultyFsrs ?? row.difficulty ?? 0,
    elapsed_days: 0,
    scheduled_days: 0,
    reps: row.reviewCount ?? 0,
    lapses: row.lapses ?? 0,
    learning_steps: 0,
    state: SLUG_TO_STATE[row.state] ?? State.New,
    last_review: row.lastReviewedAt ?? row.lastAttemptedAt ?? undefined,
  };
}

/**
 * Apply one review.
 *
 * Damping is interpolation between the current stability and what FSRS
 * returned: `new_S = S_old + confidence * (S_fsrs - S_old)`. When the card
 * lands in Review the interval is recomputed from the damped stability, so a
 * damped update genuinely shortens the schedule rather than only changing a
 * stored number. Learning and relearning steps keep FSRS's own short-term due
 * date, since those are fixed minute-scale steps rather than stability-derived.
 */
export function applyReview({
  row,
  grade,
  confidence = 1,
  now = new Date(),
  targetRetention = 0.9,
}) {
  const rating = GRADE_TO_RATING[grade];
  if (rating == null) throw new Error(`unknown grade: ${grade}`);

  const f = scheduler(targetRetention);
  const card = toCard(row, { now });
  const { card: next } = f.next(card, now, rating);

  const previousStability = card.stability ?? 0;
  const dampedStability =
    previousStability + confidence * (next.stability - previousStability);

  let dueAt = next.due;
  if (next.state === State.Review) {
    const days = f.next_interval(dampedStability, next.elapsed_days ?? 0);
    dueAt = new Date(now.getTime() + days * 86_400_000);
  }

  // With short-term steps disabled FSRS returns straight to Review after a
  // lapse and never reports Relearning. The scheduler needs that state — it is
  // what suppresses dependent patterns (spec 5.3) — so derive it here: a failed
  // review enters relearning, and any non-failing review leaves it.
  const wasTracked = row && row.state && row.state !== 'new';
  let stateSlug = STATE_TO_SLUG[next.state];
  if (grade === 'again' && wasTracked) {
    stateSlug = 'relearning';
  } else if (row?.state === 'relearning' && stateSlug === 'review') {
    stateSlug = 'review';
  }

  return {
    stability: dampedStability,
    difficulty: next.difficulty,
    dueAt,
    state: stateSlug,
    lapses: next.lapses,
    reviewCount: next.reps,
    lastReviewedAt: now,
    // for review_logs
    elapsedStability: previousStability,
    newStability: dampedStability,
    undampedStability: next.stability,
  };
}

/**
 * Probability the user still remembers this today, 0..1.
 * This is the number the dashboard sells ("you retain ~84%").
 */
export function retrievability(row, { now = new Date(), targetRetention = 0.9 } = {}) {
  if (!row || row.stability == null || row.state === 'new') return null;
  const f = scheduler(targetRetention);
  const card = toCard(row, { now });
  return f.get_retrievability(card, now, false);
}
