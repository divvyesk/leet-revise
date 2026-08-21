import Link from 'next/link';
import { auth } from '@/auth';
import { DEFAULT_SHEET, getDashboardData, getPatternMap } from '@/lib/queries';
import DifficultyBadge from '@/components/DifficultyBadge';
import PatternChip from '@/components/PatternChip';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const session = await auth();
  const userId = session.user.id;
  const capacity = session.user.dailyCapacityMinutes ?? 60;

  const [data, patternMap] = await Promise.all([
    getDashboardData({
      userId,
      sheetSlug: session.user.activeSheetSlug ?? DEFAULT_SHEET,
    }),
    getPatternMap(),
  ]);

  const { due, upNext, meanRetention, trackedCount, reviewsLast7Days, dueMinutes } =
    data;
  const overBudget = dueMinutes > capacity * 2;

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------ header strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric
          label="Estimated retention"
          value={
            meanRetention == null
              ? '—'
              : `${Math.round(meanRetention * 100)}%`
          }
          sub={
            trackedCount
              ? `across ${trackedCount} tracked problem${trackedCount === 1 ? '' : 's'}`
              : 'nothing tracked yet'
          }
          accent
        />
        <Metric
          label="Due today"
          value={due.length}
          sub={`~${dueMinutes} min of ${capacity} min budget`}
          warn={overBudget}
        />
        <Metric
          label="Reviews this week"
          value={reviewsLast7Days}
          sub="last 7 days"
        />
      </div>

      {overBudget ? (
        <div className="rounded-card border border-warn/30 bg-warn/5 px-4 py-3">
          <p className="text-[13px] text-warn">
            Your due list is more than double today&rsquo;s budget.
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-fg-muted">
            Nothing has been dropped — items stay due until you clear them.
            Work down from the top; the list is ordered by how close each one is
            to being forgotten.
          </p>
        </div>
      ) : null}

      {/* -------------------------------------------------------- A: revision */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold tracking-tight">Revision</h2>
          {due.length > 0 ? (
            <span className="text-[12px] text-fg-dim">
              ordered by how close to forgetting
            </span>
          ) : null}
        </div>

        {due.length === 0 ? (
          <Empty
            title="Nothing due."
            body={
              trackedCount
                ? 'Everything you are tracking is still comfortably retained. Pick up a new problem below.'
                : 'Log a solve or connect the extension, and reviews will start appearing here.'
            }
          />
        ) : (
          <div className="space-y-2">
            {due.map(({ problem, state, retrievability: r }) => (
              <div key={problem.slug} className="lc-card p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <Link
                    href={`/problems/${problem.slug}`}
                    className="text-sm font-medium transition-colors hover:text-brand"
                  >
                    {problem.title}
                  </Link>
                  <DifficultyBadge difficulty={problem.difficulty} />
                  <span className="ml-auto font-mono text-[12px] text-fg-dim">
                    ~{problem.estimatedMinutes ?? 20} min
                  </span>
                </div>

                <p className="mt-1.5 text-[12px] text-fg-dim">
                  {r != null ? (
                    <>
                      retrievability{' '}
                      <span
                        className={`font-mono ${
                          r < 0.7 ? 'text-warn' : 'text-fg-muted'
                        }`}
                      >
                        {Math.round(r * 100)}%
                      </span>
                      {' · '}
                    </>
                  ) : null}
                  stability{' '}
                  <span className="font-mono text-fg-muted">
                    {state.stability?.toFixed(1) ?? '—'}d
                  </span>
                  {state.lapses > 0 ? (
                    <>
                      {' · '}
                      <span className="text-hard">
                        {state.lapses} lapse{state.lapses === 1 ? '' : 's'}
                      </span>
                    </>
                  ) : null}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {problem.canonicalPatterns.map((s) => (
                    <PatternChip
                      key={s}
                      slug={s}
                      name={patternMap.get(s)?.name}
                    />
                  ))}
                  <a
                    href={`https://leetcode.com/problems/${problem.slug}/`}
                    target="_blank"
                    rel="noreferrer"
                    className="lc-btn lc-btn-ghost ml-auto h-7 px-2.5 text-[12px]"
                  >
                    Re-solve ↗
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ---------------------------------------------------- B: new problems */}
      <section>
        <h2 className="mb-3 text-sm font-semibold tracking-tight">
          New problems
        </h2>

        {upNext.length === 0 ? (
          <Empty
            title="Sheet complete."
            body="Every problem in your sheet is solved. Switch sheets in settings to keep going."
          />
        ) : (
          <div className="lc-card divide-y divide-line-soft/60">
            {upNext.map((p) => (
              <div key={p.slug} className="flex items-center gap-3 px-4 py-2.5">
                <Link
                  href={`/problems/${p.slug}`}
                  className="flex-1 text-sm transition-colors hover:text-brand"
                >
                  {p.leetcodeId ? (
                    <span className="mr-1.5 font-mono text-[12px] text-fg-dim">
                      {p.leetcodeId}.
                    </span>
                  ) : null}
                  {p.title}
                </Link>
                <span className="hidden font-mono text-[12px] text-fg-dim sm:inline">
                  ~{p.estimatedMinutes ?? 20} min
                </span>
                <DifficultyBadge difficulty={p.difficulty} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value, sub, accent, warn }) {
  return (
    <div className="lc-card p-4">
      <div className="text-[11px] text-fg-dim">{label}</div>
      <div
        className={`mt-1 font-mono text-2xl ${
          warn ? 'text-warn' : accent ? 'text-brand' : 'text-fg'
        }`}
      >
        {value}
      </div>
      <div className="mt-1 text-[12px] text-fg-dim">{sub}</div>
    </div>
  );
}

function Empty({ title, body }) {
  return (
    <div className="lc-card grid place-items-center p-10 text-center">
      <p className="text-sm text-fg-muted">{title}</p>
      <p className="mt-1 max-w-md text-[13px] leading-relaxed text-fg-dim">
        {body}
      </p>
    </div>
  );
}
