import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topicStartsHidden, hintSteps, hintsSummary, nextHintLabel } from '../src/js/data/hints.js';

test('the topic starts hidden in every session and on today\'s unsolved daily, nowhere else', () => {
  assert.equal(topicStartsHidden({ inSession: true, problemId: 'a' }), true);
  assert.equal(topicStartsHidden({ inSession: true, problemId: 'a', dailyId: 'a', solved: true }), true);
  assert.equal(topicStartsHidden({ inSession: false, problemId: 'a', dailyId: 'a' }), true);
  assert.equal(topicStartsHidden({ inSession: false, problemId: 'a', dailyId: 'a', solved: true }), false, 'a solved daily is a review');
  assert.equal(topicStartsHidden({ inSession: false, problemId: 'a', dailyId: 'b' }), false);
  assert.equal(topicStartsHidden({ inSession: false, problemId: 'a' }), false, 'no daily known: practice as before');
});

test('practice from a company\'s list hides the topic until the problem is solved', () => {
  assert.equal(topicStartsHidden({ inSession: false, problemId: 'a', fromCompany: true }), true);
  assert.equal(topicStartsHidden({ inSession: false, problemId: 'a', fromCompany: true, dailyId: 'b' }), true);
  assert.equal(topicStartsHidden({ inSession: false, problemId: 'a', fromCompany: true, solved: true }), false);
});

test('hint steps: the topic and patterns first when hidden, then each hint in order', () => {
  const hidden = hintSteps({ topics: ['Arrays'], patterns: ['Two Pointers'], hints: ['h1', 'h2'], topicHidden: true });
  assert.deepEqual(hidden, [
    { kind: 'topic', labels: ['Arrays', 'Two Pointers'] },
    { kind: 'hint', text: 'h1', n: 1 },
    { kind: 'hint', text: 'h2', n: 2 },
  ]);
  const shown = hintSteps({ topics: ['Arrays'], hints: ['h1'], topicHidden: false });
  assert.deepEqual(shown, [{ kind: 'hint', text: 'h1', n: 1 }]);
  assert.deepEqual(hintSteps({ topics: [], hints: [], topicHidden: true }), [], 'nothing to hide, nothing to open');
});

test('the summary and the next button say what is open and what comes next', () => {
  const steps = hintSteps({ topics: ['Arrays'], hints: ['h1', 'h2'], topicHidden: true });
  assert.equal(hintsSummary(0, steps.length), 'Hints · 3');
  assert.equal(hintsSummary(2, steps.length), 'Hints · 2 of 3 open');
  assert.equal(hintsSummary(9, steps.length), 'Hints · 3 of 3 open');
  assert.equal(nextHintLabel(steps, 0), 'Show the topic');
  assert.equal(nextHintLabel(steps, 1), 'Show hint 1');
  assert.equal(nextHintLabel(steps, 2), 'Show hint 2');
  assert.equal(nextHintLabel(steps, 3), null);
});
