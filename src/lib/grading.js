/**
 * Derive an FSRS grade from extension telemetry (spec 5.2).
 *
 * This is the second differentiator of the product: Anki asks you how it went
 * and believes you. Here the grade is computed from what actually happened, so
 * there is nothing to talk yourself into.
 *
 * No AI, no arithmetic beyond ratios. Every input that fed a decision is
 * returned alongside the grade and persisted to `review_logs.grade_inputs_json`
 * so calibration can be debugged later — and so the grading function could be
 * learned from real data rather than hand-tuned, if it ever earns that.
 */

const MS_PER_MINUTE = 60_000;

export const GRADE_REASONS = {
  abandoned: 'Session was abandoned without an accepted submission.',
  peeked: 'Own past solution was opened before submitting.',
  editorial: 'Editorial was opened before solving.',
  many_failures: 'Three or more failed submissions before the accept.',
  slow: 'Took more than 1.5× your usual time for this difficulty.',
  hints: 'Multiple hints were requested.',
  clean_fast: 'First submission, well under your usual time, no references.',
  clean: 'Solved cleanly within normal time.',
};

function elapsedMinutes(telemetry, submittedAt) {
  const started = telemetry?.session_started_at;
  if (!started) return null;
  const ms = new Date(submittedAt).getTime() - new Date(started).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return ms / MS_PER_MINUTE;
}

/**
 * @param {object} args
 * @param {object|null} args.telemetry  payload from the extension
 * @param {Date|string} args.submittedAt
 * @param {boolean} args.solved         true when the submission was Accepted
 * @param {number|null} args.baselineMinutes  the user's own median for this
 *   difficulty; null when they have not solved enough to have one yet
 */
export function deriveGrade({
  telemetry,
  submittedAt,
  solved,
  baselineMinutes = null,
}) {
  const t = telemetry ?? {};
  const failed = Number(t.failed_submissions ?? 0);
  const hints = Number(t.hints_requested ?? 0);
  const peeked = Boolean(t.opened_own_past_solution);
  const editorial = Boolean(t.opened_editorial);
  const discussion = Boolean(t.opened_discussion);
  const minutes = elapsedMinutes(t, submittedAt);
  const ratio =
    minutes != null && baselineMinutes ? minutes / baselineMinutes : null;

  const inputs = {
    solved,
    failed_submissions: failed,
    hints_requested: hints,
    opened_own_past_solution: peeked,
    opened_editorial: editorial,
    opened_discussion: discussion,
    elapsed_minutes: minutes,
    baseline_minutes: baselineMinutes,
    time_ratio: ratio,
  };

  // Peeking is allowed. It just costs you — that is the whole deal (spec 3.3).
  if (!solved) {
    return { grade: 'again', reason: GRADE_REASONS.abandoned, inputs };
  }
  if (peeked) {
    return { grade: 'again', reason: GRADE_REASONS.peeked, inputs };
  }

  if (editorial) {
    return { grade: 'hard', reason: GRADE_REASONS.editorial, inputs };
  }
  if (failed >= 3) {
    return { grade: 'hard', reason: GRADE_REASONS.many_failures, inputs };
  }
  if (ratio != null && ratio > 1.5) {
    return { grade: 'hard', reason: GRADE_REASONS.slow, inputs };
  }
  if (hints >= 2) {
    return { grade: 'hard', reason: GRADE_REASONS.hints, inputs };
  }

  // Easy needs positive evidence, not merely an absence of problems. Without a
  // personal baseline there is nothing to be "well under", so it stays Good —
  // erring toward more frequent review rather than less.
  const cleanRun =
    failed === 0 && hints === 0 && !discussion && !editorial && !peeked;
  if (cleanRun && ratio != null && ratio < 0.6) {
    return { grade: 'easy', reason: GRADE_REASONS.clean_fast, inputs };
  }

  return { grade: 'good', reason: GRADE_REASONS.clean, inputs };
}
