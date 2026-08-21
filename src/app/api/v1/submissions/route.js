import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import {
  attempts,
  problems,
  problemStates,
  reviewLogs,
  users,
} from '@/db/schema';
import { bearerFrom, resolveToken, touchToken } from '@/lib/tokens';
import { deriveGrade } from '@/lib/grading';
import { applyReview, confidenceFor } from '@/lib/fsrs';
import { getSolveBaselines } from '@/lib/queries';

const telemetrySchema = z
  .object({
    session_started_at: z.string().optional().nullable(),
    failed_submissions: z.number().int().min(0).max(999).optional(),
    opened_own_past_solution: z.boolean().optional(),
    opened_editorial: z.boolean().optional(),
    opened_discussion: z.boolean().optional(),
    hints_requested: z.number().int().min(0).max(99).optional(),
    review_session_id: z.string().optional().nullable(),
  })
  .partial()
  .optional()
  .nullable();

const payloadSchema = z.object({
  problem_slug: z.string().min(1).max(200),
  code: z.string().max(200_000).optional().nullable(),
  language: z.string().max(40).optional().nullable(),
  status: z.string().max(40).default('Accepted'),
  runtime_ms: z.number().int().min(0).optional().nullable(),
  memory_mb: z.number().min(0).optional().nullable(),
  submitted_at: z.string(),
  telemetry: telemetrySchema,
});

function json(body, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request) {
  const token = bearerFrom(request);
  if (!token) {
    return json({ error: 'missing_token' }, 401);
  }

  const auth = await resolveToken(token);
  if (!auth) {
    return json({ error: 'invalid_token' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: 'invalid_payload', issues: parsed.error.issues.slice(0, 5) },
      422
    );
  }

  const p = parsed.data;
  const submittedAt = new Date(p.submitted_at);
  if (Number.isNaN(submittedAt.getTime())) {
    return json({ error: 'invalid_submitted_at' }, 422);
  }

  const { userId, tokenId } = auth;
  const solved = p.status === 'Accepted';
  const telemetry = p.telemetry ?? {};
  const reviewSessionId = telemetry.review_session_id ?? null;

  // Idempotency. The extension's retry queue will resend, and a duplicate must
  // not double-count a review or move the schedule twice (spec 2).
  const inserted = await db
    .insert(attempts)
    .values({
      userId,
      problemSlug: p.problem_slug,
      code: p.code ?? null,
      language: p.language ?? null,
      status: p.status,
      runtimeMs: p.runtime_ms ?? null,
      memoryMb: p.memory_mb ?? null,
      submittedAt,
      reviewSessionId,
      telemetryJson: telemetry,
      source: 'extension',
    })
    .onConflictDoNothing()
    .returning({ id: attempts.id });

  if (!inserted.length) {
    await touchToken(tokenId);
    return json({ ok: true, deduplicated: true }, 200);
  }

  const attemptId = inserted[0].id;

  const [user] = await db
    .select({ targetRetention: users.targetRetention })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  const baselines = await getSolveBaselines(userId);
  const [problemRow] = await db
    .select({ state: problemStates })
    .from(problemStates)
    .where(
      and(
        eq(problemStates.userId, userId),
        eq(problemStates.problemSlug, p.problem_slug)
      )
    )
    .limit(1);
  const existing = problemRow?.state ?? null;

  const difficulty = await difficultyFor(p.problem_slug);
  const { grade, reason, inputs } = deriveGrade({
    telemetry,
    submittedAt,
    solved,
    baselineMinutes: difficulty ? (baselines.get(difficulty) ?? null) : null,
  });

  // Recorded on the attempt itself: review_logs covers reviews only, so a first
  // solve would otherwise leave no trace of how it was graded.
  await db
    .update(attempts)
    .set({ derivedGrade: grade, gradeReason: reason })
    .where(eq(attempts.id, attemptId));

  const confidence = confidenceFor({ source: 'extension' });
  const next = applyReview({
    row: existing,
    grade,
    confidence,
    now: submittedAt,
    targetRetention: user?.targetRetention ?? 0.9,
  });

  if (existing) {
    await db
      .update(problemStates)
      .set({
        firstSolvedAt: existing.firstSolvedAt ?? (solved ? submittedAt : null),
        lastAttemptedAt: submittedAt,
        totalAttempts: existing.totalAttempts + 1,
        bestRuntimeMs: bestRuntime(existing.bestRuntimeMs, p.runtime_ms),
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
          eq(problemStates.problemSlug, p.problem_slug)
        )
      );

    await db.insert(reviewLogs).values({
      userId,
      problemSlug: p.problem_slug,
      mode: 'resolve',
      derivedGrade: grade,
      confidence,
      source: 'extension',
      reviewedAt: submittedAt,
      elapsedStability: next.elapsedStability,
      newStability: next.newStability,
      elapsedMinutes:
        inputs.elapsed_minutes != null
          ? Math.round(inputs.elapsed_minutes)
          : null,
      reviewSessionId,
      gradeInputsJson: { ...inputs, reason, undamped: next.undampedStability },
    });
  } else {
    await db.insert(problemStates).values({
      userId,
      problemSlug: p.problem_slug,
      firstSolvedAt: solved ? submittedAt : null,
      lastAttemptedAt: submittedAt,
      totalAttempts: 1,
      bestRuntimeMs: p.runtime_ms ?? null,
      stability: next.stability,
      difficultyFsrs: next.difficulty,
      dueAt: next.dueAt,
      lapses: next.lapses,
      reviewCount: next.reviewCount,
      state: next.state,
    });
  }

  await touchToken(tokenId);

  return json(
    {
      ok: true,
      attempt_id: attemptId,
      grade,
      reason,
      confidence,
      stability_days: Number(next.stability.toFixed(2)),
      due_at: next.dueAt.toISOString(),
    },
    201
  );
}

function bestRuntime(current, incoming) {
  if (incoming == null) return current ?? null;
  if (current == null) return incoming;
  return Math.min(current, incoming);
}

async function difficultyFor(slug) {
  const [row] = await db
    .select({ difficulty: problems.difficulty })
    .from(problems)
    .where(eq(problems.slug, slug))
    .limit(1);
  return row?.difficulty ?? null;
}
