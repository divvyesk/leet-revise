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
    </div>
  );
}
