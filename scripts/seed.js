/**
 * Idempotent seed. Safe to re-run: reference rows are upserted by slug, so
 * editing the data files and re-running updates in place without touching any
 * user-owned rows (attempts, states, notes).
 *
 *   npm run db:seed
 */
import { sql } from 'drizzle-orm';
import { sql as client, db } from '../src/db/index.js';
import { patterns, problems, sheets } from '../src/db/schema.js';
import { PATTERNS } from './data/patterns.js';
import { NEETCODE_150, SHEETS } from './data/neetcode150.js';

const ESTIMATED_MINUTES = { easy: 15, medium: 30, hard: 45 };

function fail(message) {
  console.error(`✗ ${message}`);
  process.exitCode = 1;
}

function validate() {
  const patternSlugs = new Set(PATTERNS.map((p) => p.slug));
  let ok = true;

  if (patternSlugs.size !== PATTERNS.length) {
    fail('duplicate pattern slug');
    ok = false;
  }

  for (const p of PATTERNS) {
    for (const pre of p.prerequisites) {
      if (!patternSlugs.has(pre)) {
        fail(`pattern "${p.slug}" has unknown prerequisite "${pre}"`);
        ok = false;
      }
    }
  }

  const seen = new Set();
  for (const [slug, , , , tags] of NEETCODE_150) {
    if (seen.has(slug)) {
      fail(`duplicate problem slug "${slug}"`);
      ok = false;
    }
    seen.add(slug);

    if (!tags.length) {
      fail(`problem "${slug}" has no patterns`);
      ok = false;
    }
    for (const t of tags) {
      if (!patternSlugs.has(t)) {
        fail(`problem "${slug}" tagged with unknown pattern "${t}"`);
        ok = false;
      }
    }
  }

  // Every pattern should have at least one problem, or rotation can never work.
  const tagged = new Set(NEETCODE_150.flatMap(([, , , , tags]) => tags));
  for (const slug of patternSlugs) {
    if (!tagged.has(slug)) {
      fail(`pattern "${slug}" has no problems in any sheet`);
      ok = false;
    }
  }

  return ok;
}

async function seed() {
  if (!validate()) {
    throw new Error('seed data failed validation; nothing was written');
  }

  await db
    .insert(patterns)
    .values(
      PATTERNS.map((p, i) => ({
        slug: p.slug,
        name: p.name,
        description: p.description,
        templateCode: p.template,
        difficultyTier: p.tier,
        prerequisiteSlugs: p.prerequisites,
        sortOrder: i,
      }))
    )
    .onConflictDoUpdate({
      target: patterns.slug,
      set: {
        name: sqlExcluded('name'),
        description: sqlExcluded('description'),
        templateCode: sqlExcluded('template_code'),
        difficultyTier: sqlExcluded('difficulty_tier'),
        prerequisiteSlugs: sqlExcluded('prerequisite_slugs'),
        sortOrder: sqlExcluded('sort_order'),
      },
    });

  const sheetSlugsByProblem = new Map();
  for (const sheet of SHEETS) {
    for (const problemSlug of sheet.problems) {
      const list = sheetSlugsByProblem.get(problemSlug) ?? [];
      list.push(sheet.slug);
      sheetSlugsByProblem.set(problemSlug, list);
    }
  }

  await db
    .insert(problems)
    .values(
      NEETCODE_150.map(
        ([slug, title, difficulty, leetcodeId, tags, timeCx, spaceCx]) => ({
          slug,
          title,
          difficulty,
          leetcodeId,
          canonicalPatterns: tags,
          sheetMemberships: sheetSlugsByProblem.get(slug) ?? [],
          optimalTimeCx: timeCx,
          optimalSpaceCx: spaceCx,
          estimatedMinutes: ESTIMATED_MINUTES[difficulty],
        })
      )
    )
    .onConflictDoUpdate({
      target: problems.slug,
      set: {
        title: sqlExcluded('title'),
        difficulty: sqlExcluded('difficulty'),
        leetcodeId: sqlExcluded('leetcode_id'),
        canonicalPatterns: sqlExcluded('canonical_patterns'),
        sheetMemberships: sqlExcluded('sheet_memberships'),
        optimalTimeCx: sqlExcluded('optimal_time_cx'),
        optimalSpaceCx: sqlExcluded('optimal_space_cx'),
        estimatedMinutes: sqlExcluded('estimated_minutes'),
      },
    });

  await db
    .insert(sheets)
    .values(
      SHEETS.map((s) => ({
        slug: s.slug,
        name: s.name,
        description: s.description,
        orderedProblemSlugs: s.problems,
      }))
    )
    .onConflictDoUpdate({
      target: sheets.slug,
      set: {
        name: sqlExcluded('name'),
        description: sqlExcluded('description'),
        orderedProblemSlugs: sqlExcluded('ordered_problem_slugs'),
      },
    });

  console.log(
    `✓ seeded ${PATTERNS.length} patterns, ${NEETCODE_150.length} problems, ${SHEETS.length} sheet(s)`
  );
}

// drizzle needs the EXCLUDED reference spelled out for upserts
function sqlExcluded(column) {
  return sql.raw(`excluded."${column}"`);
}

seed()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => client.end());
