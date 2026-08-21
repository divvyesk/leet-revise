import Link from 'next/link';
import { auth } from '@/auth';
import { getPatternMap, listSheetProblems, DEFAULT_SHEET } from '@/lib/queries';
import DifficultyBadge from '@/components/DifficultyBadge';
import PatternChip from '@/components/PatternChip';

export const metadata = { title: 'Problems' };

export default async function ProblemsPage() {
  const session = await auth();
  const userId = session.user.id;
  const sheetSlug = session.user.activeSheetSlug ?? DEFAULT_SHEET;

  const [{ sheet, problems }, patternMap] = await Promise.all([
    listSheetProblems({ sheetSlug, userId }),
    getPatternMap(),
  ]);

  if (!sheet) {
    return (
      <div className="lc-card p-10 text-center text-sm text-fg-muted">
        Sheet not found. Run <code className="font-mono">npm run db:seed</code>.
      </div>
    );
  }

  const solved = problems.filter((p) => p.state?.firstSolvedAt).length;
  const pct = Math.round((solved / problems.length) * 100);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{sheet.name}</h1>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-fg-dim">
            {sheet.description}
          </p>
        </div>
        <div className="text-right">
          <div className="font-mono text-sm">
            <span className="text-fg">{solved}</span>
            <span className="text-fg-dim"> / {problems.length}</span>
          </div>
          <div className="mt-1.5 h-1 w-32 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="lc-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line-soft text-left text-[12px] text-fg-dim">
              <th className="w-12 px-4 py-2.5 font-medium">#</th>
              <th className="px-2 py-2.5 font-medium">Title</th>
              <th className="hidden px-2 py-2.5 font-medium lg:table-cell">
                Patterns
              </th>
              <th className="w-24 px-4 py-2.5 text-right font-medium">
                Difficulty
              </th>
            </tr>
          </thead>
          <tbody>
            {problems.map((p, i) => {
              const isSolved = Boolean(p.state?.firstSolvedAt);
              return (
                <tr
                  key={p.slug}
                  className={`border-b border-line-soft/60 last:border-0 ${
                    i % 2 === 1 ? 'bg-surface-2/25' : ''
                  }`}
                >
                  <td className="px-4 py-2.5 align-middle">
                    {isSolved ? (
                      <CheckIcon />
                    ) : (
                      <span className="font-mono text-[12px] text-fg-dim">
                        {i + 1}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5">
                    <Link
                      href={`/problems/${p.slug}`}
                      className="transition-colors hover:text-brand"
                    >
                      {p.leetcodeId ? (
                        <span className="mr-1.5 font-mono text-[12px] text-fg-dim">
                          {p.leetcodeId}.
                        </span>
                      ) : null}
                      {p.title}
                    </Link>
                  </td>
                  <td className="hidden px-2 py-2.5 lg:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {p.canonicalPatterns.map((slug) => (
                        <PatternChip
                          key={slug}
                          slug={slug}
                          name={patternMap.get(slug)?.name}
                        />
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <DifficultyBadge difficulty={p.difficulty} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="h-4 w-4 text-easy"
      fill="currentColor"
      aria-label="Solved"
    >
      <path
        fillRule="evenodd"
        d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0l-3.5-3.5a1 1 0 1 1 1.4-1.4l2.8 2.79 6.8-6.79a1 1 0 0 1 1.4 0Z"
        clipRule="evenodd"
      />
    </svg>
  );
}
