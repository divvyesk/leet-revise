import Link from 'next/link';
import { auth } from '@/auth';
import { getPatternCoverage, listPatterns } from '@/lib/queries';

export const metadata = { title: 'Patterns' };

const TIER_LABELS = {
  1: 'Foundations',
  2: 'Core techniques',
  3: 'Applied',
  4: 'Composite',
  5: 'Advanced',
};

export default async function PatternsPage() {
  const session = await auth();
  const [patterns, coverage] = await Promise.all([
    listPatterns(),
    getPatternCoverage(session.user.id),
  ]);

  const byTier = new Map();
  for (const p of patterns) {
    const list = byTier.get(p.difficultyTier) ?? [];
    list.push(p);
    byTier.set(p.difficultyTier, list);
  }

  const nameBySlug = new Map(patterns.map((p) => [p.slug, p.name]));
  const thin = patterns.filter(
    (p) => (coverage.get(p.slug)?.solved ?? 0) > 0 &&
      (coverage.get(p.slug)?.solved ?? 0) < 2
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Patterns</h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-fg-dim">
          Scheduling state lives here, not on individual problems. When a
          pattern comes due it serves a problem you have already solved, and
          rotates which one, so you re-derive the technique instead of recalling
          one solution.
        </p>
      </div>

      {thin.length > 0 ? (
        <div className="rounded-card border border-warn/30 bg-warn/5 px-4 py-3">
          <p className="text-[13px] text-warn">
            {thin.length} pattern{thin.length === 1 ? ' has' : 's have'} only
            one solved problem
          </p>
          <p className="mt-1 text-[12px] text-fg-muted">
            Rotation needs at least two. Until then these fall back to recall
            mode: {thin.map((p) => p.name).join(', ')}.
          </p>
        </div>
      ) : null}

      {[...byTier.keys()].sort().map((tier) => (
        <section key={tier}>
          <h2 className="mb-2.5 text-[12px] font-medium uppercase tracking-wide text-fg-dim">
            {TIER_LABELS[tier] ?? `Tier ${tier}`}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {byTier.get(tier).map((p) => {
              const c = coverage.get(p.slug) ?? { total: 0, solved: 0 };
              return (
                <Link
                  key={p.slug}
                  href={`/patterns/${p.slug}`}
                  className="lc-card group flex flex-col p-4 transition-colors hover:border-brand-dim"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium transition-colors group-hover:text-brand">
                      {p.name}
                    </h3>
                    <span className="shrink-0 font-mono text-[12px] text-fg-dim">
                      {c.solved}/{c.total}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-3 flex-1 text-[12px] leading-relaxed text-fg-dim">
                    {p.description}
                  </p>

                  <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full bg-brand/70"
                      style={{
                        width: c.total
                          ? `${Math.round((c.solved / c.total) * 100)}%`
                          : '0%',
                      }}
                    />
                  </div>

                  {p.prerequisiteSlugs.length > 0 ? (
                    <p className="mt-2.5 text-[11px] text-fg-dim">
                      needs{' '}
                      {p.prerequisiteSlugs
                        .map((s) => nameBySlug.get(s) ?? s)
                        .join(', ')}
                    </p>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
