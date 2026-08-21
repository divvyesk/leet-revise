/**
 * Route-derived telemetry signals.
 *
 * These decide the grade, so a false positive here is worse than no signal at
 * all: it silently collapses stability and buries the user in reviews they did
 * not earn. The first case below is a bug that actually shipped.
 *
 *   node extension/test/telemetry.test.mjs
 */
import assert from 'node:assert/strict';

/**
 * Mirror of noteRouteSignals' classification in content.js. Kept as a pure
 * function here so the rule can be tested without a DOM; content.js applies the
 * same two branches.
 */
function classify(path, ownSubmissionIds = new Set()) {
  const signals = {
    opened_editorial: false,
    opened_discussion: false,
    opened_own_past_solution: false,
  };

  if (/\/editorial\/?$/.test(path)) signals.opened_editorial = true;
  if (/\/(solutions|discuss)\b/.test(path)) signals.opened_discussion = true;

  const match = path.match(/\/submissions\/(\d+)/);
  if (match) {
    if (!ownSubmissionIds.has(match[1])) signals.opened_own_past_solution = true;
  } else if (/\/submissions\/?$/.test(path)) {
    signals.opened_own_past_solution = true;
  }

  return signals;
}

async function run(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}\n    ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('route telemetry');

await run('landing on your own fresh result is not peeking', async () => {
  // LeetCode redirects here by itself on an accept. Counting it as peeking
  // graded every solved problem "again".
  const own = new Set(['2114981880']);
  const s = classify('/problems/two-sum/submissions/2114981880/', own);
  assert.equal(
    s.opened_own_past_solution,
    false,
    'the result page of the submission just made must not count'
  );
});

await run('opening a different, older submission is peeking', async () => {
  const own = new Set(['2114981880']);
  const s = classify('/problems/two-sum/submissions/1999999999/', own);
  assert.equal(s.opened_own_past_solution, true);
});

await run('opening the submissions list is peeking', async () => {
  const s = classify('/problems/two-sum/submissions/', new Set());
  assert.equal(s.opened_own_past_solution, true);
});

await run('a submission page with no session history counts as peeking', async () => {
  const s = classify('/problems/two-sum/submissions/123/', new Set());
  assert.equal(
    s.opened_own_past_solution,
    true,
    'unknown submissions are treated as someone else’s work, i.e. a lookup'
  );
});

await run('the description tab is neutral', async () => {
  const s = classify('/problems/two-sum/description/');
  assert.deepEqual(s, {
    opened_editorial: false,
    opened_discussion: false,
    opened_own_past_solution: false,
  });
});

await run('editorial and solutions are flagged separately', async () => {
  assert.equal(classify('/problems/two-sum/editorial/').opened_editorial, true);
  assert.equal(
    classify('/problems/two-sum/solutions/').opened_discussion,
    true
  );
  assert.equal(
    classify('/problems/two-sum/editorial/').opened_discussion,
    false,
    'the editorial must not also trip the discussion flag'
  );
});
