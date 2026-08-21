import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { auth } from '@/auth';
import { db } from '@/db';
import { reviewLogs } from '@/db/schema';
import { getPatternCoverage, listPatterns } from '@/lib/queries';

export const metadata = { title: 'Analytics' };

const SOURCE_LABELS = {
  extension: 'Captured by extension',
  manual: 'Self-reported',
  graphql_backfill: 'Detected, no telemetry',
};

export default async function AnalyticsPage() {
  const session = await auth();
  const userId = session.user.id;

  const [patterns, coverage, logs] = await Promise.all([
    listPatterns(),
    getPatternCoverage(userId),
    db.select().from(reviewLogs).where(eq(reviewLogs.userId, userId)),
  ]);

  const totalSolved = [...coverage.values()].reduce(
    (n, c) => n + c.solved,
    0
  );

  const bySource = logs.reduce((acc, l) => {
    acc[l.source] = (acc[l.source] ?? 0) + 1;
    return acc;
  }, {});

  const meanConfidence = logs.length
    ? logs.reduce((n, l) => n + l.confidence, 0) / logs.length
    : null;

  // Blind spots: patterns you have barely touched, weakest first (spec 3.6).
  const blindSpots = patterns
    .map((p) => ({ ...p, ...(coverage.get(p.slug) ?? { total: 0, solved: 0 }) }))
    .filter((p) => p.total > 0)
    .sort((a, b) => a.solved / a.total - b.solved / b.total)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Analytics</h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-fg-dim">
          Four things, deliberately. Anything that rewards streaks over learning
          is left out.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Problems solved" value={totalSolved} />
        <Stat label="Reviews logged" value={logs.length} />
        <Stat
          label="Mean data confidence"
          value={meanConfidence == null ? '—' : meanConfidence.toFixed(2)}
          accent={meanConfidence != null && meanConfidence < 0.7}
        />
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold tracking-tight">
          Where your data comes from
        </h2>
        {logs.length === 0 ? (
          <EmptyCard>
            No reviews yet. Once you have some, this splits them by ingest path
            so you can see how much of your schedule rests on self-reported
            grades.
          </EmptyCard>
        ) : (
          <div className="lc-card divide-y divide-line-soft/60">
            {Object.entries(bySource)
              .sort((a, b) => b[1] - a[1])
              .map(([source, count]) => (
                <div
                  key={source}
                  className="flex items-center justify-between px-4 py-2.5 text-[13px]"
                >
                  <span>{SOURCE_LABELS[source] ?? source}</span>
                  <span className="font-mono text-fg-muted">
                    {count} ({Math.round((count / logs.length) * 100)}%)
                  </span>
                </div>
              ))}
          </div>
        )}
        {meanConfidence != null && meanConfidence < 0.7 ? (
          <p className="mt-2 text-[12px] leading-relaxed text-warn">
            Most of your schedule is built on self-reported grades. Intervals
            are deliberately kept shorter to compensate, but the predicted
            retention is less trustworthy than it would be with captured
            telemetry.
          </p>
        ) : null}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold tracking-tight">
          Blind spots
        </h2>
        <div className="lc-card divide-y divide-line-soft/60">
          {blindSpots.map((p) => (
            <div
              key={p.slug}
              className="flex items-center gap-3 px-4 py-2.5 text-[13px]"
            >
              <Link
                href={`/patterns/${p.slug}`}
                className="flex-1 transition-colors hover:text-brand"
              >
                {p.name}
              </Link>
              <span className="font-mono text-[12px] text-fg-dim">
                {p.solved}/{p.total} solved
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className="lc-card p-4">
      <div
        className={`font-mono text-2xl ${accent ? 'text-warn' : 'text-fg'}`}
      >
        {value}
      </div>
      <div className="mt-1 text-[12px] text-fg-dim">{label}</div>
    </div>
  );
}

function EmptyCard({ children }) {
  return (
    <div className="lc-card p-6 text-center text-[13px] leading-relaxed text-fg-dim">
      {children}
    </div>
  );
}
