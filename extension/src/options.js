const $ = (id) => document.getElementById(id);

const DEFAULT_API = 'http://localhost:3000';

function setStatus(el, message, kind = '') {
  el.textContent = message;
  el.className = `status ${kind}`.trim();
}

async function load() {
  const { token, apiBase, consentedAt, debug } = await chrome.storage.local.get([
    'token',
    'apiBase',
    'consentedAt',
    'debug',
  ]);

  $('debug').checked = Boolean(debug);
  setStatus(
    $('debug-state'),
    debug ? 'On. Reload the LeetCode tab, then submit.' : '',
    debug ? 'warn' : ''
  );

  $('apiBase').value = apiBase ?? DEFAULT_API;
  $('token').value = token ?? '';
  $('consent').checked = Boolean(consentedAt);

  setStatus(
    $('consent-state'),
    consentedAt
      ? `Consented ${new Date(consentedAt).toLocaleString()}.`
      : 'Nothing is captured until you agree.',
    consentedAt ? 'ok' : 'warn'
  );

  await refreshQueue();
}

async function refreshQueue() {
  const { queue, status } = await chrome.storage.local.get(['queue', 'status']);
  const pending = Array.isArray(queue) ? queue.length : 0;

  if (pending === 0) {
    const last = status?.lastSentAt
      ? ` Last delivered ${new Date(status.lastSentAt).toLocaleString()}.`
      : '';
    setStatus($('queue-state'), `Nothing waiting.${last}`, 'ok');
    return;
  }

  setStatus(
    $('queue-state'),
    `${pending} submission${pending === 1 ? '' : 's'} waiting. ` +
      `${status?.lastError ? `Last error: ${status.lastError}` : ''}`,
    'warn'
  );
}

$('consent').addEventListener('change', async (e) => {
  if (e.target.checked) {
    const consentedAt = new Date().toISOString();
    await chrome.storage.local.set({ consentedAt });
    setStatus($('consent-state'), 'Consent recorded.', 'ok');
  } else {
    // Withdrawing consent stops collection immediately and clears anything
    // captured but not yet sent.
    await chrome.storage.local.remove('consentedAt');
    await chrome.storage.local.set({ queue: [] });
    setStatus(
      $('consent-state'),
      'Consent withdrawn. Capture is off and the queue was cleared.',
      'warn'
    );
    await refreshQueue();
  }
});

$('save').addEventListener('click', async () => {
  const apiBase = ($('apiBase').value || DEFAULT_API).replace(/\/+$/, '');
  const token = $('token').value.trim();

  if (!token.startsWith('lrv_')) {
    setStatus($('save-state'), 'That does not look like a leetrevise token.', 'err');
    return;
  }

  setStatus($('save-state'), 'Verifying…');

  // A deliberately invalid payload: a valid token answers 422, a bad one 401.
  // This checks the credential without inventing a fake solve.
  let probe;
  try {
    probe = await fetch(`${apiBase}/api/v1/submissions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}),
    });
  } catch {
    setStatus($('save-state'), `Could not reach ${apiBase}.`, 'err');
    return;
  }

  if (probe.status === 401) {
    setStatus($('save-state'), 'Token rejected. Generate a new one.', 'err');
    return;
  }

  await chrome.storage.local.set({ token, apiBase });
  setStatus($('save-state'), 'Linked. Solve something on LeetCode.', 'ok');
  chrome.runtime.sendMessage({ type: 'leetrevise:flush' }, () => {
    void chrome.runtime.lastError;
  });
});

$('unlink').addEventListener('click', async () => {
  await chrome.storage.local.remove(['token', 'status']);
  $('token').value = '';
  setStatus($('save-state'), 'Unlinked. Queued submissions are kept.', 'warn');
});

$('debug').addEventListener('change', async (e) => {
  await chrome.storage.local.set({ debug: e.target.checked });
  setStatus(
    $('debug-state'),
    e.target.checked
      ? 'On. Reload the LeetCode tab, then submit.'
      : 'Off. Reload the LeetCode tab to stop logging.',
    'warn'
  );
});

/**
 * Answers the questions that a silent injection failure otherwise hides: is
 * there a LeetCode tab, can the extension execute in it, and did the content
 * scripts actually land there.
 */
$('selftest').addEventListener('click', async () => {
  const out = $('selftest-out');
  const lines = [];
  const say = (s) => {
    lines.push(s);
    out.textContent = lines.join('\n');
  };

  const manifest = chrome.runtime.getManifest();

  out.className = 'status';
  // First line, because a stale extension build invalidates everything below it.
  say(`extension version: ${manifest.version}`);
  say(`Chrome ${navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] ?? '?'}`);
  const worlds = (manifest.content_scripts ?? [])
    .map((c) => c.world ?? 'ISOLATED')
    .join(', ');
  say(`declared content scripts: ${worlds || 'none'}`);

  // What the manifest asks for and what Chrome actually granted can differ,
  // and that gap is invisible until something undefined is dereferenced.
  try {
    const granted = await chrome.permissions.getAll();
    say(`granted permissions: ${(granted.permissions ?? []).join(', ') || 'none'}`);
    say(`granted origins: ${(granted.origins ?? []).join(', ') || 'none'}`);
  } catch {
    say('could not read granted permissions');
  }

  const apis = ['scripting', 'tabs', 'storage', 'alarms']
    .map((k) => `${k}:${chrome[k] ? 'yes' : 'NO'}`)
    .join('  ');
  say(`apis available: ${apis}`);

  if (!chrome.scripting) {
    out.className = 'status err';
    say('');
    say('chrome.scripting is missing, so Chrome is running an older copy of');
    say('the manifest than the one on disk. Remove the extension entirely at');
    say('chrome://extensions, then Load unpacked again — a plain reload does');
    say('not always pick up permission changes.');
    return;
  }

  let tabs = [];
  try {
    tabs = await chrome.tabs.query({ url: 'https://leetcode.com/problems/*' });
  } catch (err) {
    say(`tabs.query failed: ${err.message}`);
  }

  if (!tabs.length) {
    out.className = 'status warn';
    say('No LeetCode problem tab open. Open one and run this again.');
    return;
  }

  const tab = tabs[0];
  say(`found tab: ${tab.url}`);

  let result;
  try {
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      func: () => ({
        interceptor: Boolean(window.__leetreviseInterceptorLoaded),
        build: window.__leetreviseBuild ?? null,
        fetchPatched: !/\[native code\]/.test(String(window.fetch)),
        href: location.href,
      }),
    });
    result = frame?.result;
  } catch (err) {
    out.className = 'status err';
    say(`executeScript failed: ${err.message}`);
    say('The extension cannot reach the page at all — this is the root cause.');
    return;
  }

  say(`page world reachable: yes`);
  say(`interceptor present: ${result?.interceptor}`);
  say(`interceptor build: ${result?.build ?? 'unknown'}`);
  say(`fetch patched: ${result?.fetchPatched}`);

  const expected = chrome.runtime.getManifest().version;
  if (result?.interceptor && result.build !== expected) {
    out.className = 'status err';
    say('');
    say(`Stale build on that tab (page has ${result.build ?? 'unknown'},`);
    say(`extension is ${expected}). Hard-reload the LeetCode tab:`);
    say('right-click the reload button, "Empty Cache and Hard Reload".');
    return;
  }

  if (!result?.interceptor) {
    out.className = 'status err';
    say('');
    say('Injection works but the content scripts never ran.');
    say('Reload the LeetCode tab, then run this again.');
    return;
  }

  out.className = 'status ok';
  say('');
  say('Capture is armed on that tab. Submit a solution.');
});

$('retry').addEventListener('click', () => {
  setStatus($('queue-state'), 'Retrying…');
  chrome.runtime.sendMessage({ type: 'leetrevise:flush' }, async () => {
    void chrome.runtime.lastError;
    await refreshQueue();
  });
});

load();
