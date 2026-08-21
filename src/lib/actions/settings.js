'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { db } from '@/db';
import { extensionTokens } from '@/db/schema';
import { issueToken } from '@/lib/tokens';

export async function createExtensionToken() {
  const session = await auth();
  if (!session?.user) return { ok: false, error: 'Not signed in.' };

  // One live token at a time keeps the mental model simple: re-linking the
  // extension invalidates the old browser rather than silently leaving it
  // authorised.
  await db
    .update(extensionTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(extensionTokens.userId, session.user.id),
        isNull(extensionTokens.revokedAt)
      )
    );

  const plaintext = await issueToken({ userId: session.user.id });
  revalidatePath('/settings');

  // Returned once and never again — only the digest is stored.
  return { ok: true, token: plaintext };
}

export async function revokeExtensionTokens() {
  const session = await auth();
  if (!session?.user) return { ok: false, error: 'Not signed in.' };

  await db
    .update(extensionTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(extensionTokens.userId, session.user.id),
        isNull(extensionTokens.revokedAt)
      )
    );

  revalidatePath('/settings');
  return { ok: true, revoked: true };
}
