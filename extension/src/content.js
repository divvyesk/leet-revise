/**
 * Isolated-world half of the capture pair.
 *
 * Two jobs: track how the problem was solved (the telemetry that makes grades
 * derived rather than self-reported), and forward finished submissions to the
 * service worker.
 *
 * Telemetry is scoped per problem and kept in sessionStorage, so a page reload
 * mid-solve does not reset the clock or forget that the editorial was opened.
 */
const CHANNEL = 'leetrevise:capture';
const SETTLE_MS = 4000;

/**
 * The interceptor runs in the page world and cannot see chrome.storage, but
 * content scripts share the page's origin — and therefore its localStorage — so
 * that is the handoff. It lands one page load late, which is why the options
 * page says to reload the tab.
 */
// Registered both in the manifest and (as a fallback) programmatically, so this
// file can arrive twice. Listeners must not be attached twice.
if (window.__leetreviseContentLoaded) {
  console.log('[leetrevise] content script already active, skipping');
} else {
  window.__leetreviseContentLoaded = true;
  bootstrap();
}

function bootstrap() {
console.log('[leetrevise] content script loaded on', window.location.pathname);

/**
 * Fallback path into the page world.
 *
 * The manifest already registers the interceptor with `world: "MAIN"`, but that
 * requires a recent Chrome and silently registers nothing when it is not
 * honoured. Injecting it as an extension-hosted <script> works everywhere and
 * is not blocked by LeetCode's CSP the way an inline script would be. The
 * interceptor guards against running twice, so doing both is safe.
 */
(function injectInterceptor() {
  try {
    if (window.__leetreviseInterceptorLoaded) return;
    const el = document.createElement('script');
    // Version-stamped so a rebuilt extension is never served from the page's
    // HTTP cache. Without this the browser happily keeps running the previous
    // build of the interceptor after a reload, which looks exactly like a
    // logic bug and is not one.
    const version = chrome.runtime.getManifest().version_name
      ?? chrome.runtime.getManifest().version;
    el.src = `${chrome.runtime.getURL('src/interceptor.js')}?v=${version}`;
    el.onload = () => el.remove();
    (document.head || document.documentElement).appendChild(el);
  } catch (err) {
    console.warn('[leetrevise] could not inject interceptor:', err?.message);
  }
})();

chrome.storage.local.get(['debug']).then(({ debug }) => {
  try {
    if (debug) localStorage.setItem('leetrevise:debug', '1');
    else localStorage.removeItem('leetrevise:debug');
  } catch {
    /* storage unavailable; diagnostics simply stay off */
  }
});

function slugFromPath(pathname = window.location.pathname) {
  const m = pathname.match(/\/problems\/([^/]+)/);
  return m ? m[1] : null;
}

function storageKey(slug) {
  return `leetrevise:telemetry:${slug}`;
}

function loadTelemetry(slug) {
  if (!slug) return null;
  try {
    const raw = sessionStorage.getItem(storageKey(slug));
    if (raw) return JSON.parse(raw);
  } catch {
    /* fall through to a fresh record */
  }
  const fresh = {
    session_started_at: new Date().toISOString(),
    failed_submissions: 0,
    opened_own_past_solution: false,
    opened_editorial: false,
    opened_discussion: false,
    hints_requested: 0,
    review_session_id: reviewSessionFromUrl(),
  };
  saveTelemetry(slug, fresh);
  return fresh;
}

function saveTelemetry(slug, data) {
  try {
    sessionStorage.setItem(storageKey(slug), JSON.stringify(data));
  } catch {
    /* private mode or quota; telemetry degrades but capture still works */
  }
}

function updateTelemetry(slug, mutate) {
  const current = loadTelemetry(slug);
  if (!current) return null;
  mutate(current);
  saveTelemetry(slug, current);
  return current;
}

function clearTelemetry(slug) {
  try {
    sessionStorage.removeItem(storageKey(slug));
  } catch {
    /* ignore */
  }
}

/**
 * The website launches review problems with ?lrv_session=<id>, which is what
 * separates a graded review from ordinary free practice.
 */
function reviewSessionFromUrl() {
  try {
    const id = new URL(window.location.href).searchParams.get('lrv_session');
    if (id) sessionStorage.setItem('leetrevise:review_session', id);
    return id ?? sessionStorage.getItem('leetrevise:review_session');
  } catch {
    return null;
  }
}

/* ------------------------------------------------------- tab-based signals */

/**
 * Which sub-tab of a problem the user is on is encoded in the URL, which is a
 * far steadier signal than trying to identify panels in the DOM.
 */
/** Submission ids this session created, so their result pages are not peeking. */
function ownSubmissionIds() {
  try {
    return new Set(
      JSON.parse(sessionStorage.getItem('leetrevise:own_submissions') ?? '[]')
    );
  } catch {
    return new Set();
  }
}

function rememberOwnSubmission(id) {
  if (!id) return;
  try {
    const ids = ownSubmissionIds();
    ids.add(String(id));
    sessionStorage.setItem(
      'leetrevise:own_submissions',
      JSON.stringify([...ids])
    );
  } catch {
    /* ignore */
  }
}

function noteRouteSignals() {
  const slug = slugFromPath();
  if (!slug) return;
  const path = window.location.pathname;

  updateTelemetry(slug, (t) => {
    if (/\/editorial\/?$/.test(path)) t.opened_editorial = true;
    if (/\/(solutions|discuss)\b/.test(path)) t.opened_discussion = true;

    // Reading your own accepted attempt before re-solving is the costliest
    // signal there is — it turns recall into recognition.
    //
    // But LeetCode navigates to /submissions/<id>/ by itself the moment a
    // submission is accepted, so treating every such URL as peeking marks you
    // guilty for solving the problem. Only a submission that is not one of this
    // session's own counts.
    const match = path.match(/\/submissions\/(\d+)/);
    if (match) {
      if (!ownSubmissionIds().has(match[1])) t.opened_own_past_solution = true;
    } else if (/\/submissions\/?$/.test(path)) {
      // The bare submissions list is always a deliberate visit.
      t.opened_own_past_solution = true;
    }
  });
}

function watchRouteChanges() {
  noteRouteSignals();

  const fire = () => setTimeout(noteRouteSignals, 0);
  const { pushState, replaceState } = history;

  history.pushState = function (...args) {
    const r = pushState.apply(this, args);
    fire();
    return r;
  };
  history.replaceState = function (...args) {
    const r = replaceState.apply(this, args);
    fire();
    return r;
  };
  window.addEventListener('popstate', fire);
}

function watchHintClicks() {
  document.addEventListener(
    'click',
    (event) => {
      try {
        const el = event.target?.closest?.('button, summary, div[role="button"]');
        if (!el) return;
        const label = (el.textContent ?? '').trim().toLowerCase();
        if (!label.startsWith('hint')) return;

        const slug = slugFromPath();
        if (slug) updateTelemetry(slug, (t) => (t.hints_requested += 1));
      } catch {
        /* ignore */
      }
    },
    true
  );
}

/* --------------------------------------------------------------- capture */

window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  const msg = event.data;
  if (!msg || msg.source !== CHANNEL) return;

  if (msg.type === 'submit_started') {
    const slug = msg.payload?.slug ?? slugFromPath();
    loadTelemetry(slug); // starts the clock on first submit if not already
    // Recorded before LeetCode redirects to this submission's result page, so
    // that navigation is not mistaken for looking up an old solution.
    rememberOwnSubmission(msg.payload?.submission_id);
    return;
  }

  if (msg.type !== 'submission_result') return;

  const result = msg.payload ?? {};
  const slug = result.slug ?? slugFromPath();
  if (!slug) return;

  const accepted = result.status_msg === 'Accepted';

  if (!accepted) {
    // A rejected run is not reported on its own; it is context that makes the
    // eventual accept gradeable.
    updateTelemetry(slug, (t) => (t.failed_submissions += 1));
    return;
  }

  const telemetry = loadTelemetry(slug);

  // LeetHub learned the hard way that state needs a moment to settle after an
  // accept. We read from the network rather than the DOM so this matters less,
  // but the delay costs nothing and still guards against a half-written record.
  setTimeout(() => {
    chrome.runtime.sendMessage(
      {
        type: 'leetrevise:submission',
        payload: {
          problem_slug: slug,
          code: result.code ?? null,
          language: result.language ?? null,
          status: 'Accepted',
          runtime_ms: result.runtime_ms ?? null,
          memory_mb: result.memory_mb ?? null,
          submitted_at: new Date().toISOString(),
          telemetry,
        },
      },
      (response) => {
        void chrome.runtime.lastError;

        // Only reset the clock once the solve is actually accounted for. If the
        // worker refused it — no consent yet, most likely — the session's
        // timings and failed-attempt count are still true and must survive for
        // the next submit.
        if (response?.ok) {
          clearTelemetry(slug);
        } else if (response?.reason === 'no_consent') {
          console.warn(
            '[leetrevise] solve not captured: consent has not been given yet.'
          );
        }
      }
    );
  }, SETTLE_MS);
});

watchRouteChanges();
watchHintClicks();
}
