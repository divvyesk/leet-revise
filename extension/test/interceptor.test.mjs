/**
 * Exercises interceptor.js against realistic LeetCode payloads.
 *
 * The interceptor is the single most breakage-prone part of this project — it
 * depends on shapes LeetCode does not promise to keep. These cases are recorded
 * from real responses so that when LeetCode does change something, this fails
 * loudly here instead of quietly dropping submissions in the field.
 *
 *   node extension/test/interceptor.test.mjs
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, '..', 'src', 'interceptor.js'), 'utf8');

const SUBMIT_URL = 'https://leetcode.com/problems/two-sum/submit/';
const CHECK_URL = 'https://leetcode.com/submissions/detail/1234567890/check/';

const ACCEPTED = {
  status_code: 10,
  lang: 'python3',
  run_success: true,
  status_runtime: '52 ms',
  memory: 17376000,
  question_id: '1',
  total_correct: 63,
  total_testcases: 63,
  status_memory: '17.4 MB',
  pretty_lang: 'Python3',
  submission_id: '1234567890',
  status_msg: 'Accepted',
  state: 'SUCCESS',
};

const WRONG_ANSWER = {
  ...ACCEPTED,
  status_code: 11,
  status_msg: 'Wrong Answer',
  total_correct: 61,
};

const PENDING = { state: 'PENDING' };

const TYPED_CODE = 'class Solution:\n    def twoSum(self, nums, target):\n        pass';

/** Build a sandbox that mimics just enough of a browser to load the script. */
function makeEnv({ responses }) {
  const messages = [];

  const sandbox = {
    console,
    JSON,
    Map,
    setTimeout,
    crypto,
    XMLHttpRequest: class {
      open() {}
      send() {}
      addEventListener() {}
    },
  };

  sandbox.window = {
    origin: 'https://leetcode.com',
    location: { pathname: '/problems/two-sum/' },
    postMessage: (msg) => messages.push(msg),
    addEventListener: () => {},
    fetch: async (url) => {
      const body = JSON.stringify(responses[url] ?? {});
      return {
        clone: () => ({ text: async () => body }),
        text: async () => body,
      };
    },
  };
  sandbox.XMLHttpRequest.prototype.open = function () {};
  sandbox.XMLHttpRequest.prototype.send = function () {};

  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);

  return { sandbox, messages };
}

async function run(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('interceptor');

await run('captures code from the submit body and correlates via submission_id', async () => {
  const { sandbox, messages } = makeEnv({
    responses: {
      [SUBMIT_URL]: { submission_id: 1234567890 },
      [CHECK_URL]: ACCEPTED,
    },
  });

  await sandbox.window.fetch(SUBMIT_URL, {
    method: 'POST',
    body: JSON.stringify({
      lang: 'python3',
      question_id: '1',
      typed_code: TYPED_CODE,
    }),
  });
  await sandbox.window.fetch(CHECK_URL);

  const result = messages.find((m) => m.type === 'submission_result');
  assert.ok(result, 'no submission_result emitted');

  const p = result.payload;
  assert.equal(p.slug, 'two-sum');
  assert.equal(p.code, TYPED_CODE, 'source code was not carried across');
  assert.equal(p.language, 'python3');
  assert.equal(p.status_msg, 'Accepted');
  assert.equal(p.runtime_ms, 52, 'runtime not parsed from "52 ms"');
  assert.equal(p.memory_mb, 17.4, 'memory not parsed from "17.4 MB"');
});

await run('ignores poll responses that are not terminal', async () => {
  const { sandbox, messages } = makeEnv({ responses: { [CHECK_URL]: PENDING } });
  await sandbox.window.fetch(CHECK_URL);
  assert.equal(
    messages.filter((m) => m.type === 'submission_result').length,
    0,
    'a PENDING poll should not be reported'
  );
});

await run('reports a rejected run so it can be counted as a failed attempt', async () => {
  const { sandbox, messages } = makeEnv({
    responses: { [CHECK_URL]: WRONG_ANSWER },
  });
  await sandbox.window.fetch(CHECK_URL);

  const result = messages.find((m) => m.type === 'submission_result');
  assert.ok(result, 'rejected runs must still be reported');
  assert.equal(result.payload.status_msg, 'Wrong Answer');
});

await run('falls back to the URL slug when the submit call was missed', async () => {
  const { sandbox, messages } = makeEnv({ responses: { [CHECK_URL]: ACCEPTED } });
  await sandbox.window.fetch(CHECK_URL);

  const p = messages.find((m) => m.type === 'submission_result').payload;
  assert.equal(p.slug, 'two-sum', 'should recover the slug from location');
  assert.equal(p.code, null, 'code is unavailable but must not throw');
  assert.equal(p.language, 'Python3', 'falls back to pretty_lang');
});

await run('leaves the response body readable by the page', async () => {
  const { sandbox } = makeEnv({ responses: { [CHECK_URL]: ACCEPTED } });
  const response = await sandbox.window.fetch(CHECK_URL);
  const body = await response.text();
  assert.equal(
    JSON.parse(body).status_msg,
    'Accepted',
    'the page must still be able to read its own response'
  );
});

await run('a malformed response never throws into the page', async () => {
  const { sandbox } = makeEnv({ responses: {} });
  sandbox.window.fetch = (async () => ({
    clone: () => ({ text: async () => 'not json at all' }),
    text: async () => 'not json at all',
  }));
  // Re-run the script so it patches the replacement fetch.
  vm.runInContext(source, sandbox);
  await sandbox.window.fetch(CHECK_URL);
});

await run('matches the versioned /v2/check/ endpoint', async () => {
  // LeetCode moved from /check/ to /v2/check/ and capture stopped dead. Any
  // future version segment must keep working.
  const v2 = 'https://leetcode.com/submissions/detail/2114979606/v2/check/';
  const { sandbox, messages } = makeEnv({ responses: { [v2]: ACCEPTED } });
  await sandbox.window.fetch(v2);

  const result = messages.find((m) => m.type === 'submission_result');
  assert.ok(result, '/v2/check/ must be recognised');
  assert.equal(result.payload.status_msg, 'Accepted');
});

await run('matches a hypothetical future /v3/check/', async () => {
  const v3 = 'https://leetcode.com/submissions/detail/999/v3/check/';
  const { sandbox, messages } = makeEnv({ responses: { [v3]: ACCEPTED } });
  await sandbox.window.fetch(v3);
  assert.ok(
    messages.find((m) => m.type === 'submission_result'),
    'the version segment must be open-ended'
  );
});

await run('still matches the unversioned /check/ endpoint', async () => {
  const { sandbox, messages } = makeEnv({ responses: { [CHECK_URL]: ACCEPTED } });
  await sandbox.window.fetch(CHECK_URL);
  assert.ok(
    messages.find((m) => m.type === 'submission_result'),
    'the old path must not regress'
  );
});

await run('matches endpoints that carry a query string', async () => {
  const withQuery = `${CHECK_URL}?_=1755764040000`;
  const { sandbox, messages } = makeEnv({ responses: { [withQuery]: ACCEPTED } });
  await sandbox.window.fetch(withQuery);
  assert.ok(
    messages.find((m) => m.type === 'submission_result'),
    'a trailing query string must not defeat the match'
  );
});

await run('matches a relative submit path', async () => {
  const rel = '/problems/two-sum/submit/';
  const { sandbox, messages } = makeEnv({
    responses: { [rel]: { submission_id: 42 }, [CHECK_URL]: ACCEPTED },
  });
  await sandbox.window.fetch(rel, {
    method: 'POST',
    body: JSON.stringify({ lang: 'cpp', typed_code: TYPED_CODE }),
  });
  assert.ok(
    messages.find((m) => m.type === 'submit_started'),
    'relative URLs are used by some LeetCode builds'
  );
});

await run('ignores unrelated LeetCode traffic', async () => {
  const { sandbox, messages } = makeEnv({
    responses: { 'https://leetcode.com/graphql': { data: {} } },
  });
  await sandbox.window.fetch('https://leetcode.com/graphql');
  assert.equal(messages.length, 0, 'graphql chatter should be ignored');
});
