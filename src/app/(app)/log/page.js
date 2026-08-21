import { listProblemsForSearch } from '@/lib/queries';
import ManualEntryForm from '@/components/ManualEntryForm';

export const metadata = { title: 'Log a solve' };

export default async function LogPage() {
  const catalog = await listProblemsForSearch();

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5">
        <h1 className="text-lg font-semibold tracking-tight">Log a solve</h1>
        <p className="mt-1 text-[13px] leading-relaxed text-fg-dim">
          For anything the extension did not capture — a different browser, an
          interview, a whiteboard, or backfilling old solves. Entries logged
          here are marked self-reported and move your schedule more
          conservatively than captured solves do.
        </p>
      </div>

      <div className="lc-card p-5">
        <ManualEntryForm catalog={catalog} />
      </div>
    </div>
  );
}
