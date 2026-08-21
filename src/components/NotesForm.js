'use client';

import { useActionState } from 'react';
import { saveNotes } from '@/lib/actions/notes';

const TEMPLATE = `## Approach
One line.

## Key insight
The thing that makes it work.

## What tripped me up

## Related problems
`;

export default function NotesForm({ problemSlug, initial }) {
  const [state, formAction, pending] = useActionState(saveNotes, null);

  return (
    <form action={formAction} className="lc-card p-4">
      <input type="hidden" name="problemSlug" value={problemSlug} />

      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium">Notes</h3>
        <span className="text-[12px] text-fg-dim">Markdown</span>
      </div>
      <p className="mt-1 text-[12px] leading-relaxed text-fg-dim">
        These become the retrieval corpus for &ldquo;have I seen this
        before?&rdquo;, so what you write here compounds.
      </p>

      <textarea
        name="approachMd"
        rows={14}
        defaultValue={initial || TEMPLATE}
        className="lc-input mt-3 resize-y font-mono text-[12px] leading-relaxed"
      />

      {state?.error ? (
        <p className="mt-3 text-[13px] text-danger">{state.error}</p>
      ) : null}

      <div className="mt-3 flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="lc-btn lc-btn-primary"
        >
          {pending ? 'Saving…' : 'Save notes'}
        </button>
        {state?.ok ? (
          <span className="text-[13px] text-ok">Saved.</span>
        ) : null}
      </div>
    </form>
  );
}
