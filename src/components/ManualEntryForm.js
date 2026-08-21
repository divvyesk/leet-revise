'use client';

import { useActionState, useMemo, useState } from 'react';
import Link from 'next/link';
import { logManualSolve } from '@/lib/actions/attempts';
import DifficultyBadge from '@/components/DifficultyBadge';

const GRADES = [
  { value: 'again', label: 'Could not solve it', hint: 'Again' },
  { value: 'hard', label: 'Solved it but struggled', hint: 'Hard' },
  { value: 'good', label: 'Solved it normally', hint: 'Good' },
  { value: 'easy', label: 'Solved it easily', hint: 'Easy' },
];

const LANGUAGES = [
  'python3', 'java', 'cpp', 'c', 'csharp', 'javascript', 'typescript',
  'go', 'rust', 'kotlin', 'swift', 'ruby', 'scala', 'php', 'sql', 'other',
];

function localDateTimeValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export default function ManualEntryForm({ catalog }) {
  const [state, formAction, pending] = useActionState(logManualSolve, null);

  return (
    <form action={formAction} className="space-y-5">
      {/* Remounting on a new token clears every field after a successful save,
          which is cheaper and less bug-prone than resetting each one by hand. */}
      <EntryFields
        key={state?.token ?? 'new'}
        catalog={catalog}
        state={state}
        pending={pending}
      />
    </form>
  );
}

function EntryFields({ catalog, state, pending }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [offPlatform, setOffPlatform] = useState(false);
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return catalog
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.slug.includes(q) ||
          String(p.leetcodeId ?? '') === q
      )
      .slice(0, 8);
  }, [catalog, query]);

  return (
    <>
      {/* ---------------------------------------------------------- problem */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-[13px] font-medium">Problem</label>
          <button
            type="button"
            onClick={() => {
              setOffPlatform((v) => !v);
              setSelected(null);
              setQuery('');
            }}
            className="text-[12px] text-fg-dim underline transition-colors hover:text-fg-muted"
          >
            {offPlatform ? 'Search the catalog instead' : 'Not on LeetCode?'}
          </button>
        </div>

        {offPlatform ? (
          <div className="space-y-2">
            <input
              name="externalTitle"
              required
              placeholder="Problem name"
              className="lc-input"
              onChange={(e) => setQuery(e.target.value)}
            />
            <input
              name="externalUrl"
              type="url"
              placeholder="https://… (optional)"
              className="lc-input"
            />
            <input
              type="hidden"
              name="problemSlug"
              value={`external:${query.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled'}`}
            />
            <p className="text-[12px] text-fg-dim">
              Off-platform solves are tracked but will not link to a catalog
              problem or contribute pattern tags.
            </p>
          </div>
        ) : (
          <div className="relative">
            <input
              value={selected ? selected.title : query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(null);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 120)}
              placeholder="Start typing a title or problem number…"
              className="lc-input"
              autoComplete="off"
              required={!selected}
            />
            <input
              type="hidden"
              name="problemSlug"
              value={selected?.slug ?? ''}
            />

            {open && matches.length > 0 && !selected ? (
              <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-line bg-surface-2 py-1 shadow-lg">
                {matches.map((p) => (
                  <li key={p.slug}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setSelected(p);
                        setOpen(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm transition-colors hover:bg-surface-3"
                    >
                      <span className="w-10 shrink-0 font-mono text-[12px] text-fg-dim">
                        {p.leetcodeId ?? '—'}
                      </span>
                      <span className="flex-1 truncate">{p.title}</span>
                      <DifficultyBadge difficulty={p.difficulty} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {selected ? (
              <p className="mt-1.5 text-[12px] text-fg-dim">
                Selected{' '}
                <span className="font-mono text-fg-muted">{selected.slug}</span>
                {' · '}
                <button
                  type="button"
                  className="underline hover:text-fg-muted"
                  onClick={() => {
                    setSelected(null);
                    setQuery('');
                  }}
                >
                  change
                </button>
              </p>
            ) : null}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------ grade */}
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium">How did it go?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {GRADES.map((g, i) => (
            <label
              key={g.value}
              className="group flex cursor-pointer items-center gap-2.5 rounded-md border border-line bg-surface-2 px-3 py-2.5 transition-colors hover:border-brand-dim has-checked:border-brand has-checked:bg-surface-3"
            >
              <input
                type="radio"
                name="grade"
                value={g.value}
                defaultChecked={i === 2}
                required
                className="accent-brand"
              />
              <span className="text-[13px]">{g.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* ------------------------------------------------------ when / lang */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-[13px] font-medium">
            Solved at
          </label>
          {/* Defaulted on mount rather than at render so the server and client
              do not disagree about "now" during hydration. */}
          <input
            type="datetime-local"
            name="solvedAt"
            required
            ref={(el) => {
              if (el && !el.value) el.value = localDateTimeValue(new Date());
            }}
            className="lc-input"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[13px] font-medium">
            Language
          </label>
          <select name="language" defaultValue="python3" className="lc-input">
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* --------------------------------------------------------- optional */}
      <div className="rounded-md border border-line-soft bg-surface-2/40 p-4">
        <p className="mb-3 text-[12px] text-fg-dim">
          Optional, but filling these in raises how much this entry is trusted —
          from <span className="font-mono">0.5</span> to{' '}
          <span className="font-mono">0.7</span> confidence.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[13px] font-medium">
              Minutes taken
            </label>
            <input
              type="number"
              name="minutesTaken"
              min="0"
              max="1440"
              placeholder="—"
              className="lc-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[13px] font-medium">
              Failed attempts
            </label>
            <input
              type="number"
              name="failedAttempts"
              min="0"
              max="999"
              placeholder="—"
              className="lc-input"
            />
          </div>
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-[13px] font-medium">
          Code <span className="font-normal text-fg-dim">(optional)</span>
        </label>
        <textarea
          name="code"
          rows={6}
          placeholder="Paste your solution…"
          className="lc-input resize-y font-mono text-[12px]"
        />
      </div>

      {state?.error ? (
        <p className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger">
          {state.error}
        </p>
      ) : null}

      {state?.ok ? (
        <div className="rounded-md border border-ok/40 bg-ok/10 px-3 py-2.5 text-[13px]">
          <p className="text-ok">Logged.</p>
          <p className="mt-1 text-fg-muted">
            Next review{' '}
            <span className="font-mono">
              {new Date(state.dueAt).toLocaleDateString()}
            </span>{' '}
            · stability{' '}
            <span className="font-mono">{state.stability.toFixed(1)}d</span> ·
            recorded at{' '}
            <span className="font-mono">{state.confidence}</span> confidence
            {'. '}
            <Link
              href={`/problems/${state.problemSlug}`}
              className="underline hover:text-fg"
            >
              View problem
            </Link>
          </p>
        </div>
      ) : null}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending || (!offPlatform && !selected)}
          className="lc-btn lc-btn-primary"
        >
          {pending ? 'Saving…' : 'Log solve'}
        </button>
        <span className="text-[12px] text-fg-dim">
          Saved as <span className="font-mono">self-reported</span>
        </span>
      </div>
    </>
  );
}
