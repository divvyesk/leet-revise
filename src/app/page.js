import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';

export default async function LandingPage() {
  const session = await auth();
  if (session?.user) redirect('/dashboard');

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-line-soft bg-surface">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center px-4">
          <span className="text-[15px] font-semibold tracking-tight">
            leet<span className="text-brand">revise</span>
          </span>
          <Link
            href="/signin"
            className="lc-btn lc-btn-primary ml-auto h-8 px-3 text-[13px]"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[760px] flex-1 px-4 py-20">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          The reviewable unit is the{' '}
          <span className="text-brand">pattern</span>, not the problem.
        </h1>

        <p className="mt-5 text-[15px] leading-relaxed text-fg-muted">
          Every other spaced-repetition tool for LeetCode schedules individual
          problems. By your third rep of Coin Change you are recalling that
          solution, not the technique. leetrevise keeps scheduling state on the
          pattern and rotates which solved problem represents it, so you re-derive
          the technique on material you have not just memorised.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/signin" className="lc-btn lc-btn-primary">
            Get started
          </Link>
          <Link href="/privacy" className="lc-btn lc-btn-ghost">
            How your data is handled
          </Link>
        </div>

        <dl className="mt-16 grid gap-px overflow-hidden rounded-card border border-line-soft bg-line-soft sm:grid-cols-3">
          {[
            {
              t: 'Grades are derived',
              d: 'Solve telemetry from the extension decides the grade. No self-reporting, no lying to yourself.',
            },
            {
              t: 'Rotation, not repetition',
              d: 'A pattern comes due and serves a different solved problem each time, retiring ones you have memorised.',
            },
            {
              t: 'Fits the time you have',
              d: 'The due list is a candidate set. A capacity-constrained scheduler picks what actually fits today.',
            },
          ].map((f) => (
            <div key={f.t} className="bg-surface p-5">
              <dt className="text-sm font-medium">{f.t}</dt>
              <dd className="mt-2 text-[13px] leading-relaxed text-fg-dim">
                {f.d}
              </dd>
            </div>
          ))}
        </dl>
      </main>

      <footer className="border-t border-line-soft">
        <div className="mx-auto flex max-w-[1200px] flex-wrap gap-x-6 gap-y-2 px-4 py-6 text-xs text-fg-dim">
          <Link href="/privacy" className="hover:text-fg-muted">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-fg-muted">
            Terms
          </Link>
          <span className="ml-auto">Free, and staying free.</span>
        </div>
      </footer>
    </div>
  );
}
