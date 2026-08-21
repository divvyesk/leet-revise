'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/db';
import { notes } from '@/db/schema';
import { COMPLEXITY_OPTIONS } from '@/lib/complexity';

const complexityValues = COMPLEXITY_OPTIONS.map((o) => o.value);

const complexitySchema = z.object({
  problemSlug: z.string().min(1),
  statedTimeCx: z.enum(complexityValues),
  statedSpaceCx: z.enum(complexityValues),
  justificationMd: z.string().max(5000).optional().nullable(),
});

export async function saveComplexity(_prev, formData) {
  const session = await auth();
  if (!session?.user) return { ok: false, error: 'Not signed in.' };

  const parsed = complexitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, error: 'Pick both a time and a space complexity.' };
  }

  const { problemSlug, statedTimeCx, statedSpaceCx, justificationMd } =
    parsed.data;

  await db
    .insert(notes)
    .values({
      userId: session.user.id,
      problemSlug,
      statedTimeCx,
      statedSpaceCx,
      justificationMd: justificationMd || null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [notes.userId, notes.problemSlug],
      set: {
        statedTimeCx,
        statedSpaceCx,
        justificationMd: justificationMd || null,
        updatedAt: new Date(),
      },
    });

  revalidatePath(`/problems/${problemSlug}`);
  return { ok: true };
}

const notesSchema = z.object({
  problemSlug: z.string().min(1),
  approachMd: z.string().max(20_000),
});

export async function saveNotes(_prev, formData) {
  const session = await auth();
  if (!session?.user) return { ok: false, error: 'Not signed in.' };

  const parsed = notesSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: 'Could not save notes.' };

  const { problemSlug, approachMd } = parsed.data;

  await db
    .insert(notes)
    .values({
      userId: session.user.id,
      problemSlug,
      approachMd,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [notes.userId, notes.problemSlug],
      set: { approachMd, updatedAt: new Date() },
    });

  revalidatePath(`/problems/${problemSlug}`);
  return { ok: true };
}
