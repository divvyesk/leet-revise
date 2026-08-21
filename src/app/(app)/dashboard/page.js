import { auth } from '@/auth';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const session = await auth();

  return (
    <div className="space-y-6">
      <div className="lc-card p-5">
        <h1 className="text-lg font-semibold tracking-tight">
          Signed in as {session.user.name ?? session.user.email}
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          Auth and the database are wired up. Revision and new-problem queues
          land next.
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold tracking-tight">Revision</h2>
        <div className="lc-card grid place-items-center p-10 text-center">
          <p className="text-sm text-fg-muted">Nothing due yet.</p>
          <p className="mt-1 text-[13px] text-fg-dim">
            Log a solve or connect the extension to start building state.
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold tracking-tight">
          New problems
        </h2>
        <div className="lc-card grid place-items-center p-10 text-center">
          <p className="text-sm text-fg-muted">No sheet selected yet.</p>
        </div>
      </section>
    </div>
  );
}
