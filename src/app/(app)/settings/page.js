import { and, desc, eq, isNull } from 'drizzle-orm';
import { auth } from '@/auth';
import { db } from '@/db';
import { extensionTokens } from '@/db/schema';
import ExtensionToken from '@/components/ExtensionToken';

export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const session = await auth();

  const [activeToken] = await db
    .select({
      id: extensionTokens.id,
      createdAt: extensionTokens.createdAt,
      lastUsedAt: extensionTokens.lastUsedAt,
    })
    .from(extensionTokens)
    .where(
      and(
        eq(extensionTokens.userId, session.user.id),
        isNull(extensionTokens.revokedAt)
      )
    )
    .orderBy(desc(extensionTokens.createdAt))
    .limit(1);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Settings</h1>
      </div>

      <ExtensionToken activeToken={activeToken ?? null} />

      <div className="lc-card p-5">
        <h2 className="text-sm font-semibold tracking-tight">
          Installing the extension
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-fg-dim">
          Not on the Chrome Web Store yet, so it loads unpacked. This works
          indefinitely — publishing only matters for distributing it to other
          people.
        </p>
        <ol className="mt-3 space-y-1.5 text-[13px] text-fg-muted">
          {[
            <>
              Open <code className="font-mono text-fg">chrome://extensions</code>
            </>,
            <>
              Turn on <strong className="font-medium text-fg">Developer mode</strong>{' '}
              (top right)
            </>,
            <>
              Click <strong className="font-medium text-fg">Load unpacked</strong>{' '}
              and pick the{' '}
              <code className="font-mono text-fg">extension/</code> folder
            </>,
            'Agree to the data disclosure on the setup page that opens',
            'Paste the token above, save, and solve something on LeetCode',
          ].map((step, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="font-mono text-[12px] text-fg-dim">{i + 1}.</span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
