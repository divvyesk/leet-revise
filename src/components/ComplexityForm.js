'use client';

import { useActionState } from 'react';
import { saveComplexity } from '@/lib/actions/notes';
import { COMPLEXITY_OPTIONS } from '@/lib/complexity';

export default function ComplexityForm({
  problemSlug,
  initialTime,
  initialSpace,
  initialJustification,
}) {
  const [state, formAction, pending] = useActionState(saveComplexity, null);

  return (
    <form action={formAction} className="lc-card p-4">
      <input type="hidden" name="problemSlug" value={problemSlug} />

      <h3 className="text-sm font-medium">Your analysis</h3>
      <p className="mt-1 text-[12px] leading-relaxed text-fg-dim">
        Commit to an answer before you see the optimal. That ordering is the
        point — checking first turns this into recognition instead of analysis.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-[13px] font-medium">
            Time complexity
          </label>
          <select
            name="statedTimeCx"
            defaultValue={initialTime}
            required
            className="lc-input font-mono"
          >
            <option value="" disabled>
              Select…
            </option>
            {COMPLEXITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[13px] font-medium">
            Space complexity
          </label>
          <select
            name="statedSpaceCx"
            defaultValue={initialSpace}
            required
            className="lc-input font-mono"
          >
            <option value="" disabled>
              Select…
            </option>
            {COMPLEXITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4">
        <label className="mb-1.5 block text-[13px] font-medium">
          Justification{' '}
          <span className="font-normal text-fg-dim">(optional)</span>
        </label>
        <textarea
          name="justificationMd"
          rows={3}
          defaultValue={initialJustification}
          placeholder="Why is it that bound?"
          className="lc-input resize-y"
        />
      </div>

      {state?.error ? (
        <p className="mt-3 text-[13px] text-danger">{state.error}</p>
      ) : null}

      <div className="mt-4 flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="lc-btn lc-btn-primary"
        >
          {pending ? 'Saving…' : 'Commit answer'}
        </button>
        {state?.ok ? (
          <span className="text-[13px] text-ok">Saved.</span>
        ) : null}
      </div>
    </form>
  );
}
