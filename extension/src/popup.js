const $ = (id) => document.getElementById(id);

function setStatus(el, message, kind = '') {
  el.textContent = message;
  el.className = `status ${kind}`.trim();
}

async function render() {
  const { token, consentedAt, queue, status } = await chrome.storage.local.get([
    'token',
    'consentedAt',
    'queue',
    'status',
  ]);

  const pending = Array.isArray(queue) ? queue.length : 0;

  // Consent and token are the ground truth for whether capture is live. The
  // stored status is only a report about the last delivery attempt, so an old
  // error there must not be allowed to claim the extension is unlinked.
  if (!consentedAt) {
    setStatus($('link-state'), 'Consent needed before capture starts.', 'warn');
  } else if (!token) {
    setStatus($('link-state'), 'Not linked to an account.', 'warn');
  } else if (pending && status?.lastError) {
    setStatus($('link-state'), status.lastError, 'err');
  } else {
    setStatus($('link-state'), 'Linked and capturing.', 'ok');
  }
  if (pending) {
    setStatus($('queue-state'), `${pending} waiting to send.`, 'warn');
  } else if (status?.lastSentAt) {
    setStatus(
      $('queue-state'),
      `Last sent ${new Date(status.lastSentAt).toLocaleTimeString()}.`
    );
  } else {
    setStatus($('queue-state'), 'No submissions captured yet.');
  }
}

$('open-options').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('retry').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'leetrevise:flush' }, async () => {
    void chrome.runtime.lastError;
    await render();
  });
});

render();
