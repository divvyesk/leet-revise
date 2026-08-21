'use client';

import { useActionState } from 'react';
import {
  createExtensionToken,
  revokeExtensionTokens,
} from '@/lib/actions/settings';

export default function ExtensionToken({ activeToken }) {
  const [created, createAction, creating] = useActionState(
    createExtensionToken,
    null
  );
  const [revoked, revokeAction, revoking] = useActionState(
    revokeExtensionTokens,
    null
  );

  const linked = Boolean(activeToken) && !revoked?.revoked;

  return (
    <div className="lc-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">
            Extension connection
          </h2>
          <p className="mt-1 max-w-lg text-[13px] leading-relaxed text-fg-dim">
            The extension authenticates with a token scoped to submission
            ingest. It cannot read your account or act on your behalf beyond
            recording solves.
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] ${
            linked
              ? 'bg-easy/15 text-easy'
              : 'bg-surface-3 text-fg-dim'
          }`}
        >
          {linked ? 'linked' : 'not linked'}
        </span>
      </div>

      {linked && activeToken ? (
        <dl className="mt-4 grid gap-2 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="text-[11px] text-fg-dim">Created</dt>
            <dd className="font-mono">
              {new Date(activeToken.createdAt).toLocaleDateString()}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-fg-dim">Last submission received</dt>
            <dd className="font-mono">
              {activeToken.lastUsedAt
                ? new Date(activeToken.lastUsedAt).toLocaleString()
                : 'never'}
            </dd>
          </div>
        </dl>
      ) : null}

      {created?.token ? (
        <div className="mt-4 rounded-md border border-brand-dim bg-brand/5 p-3">
          <p className="text-[12px] text-brand">
            Copy this now — it is not shown again.
          </p>
          <code className="mt-2 block overflow-x-auto rounded bg-surface-2 p-2.5 font-mono text-[12px] text-fg">
            {created.token}
          </code>
          <p className="mt-2 text-[12px] leading-relaxed text-fg-dim">
            Paste it into the extension&rsquo;s options page to link this
            account.
          </p>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <form action={createAction}>
          <button
            type="submit"
            disabled={creating}
            className="lc-btn lc-btn-primary"
          >
            {creating
              ? 'Generating…'
              : linked
                ? 'Regenerate token'
                : 'Generate token'}
          </button>
        </form>

        {linked ? (
          <form action={revokeAction}>
            <button
              type="submit"
              disabled={revoking}
              className="lc-btn lc-btn-ghost"
            >
              {revoking ? 'Revoking…' : 'Revoke'}
            </button>
          </form>
        ) : null}
      </div>

      {linked ? (
        <p className="mt-2 text-[12px] text-fg-dim">
          Regenerating revokes the current token, so any browser still using it
          stops reporting.
        </p>
      ) : null}
    </div>
  );
}
