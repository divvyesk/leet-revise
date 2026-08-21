import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  attempts,
  notes,
  patterns,
  problems,
  problemStates,
  sheets,
} from '@/db/schema';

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
