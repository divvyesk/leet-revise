import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { extensionTokens } from '@/db/schema';

const PREFIX = 'lrv_';

/**
 * Tokens are stored only as SHA-256 digests. The plaintext is returned once at
 * creation and never recoverable — a database dump does not hand anyone a
 * working credential.
 *
 * SHA-256 without a KDF is deliberate here and safe: the token is 32 bytes of
 * CSPRNG output, so there is no low-entropy secret to brute-force the way there
 * would be with a user-chosen password.
 */
export function hashToken(plaintext) {
  return createHash('sha256').update(plaintext).digest('hex');
}

export function generateToken() {
  const plaintext = PREFIX + randomBytes(32).toString('base64url');
  return { plaintext, tokenHash: hashToken(plaintext) };
}

export async function issueToken({ userId, label = 'Chrome extension' }) {
  const { plaintext, tokenHash } = generateToken();
  await db.insert(extensionTokens).values({ userId, tokenHash, label });
  return plaintext;
}

/**
 * Resolve a bearer token to its owner. Returns null for unknown or revoked
 * tokens. The digest comparison is constant-time so a caller cannot learn
 * anything from response timing.
 */
export async function resolveToken(plaintext) {
  if (!plaintext || !plaintext.startsWith(PREFIX)) return null;

  const candidateHash = hashToken(plaintext);

  const [row] = await db
    .select()
    .from(extensionTokens)
    .where(
      and(
        eq(extensionTokens.tokenHash, candidateHash),
        isNull(extensionTokens.revokedAt)
      )
    )
    .limit(1);

  if (!row) return null;

  const a = Buffer.from(row.tokenHash, 'hex');
  const b = Buffer.from(candidateHash, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  return { userId: row.userId, tokenId: row.id };
}

export async function touchToken(tokenId) {
  await db
    .update(extensionTokens)
    .set({ lastUsedAt: new Date() })
    .where(eq(extensionTokens.id, tokenId));
}

export function bearerFrom(request) {
  const header = request.headers.get('authorization') ?? '';
  const [scheme, value] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !value) return null;
  return value.trim();
}
