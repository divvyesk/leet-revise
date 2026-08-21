/**
 * Service worker: owns the token, the outbound queue, and retries.
 *
 * A submission is the one thing this extension exists to not lose. Anything
 * that cannot be delivered immediately is persisted to chrome.storage.local and
 * retried on an alarm, so a backend outage or a closed laptop costs nothing —
 * the ingest endpoint dedupes on (user, problem, submitted_at), so replaying is
 * always safe.
 */

const QUEUE_KEY = 'queue';
const ALARM = 'leetrevise:flush';
const MAX_ATTEMPTS = 12;
const DEFAULT_API = 'http://localhost:3000';

async function getSettings() {
  const { token, apiBase, consentedAt } = await chrome.storage.local.get([
    'token',
    'apiBase',
    'consentedAt',
  ]);
  return {
    token: token ?? null,
    apiBase: (apiBase ?? DEFAULT_API).replace(/\/+$/, ''),
    consentedAt: consentedAt ?? null,
  };
}

async function readQueue() {
  const { [QUEUE_KEY]: queue } = await chrome.storage.local.get(QUEUE_KEY);
  return Array.isArray(queue) ? queue : [];
}

async function writeQueue(queue) {
  await chrome.storage.local.set({ [QUEUE_KEY]: queue });
}

async function enqueue(payload) {
  const queue = await readQueue();
  queue.push({
    id: crypto.randomUUID(),
    payload,
    attempts: 0,
    queuedAt: Date.now(),
    lastError: null,
  });
  await writeQueue(queue);
}

async function setStatus(patch) {
  const { status } = await chrome.storage.local.get('status');
  await chrome.storage.local.set({
    status: { ...(status ?? {}), ...patch, updatedAt: Date.now() },
  });
}

/**
 * @returns {'sent'|'retry'|'drop'}
 */
async function deliver(item, { token, apiBase }) {
  let response;
  try {
    response = await fetch(`${apiBase}/api/v1/submissions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(item.payload),
    });
  } catch (err) {
    item.lastError = `network: ${err?.message ?? 'unreachable'}`;
    return 'retry';
  }

  if (response.ok) return 'sent';

  // 401 means the token is wrong or revoked: retrying cannot fix it, and
  // hammering a rejected credential is worse than surfacing the problem.
  if (response.status === 401) {
    item.lastError = 'unauthorized';
    await setStatus({ linked: false, lastError: 'Token rejected. Re-link.' });
    return 'retry';
  }

  // The payload itself is bad; replaying it forever would never succeed.
  if (response.status === 422 || response.status === 400) {
    item.lastError = `rejected: ${response.status}`;
    return 'drop';
  }

  item.lastError = `server: ${response.status}`;
  return 'retry';
}

async function flush() {
  const settings = await getSettings();
  if (!settings.token) {
    await setStatus({ linked: false, lastError: 'Not linked yet.' });
    return;
  }

  const queue = await readQueue();
  if (!queue.length) {
    // Nothing to send is the healthy state, not a silent one: without this the
    // "not linked yet" error written before a token existed would never be
    // cleared, and the popup would keep contradicting the options page.
    await setStatus({ linked: true, pending: 0, lastError: null });
    return;
  }

  const remaining = [];
  let sent = 0;

  for (const item of queue) {
    const outcome = await deliver(item, settings);

    if (outcome === 'sent') {
      sent += 1;
      continue;
    }
    if (outcome === 'drop') continue;

    item.attempts += 1;
    if (item.attempts < MAX_ATTEMPTS) remaining.push(item);
  }

  await writeQueue(remaining);
  await setStatus({
    linked: true,
    pending: remaining.length,
    lastSentAt: sent ? Date.now() : undefined,
    lastError: remaining.length ? (remaining[0].lastError ?? null) : null,
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'leetrevise:submission') {
    (async () => {
      const { consentedAt } = await getSettings();
      // No consent, no collection. The options page is where that is granted.
      if (!consentedAt) {
        await setStatus({ lastError: 'Waiting for consent in options.' });
        sendResponse({ ok: false, reason: 'no_consent' });
        return;
      }
      await enqueue(message.payload);
      await flush();
      sendResponse({ ok: true });
    })();
    return true; // async response
  }

  if (message?.type === 'leetrevise:flush') {
    flush().then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});

// The service worker re-runs this file every time it wakes, so this doubles as
// a self-heal: whatever the stored status claimed, it gets recomputed on wake.
void flush();

chrome.alarms.create(ALARM, { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) void flush();
});

chrome.runtime.onStartup.addListener(() => void flush());
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') {
    // Disclosure has to happen in the extension's own UI with an explicit
    // action, so the first run goes straight to the consent screen.
    await chrome.runtime.openOptionsPage();
  }
});
