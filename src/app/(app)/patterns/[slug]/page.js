import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, eq, sql } from 'drizzle-orm';
import { auth } from '@/auth';
import { db } from '@/db';
import { problems, problemStates } from '@/db/schema';
import { getPattern, listPatterns } from '@/lib/queries';
import DifficultyBadge from '@/components/DifficultyBadge';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const pattern = await getPattern(slug);
  return { title: pattern?.name ?? 'Pattern' };
}

export default async function PatternDetailPage({ params }) {
  const { slug } = await params;
  const session = await auth();
  const userId = session.user.id;

  const pattern = await getPattern(slug);
  if (!pattern) notFound();

  const all = await listPatterns();
  const nameBySlug = new Map(all.map((p) => [p.slug, p.name]));
  const dependents = all.filter((p) => p.prerequisiteSlugs.includes(slug));

  // Problems carrying this pattern, split into the three pools from spec 5.4.
  const relevant = await db
    .select({ problem: problems, state: problemStates })
    .from(problems)
    .leftJoin(
      problemStates,
      and(
        eq(problemStates.problemSlug, problems.slug),
        eq(problemStates.userId, userId)
      )
    )
    .where(sql`${slug} = any(${problems.canonicalPatterns})`)
    .orderBy(problems.leetcodeId);

  const rotation = relevant.filter(
    (r) => r.state?.firstSolvedAt && !r.state.isBurned
  );
  const burned = relevant.filter((r) => r.state?.isBurned);
  const unsolved = relevant.filter((r) => !r.state?.firstSolvedAt);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/patterns"
          className="text-[12px] text-fg-dim transition-colors hover:text-fg-muted"
        >
          ← All patterns
        </Link>
        <h1 className="mt-2 text-xl font-semibold tracking-tight">
          {pattern.name}
        </h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-fg-muted">
          {pattern.description}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Available for rotation" value={rotation.length} accent />
        <Stat label="Burned" value={burned.length} />
        <Stat label="Not yet solved" value={unsolved.length} />
      </div>

      {rotation.length < 2 ? (
        <div className="rounded-card border border-warn/30 bg-warn/5 px-4 py-3 text-[13px]">
          <p className="text-warn">Rotation pool is thin.</p>
          <p className="mt-1 text-[12px] leading-relaxed text-fg-muted">
            With fewer than two solved problems this pattern can only be
            reviewed in recall mode — re-solving the same problem would train
            that solution, not the technique. Solve more below to open rotation
            up.
          </p>
        </div>
      ) : null}

      {(pattern.prerequisiteSlugs.length > 0 || dependents.length > 0) && (
        <div className="lc-card p-4 text-[13px]">
          {pattern.prerequisiteSlugs.length > 0 && (
            <p>
              <span className="text-fg-dim">Builds on: </span>
              {pattern.prerequisiteSlugs.map((s, i) => (
                <span key={s}>
                  {i > 0 && ', '}
                  <Link
                    href={`/patterns/${s}`}
                    className="text-fg-muted underline hover:text-fg"
                  >
                    {nameBySlug.get(s) ?? s}
                  </Link>
                </span>
              ))}
            </p>
          )}
          {dependents.length > 0 && (
            <p className={pattern.prerequisiteSlugs.length > 0 ? 'mt-1.5' : ''}>
              <span className="text-fg-dim">Leads to: </span>
              {dependents.map((p, i) => (
                <span key={p.slug}>
                  {i > 0 && ', '}
                  <Link
                    href={`/patterns/${p.slug}`}
                    className="text-fg-muted underline hover:text-fg"
                  >
                    {p.name}
                  </Link>
                </span>
              ))}
            </p>
          )}
        </div>
      )}

      {pattern.templateCode ? (
        <div>
          <h2 className="mb-2 text-sm font-semibold tracking-tight">
            Canonical shape
          </h2>
          <pre className="lc-card overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-fg-muted">
            {pattern.templateCode}
          </pre>
        </div>
      ) : null}

      <ProblemPool title="Available for rotation" rows={rotation} />
      <ProblemPool title="Burned" rows={burned} muted />
      <ProblemPool title="Not yet solved" rows={unsolved} muted />
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className="lc-card p-4">
      <div
        className={`font-mono text-2xl ${accent ? 'text-brand' : 'text-fg'}`}
      >
        {value}
      </div>
      <div className="mt-1 text-[12px] text-fg-dim">{label}</div>
    </div>
  );
}

function ProblemPool({ title, rows, muted }) {
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold tracking-tight">
        {title}{' '}
        <span className="font-normal text-fg-dim">({rows.length})</span>
      </h2>
      <div className="lc-card divide-y divide-line-soft/60">
        {rows.map(({ problem, state }) => (
          <div
            key={problem.slug}
            className="flex items-center gap-3 px-4 py-2.5"
          >
            <Link
              href={`/problems/${problem.slug}`}
              className={`flex-1 text-sm transition-colors hover:text-brand ${
                muted ? 'text-fg-muted' : ''
              }`}
            >
              {problem.leetcodeId ? (
                <span className="mr-1.5 font-mono text-[12px] text-fg-dim">
                  {problem.leetcodeId}.
                </span>
              ) : null}
              {problem.title}
            </Link>
            {state?.reviewUseCount ? (
              <span className="font-mono text-[11px] text-fg-dim">
                used {state.reviewUseCount}×
              </span>
            ) : null}
            <DifficultyBadge difficulty={problem.difficulty} />
          </div>
        ))}
      </div>
    </section>
  );
}
