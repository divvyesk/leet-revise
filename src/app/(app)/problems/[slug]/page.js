import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auth } from '@/auth';
import { getPatternMap, getProblemDetail } from '@/lib/queries';
import { complexityLabel, compareComplexity } from '@/lib/complexity';
import DifficultyBadge from '@/components/DifficultyBadge';
import PatternChip from '@/components/PatternChip';
import ComplexityForm from '@/components/ComplexityForm';
import NotesForm from '@/components/NotesForm';

const TABS = [
  { key: 'submissions', label: 'Submissions' },
  { key: 'complexity', label: 'Complexity' },
  { key: 'notes', label: 'Notes' },
];

export async function generateMetadata({ params }) {
  const { slug } = await params;
  return { title: slug.replace(/-/g, ' ') };
}

export default async function ProblemDetailPage({ params, searchParams }) {
  const { slug } = await params;
  const { tab = 'submissions' } = await searchParams;
  const session = await auth();

  const detail = await getProblemDetail({ slug, userId: session.user.id });
  if (!detail) notFound();

  const { problem, state, submissions, note } = detail;
  const patternMap = await getPatternMap();

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <Link
          href="/problems"
          className="text-[12px] text-fg-dim transition-colors hover:text-fg-muted"
        >
          ← Problems
        </Link>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight">
            {problem.leetcodeId ? (
              <span className="mr-2 font-mono text-base text-fg-dim">
                {problem.leetcodeId}.
              </span>
            ) : null}
            {problem.title}
          </h1>
          <DifficultyBadge difficulty={problem.difficulty} />
          <a
            href={`https://leetcode.com/problems/${problem.slug}/`}
            target="_blank"
            rel="noreferrer"
            className="lc-btn lc-btn-ghost ml-auto h-8 px-3 text-[13px]"
          >
            Open on LeetCode ↗
          </a>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {problem.canonicalPatterns.map((s) => (
            <PatternChip key={s} slug={s} name={patternMap.get(s)?.name} />
          ))}
        </div>
      </div>

      {state ? (
        <div className="grid gap-3 sm:grid-cols-4">
          <Stat
            label="Status"
            value={state.firstSolvedAt ? 'Solved' : 'Attempted'}
            accent={Boolean(state.firstSolvedAt)}
          />
          <Stat label="Attempts" value={state.totalAttempts} />
          <Stat
            label="Stability"
            value={state.stability ? `${state.stability.toFixed(1)}d` : '—'}
          />
          <Stat
            label="Next review"
            value={
              state.dueAt ? new Date(state.dueAt).toLocaleDateString() : '—'
            }
          />
        </div>
      ) : (
        <div className="lc-card px-4 py-3 text-[13px] text-fg-muted">
          You have not logged this problem yet.{' '}
          <Link href="/log" className="text-brand underline">
            Log a solve
          </Link>
        </div>
      )}

      <nav className="flex gap-1 border-b border-line-soft">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/problems/${slug}?tab=${t.key}`}
            className={`-mb-px border-b-2 px-3 py-2 text-[13px] transition-colors ${
              tab === t.key
                ? 'border-brand text-fg'
                : 'border-transparent text-fg-dim hover:text-fg-muted'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === 'submissions' ? (
        <SubmissionsTab submissions={submissions} />
      ) : null}

      {tab === 'complexity' ? (
        <ComplexityTab problem={problem} note={note} />
      ) : null}

      {tab === 'notes' ? (
        <NotesForm problemSlug={slug} initial={note?.approachMd ?? ''} />
      ) : null}
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className="lc-card p-3.5">
      <div className="text-[11px] text-fg-dim">{label}</div>
      <div
        className={`mt-1 font-mono text-sm ${accent ? 'text-easy' : 'text-fg'}`}
      >
        {value}
      </div>
    </div>
  );
}

function SubmissionsTab({ submissions }) {
  if (!submissions.length) {
    return (
      <div className="lc-card grid place-items-center p-10 text-center">
        <p className="text-sm text-fg-muted">No submissions recorded.</p>
        <p className="mt-1 text-[13px] text-fg-dim">
          Accepted submissions land here automatically once the extension is
          connected.
        </p>
      </div>
    );
  }

  return (
    <div className="lc-card divide-y divide-line-soft/60">
      {submissions.map((s) => (
        <div key={s.id} className="px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
            <span
              className={
                s.status === 'Accepted' ? 'text-easy' : 'text-fg-muted'
              }
            >
              {s.status}
            </span>
            <span className="font-mono text-[12px] text-fg-dim">
              {new Date(s.submittedAt).toLocaleString()}
            </span>
            {s.language ? (
              <span className="font-mono text-[12px] text-fg-dim">
                {s.language}
              </span>
            ) : null}
            {s.runtimeMs != null ? (
              <span className="font-mono text-[12px] text-fg-dim">
                {s.runtimeMs}ms
              </span>
            ) : null}
            <SourceBadge source={s.source} />
          </div>

          {s.code ? (
            <details className="mt-2">
              <summary className="cursor-pointer text-[12px] text-fg-dim hover:text-fg-muted">
                View code
              </summary>
              <pre className="mt-2 overflow-x-auto rounded-md bg-surface-2 p-3 font-mono text-[12px] leading-relaxed">
                {s.code}
              </pre>
            </details>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function SourceBadge({ source }) {
  if (source === 'extension') return null;
  const label =
    source === 'manual' ? 'self-reported' : 'detected, no telemetry';
  return (
    <span className="rounded-full bg-surface-3 px-2 py-0.5 font-mono text-[10px] text-fg-dim">
      {label}
    </span>
  );
}

function ComplexityTab({ problem, note }) {
  const timeVerdict = compareComplexity(
    note?.statedTimeCx,
    problem.optimalTimeCx
  );
  const spaceVerdict = compareComplexity(
    note?.statedSpaceCx,
    problem.optimalSpaceCx
  );
  const committed = Boolean(note?.statedTimeCx && note?.statedSpaceCx);

  return (
    <div className="space-y-4">
      <ComplexityForm
        problemSlug={problem.slug}
        initialTime={note?.statedTimeCx ?? ''}
        initialSpace={note?.statedSpaceCx ?? ''}
        initialJustification={note?.justificationMd ?? ''}
      />

      {committed ? (
        <div className="lc-card p-4">
          <h3 className="text-sm font-medium">Verdict</h3>
          <table className="mt-3 w-full text-[13px]">
            <thead>
              <tr className="text-left text-[11px] text-fg-dim">
                <th className="pb-1.5 font-medium">Axis</th>
                <th className="pb-1.5 font-medium">You said</th>
                <th className="pb-1.5 font-medium">Optimal</th>
                <th className="pb-1.5 font-medium">Result</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              <Row
                axis="Time"
                stated={note.statedTimeCx}
                optimal={problem.optimalTimeCx}
                verdict={timeVerdict}
              />
              <Row
                axis="Space"
                stated={note.statedSpaceCx}
                optimal={problem.optimalSpaceCx}
                verdict={spaceVerdict}
              />
            </tbody>
          </table>
          <p className="mt-3 text-[12px] leading-relaxed text-fg-dim">
            Comparison is a direct lookup against seeded ground truth — nothing
            here is inferred.
          </p>
        </div>
      ) : (
        <p className="text-[12px] text-fg-dim">
          Commit to both complexities to see how they compare against the
          optimal solution.
        </p>
      )}
    </div>
  );
}

function Row({ axis, stated, optimal, verdict }) {
  const style = {
    match: 'text-easy',
    worse: 'text-medium',
    better: 'text-hard',
    unknown: 'text-fg-dim',
  }[verdict];
  // Claiming a tighter bound than the known optimal is almost always a
  // mis-analysis rather than a discovery, so it is flagged, not celebrated.
  const label = {
    match: 'matches optimal',
    worse: 'worse than optimal',
    better: 'tighter than optimal — re-check',
    unknown: '—',
  }[verdict];

  return (
    <tr className="border-t border-line-soft/60">
      <td className="py-2 font-sans text-fg-muted">{axis}</td>
      <td className="py-2">{complexityLabel(stated)}</td>
      <td className="py-2 text-fg-muted">{complexityLabel(optimal)}</td>
      <td className={`py-2 font-sans ${style}`}>{label}</td>
    </tr>
  );
}
