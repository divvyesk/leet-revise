/**
 * Runs in the page's MAIN world so it can observe LeetCode's own network calls.
 *
 * Why the network layer and not the DOM: every predecessor to this extension
 * (LeetHub 1.0 → 2.0 → 3.0 → GitCode) broke because it read the React tree and
 * LeetCode reshuffled it. The internal request/response shapes have been far
 * more stable, and the submit request body already carries the source code, so
 * there is no need to reach into the editor at all.
 *
 * Hard rule: this must never break the host page. Every hook passes the original
 * call through untouched and swallows its own errors.
 */
(() => {
  // Two routes lead into the page world: the manifest's MAIN-world content
  // script, and a <script> tag injected by content.js when that registration
  // does not take. Whichever arrives first wins; the other must not re-patch
  // fetch on top of itself.
  if (window.__leetreviseInterceptorLoaded) return;
  window.__leetreviseInterceptorLoaded = true;

  // Bump alongside manifest.version. Printed on load so "am I running the build
  // I just wrote?" is answerable directly, rather than by comparing line numbers
  // in a stack trace.
  const BUILD = '0.1.3';
  window.__leetreviseBuild = BUILD;

  // Tolerate a trailing query string — anchoring these to end-of-string made
  // them silently miss any request LeetCode decorates with parameters.
  const SUBMIT_RE = /\/problems\/([^/?#]+)\/submit\/?(?:[?#]|$)/;
  // LeetCode serves this as /submissions/detail/{id}/check/ and, currently,
  // /submissions/detail/{id}/v2/check/. The version segment is optional and
  // open-ended so a future /v3/ does not silently stop capture the way /v2/
  // already did once.
  const CHECK_RE = /\/submissions\/detail\/(\d+)\/(?:v\d+\/)?check\/?(?:[?#]|$)/;
  const CHANNEL = 'leetrevise:capture';

  // Turn on from the LeetCode console with:
  //   localStorage.setItem('leetrevise:debug', '1')
  // Prints every request that looks submission-related, so a change to
  // LeetCode's endpoints can be identified rather than guessed at.
  const debug = (() => {
    try {
      return localStorage.getItem('leetrevise:debug') === '1';
    } catch {
      return false;
    }
  })();

  function trace(...args) {
    if (debug) console.log('[leetrevise]', ...args);
  }

  // Unconditional, and deliberately so: when capture fails the first question is
  // always "did this file even run?", and a marker that is itself behind a flag
  // cannot answer that.
  console.log(
    `[leetrevise] interceptor build ${BUILD} loaded on`,
    window.location.pathname,
    debug ? '(verbose)' : ''
  );

  function traceCandidate(url) {
    if (!debug) return;
    if (/submit|check|interpret|submission/i.test(String(url))) {
      trace('saw', String(url), {
        submitMatch: SUBMIT_RE.test(String(url)),
        checkMatch: CHECK_RE.test(String(url)),
      });
    }
  }

  // submission_id -> { slug, code, language }
  const pending = new Map();

  function emit(type, payload) {
    try {
      window.postMessage({ source: CHANNEL, type, payload }, window.origin);
    } catch {
      /* never let reporting break the page */
    }
  }

  function rememberSubmit(url, requestBody, responseText) {
    const match = String(url).match(SUBMIT_RE);
    if (!match) return;

    let slug = match[1];
    let code = null;
    let language = null;

    try {
      const body =
        typeof requestBody === 'string' ? JSON.parse(requestBody) : requestBody;
      code = body?.typed_code ?? null;
      language = body?.lang ?? null;
    } catch {
      /* body was not JSON we understand; carry on without the code */
    }

    let submissionId = null;
    try {
      const res = JSON.parse(responseText);
      if (res?.submission_id != null) {
        submissionId = String(res.submission_id);
        pending.set(submissionId, { slug, code, language });
      }
    } catch {
      /* no submission id means we cannot correlate; the check hook still fires */
    }

    // The id travels with this event so the content script can recognise the
    // result page LeetCode is about to navigate to as one of ours.
    emit('submit_started', { slug, language, submission_id: submissionId });
  }

  function reportCheck(url, responseText) {
    const match = String(url).match(CHECK_RE);
    if (!match) return;

    const submissionId = match[1];
    let res;
    try {
      res = JSON.parse(responseText);
    } catch {
      return;
    }

    trace('check response', {
      state: res?.state,
      status_msg: res?.status_msg,
      keys: Object.keys(res ?? {}).join(','),
    });

    // LeetCode polls this endpoint; only the terminal response is meaningful.
    // A finished run is identified by an explicit SUCCESS state, or — should a
    // future revision drop that field — by the presence of a verdict.
    const finished =
      res?.state === 'SUCCESS' || (res?.state == null && res?.status_msg);
    if (!finished) return;

    const context = pending.get(submissionId) ?? {};
    pending.delete(submissionId);

    trace('accepted result', res.status_msg, 'code:', Boolean(context.code));

    emit('submission_result', {
      submission_id: submissionId,
      slug: context.slug ?? slugFromLocation(),
      code: context.code ?? null,
      language: context.language ?? res.pretty_lang ?? res.lang ?? null,
      status_msg: res.status_msg ?? null,
      runtime_ms: parseRuntime(res.status_runtime),
      memory_mb: parseMemory(res.status_memory),
      total_correct: res.total_correct ?? null,
      total_testcases: res.total_testcases ?? null,
    });
  }

  function slugFromLocation() {
    const m = window.location.pathname.match(/\/problems\/([^/]+)/);
    return m ? m[1] : null;
  }

  function parseRuntime(value) {
    if (!value) return null;
    const m = String(value).match(/([\d.]+)\s*ms/);
    return m ? Math.round(Number(m[1])) : null;
  }

  function parseMemory(value) {
    if (!value) return null;
    const m = String(value).match(/([\d.]+)\s*MB/i);
    return m ? Number(m[1]) : null;
  }

  /* ------------------------------------------------------------------ fetch */

  const nativeFetch = window.fetch;
  window.fetch = async function (...args) {
    const response = await nativeFetch.apply(this, args);

    try {
      const request = args[0];
      const url =
        typeof request === 'string' ? request : (request?.url ?? '');

      traceCandidate(url);

      if (SUBMIT_RE.test(url) || CHECK_RE.test(url)) {
        // Read from a clone so the page still gets an unconsumed body.
        const text = await response.clone().text();
        if (SUBMIT_RE.test(url)) {
          rememberSubmit(url, args[1]?.body, text);
        } else {
          reportCheck(url, text);
        }
      }
    } catch {
      /* observation failure must not affect the response */
    }

    return response;
  };

  /* -------------------------------------------------------------------- XHR */

  const nativeOpen = XMLHttpRequest.prototype.open;
  const nativeSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__lrvUrl = url;
    return nativeOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (body) {
    try {
      const url = this.__lrvUrl ?? '';
      traceCandidate(url);
      if (SUBMIT_RE.test(url) || CHECK_RE.test(url)) {
        this.addEventListener('load', () => {
          try {
            const text = this.responseText;
            if (SUBMIT_RE.test(url)) rememberSubmit(url, body, text);
            else reportCheck(url, text);
          } catch {
            /* ignore */
          }
        });
      }
    } catch {
      /* ignore */
    }
    return nativeSend.call(this, body);
  };
})();
