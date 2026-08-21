import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  attempts,
  notes,
  patterns,
  problems,
  problemStates,
  reviewLogs,
  sheets,
} from '@/db/schema';
import { retrievability } from '@/lib/fsrs';

export const DEFAULT_SHEET = 'neetcode-150';

/** slug -> { slug, name, ... } for rendering pattern chips. */
export async function getPatternMap() {
  const rows = await db.select().from(patterns).orderBy(patterns.sortOrder);
  return new Map(rows.map((p) => [p.slug, p]));
}

export async function listPatterns() {
  return db.select().from(patterns).orderBy(patterns.sortOrder);
}

export async function getPattern(slug) {
  const [row] = await db
    .select()
    .from(patterns)
    .where(eq(patterns.slug, slug))
    .limit(1);
  return row ?? null;
}

export async function getSheet(slug = DEFAULT_SHEET) {
  const [row] = await db
    .select()
    .from(sheets)
    .where(eq(sheets.slug, slug))
    .limit(1);
  return row ?? null;
}

/**
 * Problems in sheet order, each with the caller's solve state attached.
 * Ordering is done in JS against the sheet's ordered slug list because the
 * sheet's order is editorial, not derivable from any column.
 */
export async function listSheetProblems({ sheetSlug = DEFAULT_SHEET, userId }) {
  const sheet = await getSheet(sheetSlug);
  if (!sheet) return { sheet: null, problems: [] };

  const slugs = sheet.orderedProblemSlugs;
  if (!slugs.length) return { sheet, problems: [] };

  const rows = await db
    .select({
      problem: problems,
      state: problemStates,
    })
    .from(problems)
    .leftJoin(
      problemStates,
      and(
        eq(problemStates.problemSlug, problems.slug),
        eq(problemStates.userId, userId)
      )
    )
    .where(inArray(problems.slug, slugs));

  const bySlug = new Map(rows.map((r) => [r.problem.slug, r]));
  const ordered = slugs
    .map((slug) => bySlug.get(slug))
    .filter(Boolean)
    .map(({ problem, state }) => ({ ...problem, state }));

  return { sheet, problems: ordered };
}

export async function getProblem(slug) {
  const [row] = await db
    .select()
    .from(problems)
    .where(eq(problems.slug, slug))
    .limit(1);
  return row ?? null;
}

/** Problem detail page payload: catalog row, user state, submissions, notes. */
export async function getProblemDetail({ slug, userId }) {
  const problem = await getProblem(slug);
  if (!problem) return null;

  const [state] = await db
    .select()
    .from(problemStates)
    .where(
      and(
        eq(problemStates.userId, userId),
        eq(problemStates.problemSlug, slug)
      )
    )
    .limit(1);

  const submissions = await db
    .select()
    .from(attempts)
    .where(and(eq(attempts.userId, userId), eq(attempts.problemSlug, slug)))
    .orderBy(desc(attempts.submittedAt));

  const [note] = await db
    .select()
    .from(notes)
    .where(and(eq(notes.userId, userId), eq(notes.problemSlug, slug)))
    .limit(1);

  return {
    problem,
    state: state ?? null,
    submissions,
    note: note ?? null,
  };
}

/** Lightweight catalog for the manual-entry autocomplete. */
export async function listProblemsForSearch() {
  return db
    .select({
      slug: problems.slug,
      title: problems.title,
      difficulty: problems.difficulty,
      leetcodeId: problems.leetcodeId,
    })
    .from(problems)
    .orderBy(problems.leetcodeId);
}

/**
 * Per-pattern coverage: how many problems exist for the pattern and how many
 * the user has solved. In Phase 1 this is what the patterns page shows, since
 * pattern_states does not carry FSRS state until Phase 2.
 *
 * A thin solved pool is the signal that rotation cannot work for that pattern
 * yet (spec 5.4), so it is worth surfacing prominently.
 */
export async function getPatternCoverage(userId) {
  const rows = await db.execute(sql`
    select
      p.slug,
      count(pr.slug)::int as total,
      count(ps.problem_slug) filter (where ps.first_solved_at is not null)::int as solved
    from patterns p
    left join problems pr on p.slug = any(pr.canonical_patterns)
    left join problem_states ps
      on ps.problem_slug = pr.slug and ps.user_id = ${userId}
    group by p.slug
  `);

  return new Map(
    (rows.rows ?? rows).map((r) => [
      r.slug,
      { total: Number(r.total), solved: Number(r.solved) },
    ])
  );
}

/**
 * The user's own median solve time per difficulty, in minutes — the "baseline"
 * that grade derivation compares against (spec 5.2).
 *
 * Deliberately their own history rather than a global average: "fast" only
 * means anything relative to how this person normally works. Requires at least
 * MIN_BASELINE_SAMPLES solves before a difficulty gets a baseline at all, since
 * a median of one is just that one solve.
 */
const MIN_BASELINE_SAMPLES = 3;

export async function getSolveBaselines(userId) {
  const result = await db.execute(sql`
    select
      p.difficulty,
      percentile_cont(0.5) within group (
        order by extract(
          epoch from (
            a.submitted_at - (a.telemetry_json->>'session_started_at')::timestamptz
          )
        ) / 60.0
      ) as median_minutes,
      count(*)::int as n
    from attempts a
    join problems p on p.slug = a.problem_slug
    where a.user_id = ${userId}
      and a.status = 'Accepted'
      and a.telemetry_json->>'session_started_at' is not null
    group by p.difficulty
  `);

  const map = new Map();
  for (const row of result.rows ?? result) {
    if (Number(row.n) >= MIN_BASELINE_SAMPLES && row.median_minutes != null) {
      map.set(row.difficulty, Number(row.median_minutes));
    }
  }
  return map;
}

/**
 * Everything the daily home screen needs, in one pass.
 *
 * Phase 1 schedules problems directly. When state migrates to patterns the due
 * list becomes a *candidate* set that the capacity-constrained selector filters
 * (spec 5.3) — the shape of what this returns is meant to survive that.
 */
export async function getDashboardData({ userId, sheetSlug, now = new Date() }) {
  const [dueRows, sheetData, recentReviews] = await Promise.all([
    db
      .select({ problem: problems, state: problemStates })
      .from(problemStates)
      .innerJoin(problems, eq(problems.slug, problemStates.problemSlug))
      .where(eq(problemStates.userId, userId))
      .orderBy(problemStates.dueAt),
    listSheetProblems({ sheetSlug, userId }),
    db
      .select({ reviewedAt: reviewLogs.reviewedAt })
      .from(reviewLogs)
      .where(
        and(
          eq(reviewLogs.userId, userId),
          gte(reviewLogs.reviewedAt, new Date(now.getTime() - 7 * 86_400_000))
        )
      ),
  ]);

  const due = dueRows
    .filter((r) => r.state.dueAt && new Date(r.state.dueAt) <= now)
    .map((r) => ({
      ...r,
      retrievability: retrievability(r.state, { now }),
    }))
    // Most-forgotten first: the ones closest to slipping away are worth the
    // budget before the ones still comfortably retained.
    .sort((a, b) => (a.retrievability ?? 0) - (b.retrievability ?? 0));

  const tracked = dueRows.filter((r) => r.state.state !== 'new');
  const retentions = tracked
    .map((r) => retrievability(r.state, { now }))
    .filter((v) => v != null);

  const meanRetention = retentions.length
    ? retentions.reduce((a, b) => a + b, 0) / retentions.length
    : null;

  const upNext = sheetData.problems
    .filter((p) => !p.state?.firstSolvedAt)
    .slice(0, 5);

  // Recent captures close the loop. Without them a solve vanishes into the
  // database and the user has no confirmation the extension is working — which
  // is exactly the reassurance spec 3.1 and 9.3 both ask for.
  const recent = await db
    .select({ attempt: attempts, problem: problems, state: problemStates })
    .from(attempts)
    .innerJoin(problems, eq(problems.slug, attempts.problemSlug))
    .leftJoin(
      problemStates,
      and(
        eq(problemStates.problemSlug, attempts.problemSlug),
        eq(problemStates.userId, userId)
      )
    )
    .where(
      and(
        eq(attempts.userId, userId),
        gte(attempts.submittedAt, new Date(now.getTime() - 2 * 86_400_000))
      )
    )
    .orderBy(desc(attempts.submittedAt))
    .limit(5);

  return {
    due,
    upNext,
    recent,
    meanRetention,
    trackedCount: tracked.length,
    reviewsLast7Days: recentReviews.length,
    dueMinutes: due.reduce(
      (n, r) => n + (r.problem.estimatedMinutes ?? 20),
      0
    ),
  };
}

/** Counts for the sheet progress strip. */
export async function getSolveSummary(userId) {
  const rows = await db
    .select({
      problemSlug: problemStates.problemSlug,
      firstSolvedAt: problemStates.firstSolvedAt,
    })
    .from(problemStates)
    .where(eq(problemStates.userId, userId));

  return {
    solvedSlugs: new Set(
      rows.filter((r) => r.firstSolvedAt).map((r) => r.problemSlug)
    ),
  };
}
