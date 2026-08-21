'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/db';
import { attempts, problemStates, reviewLogs } from '@/db/schema';
import { applyReview, confidenceFor } from '@/lib/fsrs';

const schema = z.object({
  problemSlug: z.string().min(1).max(200),
  externalTitle: z.string().max(200).optional().nullable(),
  externalUrl: z.union([z.string().url(), z.literal('')]).optional().nullable(),
  code: z.string().max(100_000).optional().nullable(),
  language: z.string().max(40).optional().nullable(),
  grade: z.enum(['again', 'hard', 'good', 'easy']),
  solvedAt: z.string().min(1),
  minutesTaken: z.coerce.number().int().min(0).max(1440).optional().nullable(),
  failedAttempts: z.coerce.number().int().min(0).max(999).optional().nullable(),
});

export async function logManualSolve(_prevState, formData) {
  const session = await auth();
  if (!session?.user) return { ok: false, error: 'Not signed in.' };

  const raw = Object.fromEntries(formData);
  for (const k of ['minutesTaken', 'failedAttempts']) {
    if (raw[k] === '') raw[k] = null;
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Check the form and try again.',
    };
  }

  const data = parsed.data;
  const userId = session.user.id;
  const submittedAt = new Date(data.solvedAt);
  if (Number.isNaN(submittedAt.getTime())) {
    return { ok: false, error: 'That solve date is not valid.' };
  }
  if (submittedAt.getTime() > Date.now() + 60_000) {
    return { ok: false, error: 'Solve date cannot be in the future.' };
  }

  // Timing signals raise the confidence weight this review carries (spec 5.2).
  const hasTiming =
    data.minutesTaken != null || data.failedAttempts != null;
  const confidence = confidenceFor({ source: 'manual', hasTiming });

  const inserted = await db
    .insert(attempts)
    .values({
      userId,
      problemSlug: data.problemSlug,
      code: data.code || null,
      language: data.language || null,
      status: data.grade === 'again' ? 'Attempted' : 'Accepted',
      submittedAt,
      source: 'manual',
      selfReportedGrade: data.grade,
      // With no telemetry to derive from, what the user reported *is* the
      // grade — recorded in both columns so the two paths read alike, with
      // `source` remaining the thing that says how much to trust it.
      derivedGrade: data.grade,
      gradeReason: 'Self-reported.',
      externalUrl: data.externalUrl || null,
      telemetryJson: {
        self_reported: true,
        minutes_taken: data.minutesTaken ?? null,
        failed_attempts: data.failedAttempts ?? null,
        external_title: data.externalTitle || null,
      },
    })
    .onConflictDoNothing()
    .returning({ id: attempts.id });

  if (!inserted.length) {
    return {
      ok: false,
      error:
        'You already logged this problem at that exact time. Adjust the solve time if this was a separate attempt.',
    };
  }

  const [existing] = await db
    .select()
    .from(problemStates)
    .where(
      and(
        eq(problemStates.userId, userId),
        eq(problemStates.problemSlug, data.problemSlug)
      )
    )
    .limit(1);

  const next = applyReview({
    row: existing ?? null,
    grade: data.grade,
    confidence,
    now: submittedAt,
    targetRetention: session.user.targetRetention ?? 0.9,
  });

  const solvedNow = data.grade !== 'again';

  if (existing) {
    await db
      .update(problemStates)
      .set({
        firstSolvedAt:
          existing.firstSolvedAt ?? (solvedNow ? submittedAt : null),
        lastAttemptedAt: submittedAt,
        totalAttempts: existing.totalAttempts + 1,
        stability: next.stability,
        difficultyFsrs: next.difficulty,
        dueAt: next.dueAt,
        lapses: next.lapses,
        reviewCount: next.reviewCount,
        state: next.state,
      })
      .where(
        and(
          eq(problemStates.userId, userId),
          eq(problemStates.problemSlug, data.problemSlug)
        )
      );

    // Only an attempt on something already solved is a *review*; the first
    // solve just creates the schedule.
    await db.insert(reviewLogs).values({
      userId,
      problemSlug: data.problemSlug,
      mode: 'resolve',
      derivedGrade: data.grade,
      confidence,
      source: 'manual',
      reviewedAt: submittedAt,
      elapsedStability: next.elapsedStability,
      newStability: next.newStability,
      elapsedMinutes: data.minutesTaken ?? null,
      gradeInputsJson: {
        self_reported_grade: data.grade,
        minutes_taken: data.minutesTaken ?? null,
        failed_attempts: data.failedAttempts ?? null,
        undamped_stability: next.undampedStability,
      },
    });
  } else {
    await db.insert(problemStates).values({
      userId,
      problemSlug: data.problemSlug,
      firstSolvedAt: solvedNow ? submittedAt : null,
      lastAttemptedAt: submittedAt,
      totalAttempts: 1,
      stability: next.stability,
      difficultyFsrs: next.difficulty,
      dueAt: next.dueAt,
      lapses: next.lapses,
      reviewCount: next.reviewCount,
      state: next.state,
    });
  }

  revalidatePath('/dashboard');
  revalidatePath('/problems');
  revalidatePath(`/problems/${data.problemSlug}`);

  return {
    ok: true,
    // Changes on every successful save; the form uses it as a remount key so
    // the fields reset without an effect writing state back.
    token: inserted[0].id,
    problemSlug: data.problemSlug,
    dueAt: next.dueAt.toISOString(),
    stability: next.stability,
    confidence,
  };
}
