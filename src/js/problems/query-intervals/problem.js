/**
 * Problem: Query Intervals
 *
 * For each query point, the size (right - left + 1) of the smallest interval that contains it, or
 * -1. Answer the queries offline in increasing order: sweep the intervals sorted by left end, push
 * every interval that has started into a min-heap keyed by size, and drop from the top the ones
 * that ended before the query. O((n + q) log(n + q)), while checking every interval for every
 * query is O(n * q), 10^10 at the limits.
 *
 * Classic wrong answers: forgetting that both ends are inclusive (size is right - left + 1, and a
 * query equal to either end is inside), answering in sorted order instead of the queries' own
 * order, and discarding an expired interval only when it is not on top of the heap.
 */

import { mulberry32 } from '../../engine/rng.js';
import { intervals as randomIntervals, intArray } from '../../engine/growth-inputs.js';

const MAX_N = 100000;
const MAX_V = 10000000;

/**
 * Reference: intervals by size, smallest first; each claims every still unanswered query point
 * inside it. A "next unanswered" union-find over the sorted distinct queries skips the answered
 * ones, so this is independent of the heap sweep the solutions use.
 * @param {number[][]} intervals each [left, right], left <= right
 * @param {number[]} queries
 * @returns {number[]}
 */
export function reference(intervals, queries) {
  const points = [...new Set(queries)].sort((a, b) => a - b);
  const m = points.length;
  const answer = new Array(m).fill(-1);
  // next[i] leads to the first unanswered point at index >= i; m means none is left.
  const next = Array.from({ length: m + 1 }, (_, i) => i);
  const find = (i) => {
    let root = i;
    while (next[root] !== root) root = next[root];
    while (next[i] !== root) [next[i], i] = [root, next[i]];
    return root;
  };
  const lowerBound = (v) => {
    let lo = 0;
    let hi = m;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (points[mid] < v) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const bySize = [...intervals].sort((a, b) => a[1] - a[0] - (b[1] - b[0]));
  for (const [left, right] of bySize) {
    for (let i = find(lowerBound(left)); i < m && points[i] <= right; i = find(i + 1)) {
      answer[i] = right - left + 1;
      next[i] = i + 1;
    }
  }
  const at = new Map(points.map((p, i) => [p, answer[i]]));
  return queries.map((q) => at.get(q));
}

const visible = [
  {
    args: [[[1, 4], [2, 4], [3, 6], [4, 4]], [2, 3, 4, 5]],
    expected: [3, 3, 1, 4],
    note: '2 and 3 fit in [2,4] (size 3), 4 fits in [4,4] (size 1), and only [3,6] (size 4) holds 5.',
  },
  {
    args: [[[2, 3], [2, 5], [1, 8], [20, 25]], [2, 19, 5, 22]],
    expected: [2, -1, 4, 6],
    note: 'No interval contains 19, so its answer is -1. Answers follow the order of queries.',
  },
  {
    args: [[[5, 5]], [5, 4, 5, 6]],
    expected: [1, -1, 1, -1],
    note: 'A one-point interval has size 1, and repeated queries get the same answer.',
  },
  { args: [[[1, 10], [3, 7], [4, 5]], [4, 6, 9, 1]], expected: [2, 5, 10, 10] },
  { args: [[[1, MAX_V]], [1, MAX_V]], expected: [MAX_V, MAX_V] },
];

function randomQueries(seed, q, lo, hi) {
  return intArray(q, mulberry32(seed), { min: lo, max: hi });
}

// Many one-point intervals on the even numbers and one interval over everything; the odd queries
// fall only inside the big one, so a scan that tries small intervals first still reads them all.
function combWithCover() {
  const iv = Array.from({ length: MAX_N - 1 }, (_, i) => [2 * (i + 1), 2 * (i + 1)]);
  iv.push([1, MAX_V]);
  const rnd = mulberry32(31);
  const qs = Array.from({ length: MAX_N }, () => 2 * Math.floor(rnd() * (MAX_N + 1000)) + 1);
  return [iv, qs];
}

// Hidden tests: queries on both inclusive ends, ties between equal sizes, a short interval that
// starts late, every query outside every interval, nested intervals, and four inputs at 10^5
// intervals and 10^5 queries where checking every interval per query is 10^10 steps.
const hiddenArgs = [
  [[[1, 3], [3, 5], [7, 7]], [3, 1, 5, 7, 6, 8]],
  [[[1, 2], [2, 3], [1, 3]], [2, 2, 3]],
  [[[1, 100], [50, 51], [52, 52]], [50, 51, 52, 53, 1, 100, 101]],
  [[[10, 20]], [9, 21, 10, 20]],
  [Array.from({ length: 50 }, (_, i) => [i + 1, 100 - i]), [50, 51, 1, 100, 25, 76]],
  [randomIntervals(1000, mulberry32(5), { min: 1, max: 5000, maxLength: 200 }), randomQueries(6, 1000, 1, 5000)],
  [randomIntervals(MAX_N, mulberry32(7), { min: 1, max: MAX_V, maxLength: 100000 }), randomQueries(8, MAX_N, 1, MAX_V)],
  [randomIntervals(MAX_N, mulberry32(9), { min: 1, max: MAX_V / 2, maxLength: 1000 }), randomQueries(10, MAX_N, MAX_V / 2 + 1, MAX_V)],
  [Array.from({ length: MAX_N }, (_, i) => [i + 1, MAX_V - i]), randomQueries(12, MAX_N, 1, MAX_V)],
  combWithCover(),
];

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export const problem = {
  id: 'query-intervals',
  title: 'Query Intervals',
  difficulty: 'Hard',
  topics: ['greedy'],
  patterns: ['Sorting', 'Intervals', 'Sweep Line', 'Heap'],
  timeLimitMs: 4000,
  argNames: ['intervals', 'queries'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Each element of <code>intervals</code> is a pair <code>[left, right]</code> covering every
    integer from <code>left</code> to <code>right</code>, both ends included. Its size is
    <code>right - left + 1</code>.</p>
    <p>For every query <code>queries[j]</code>, find the smallest size of an interval that contains
    it, that is, with <code>left &lt;= queries[j] &lt;= right</code>. If no interval contains it, the
    answer is <code>-1</code>.</p>
    <p>Return the answers as an array in the same order as <code>queries</code>.</p>
  `,
  constraints: [
    '1 <= intervals.length <= 10^5',
    '1 <= queries.length <= 10^5',
    'intervals[i] = [left, right] with 1 <= left <= right <= 10^7',
    '1 <= queries[j] <= 10^7',
    'Target complexity: O((n + q) log(n + q)) time for n intervals and q queries',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `intervals = ${JSON.stringify(t.args[0])}, queries = ${JSON.stringify(t.args[1])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Does the answer to one query depend on the order in which you answer the others?',
    'If you handled the queries from smallest to largest, which intervals would become candidates, and when?',
    'Once an interval has started, what has to happen before it stops being useful for later queries?',
    'Which structure hands you the smallest candidate quickly, even while new candidates keep arriving?',
    'When the smallest candidate has already ended, is it safe to throw it away for every later query?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Answer the queries offline, from the smallest point to the largest, while walking the intervals
    sorted by <code>left</code>. Every interval whose <code>left</code> is at most the current query goes
    into a min-heap keyed by size. Pop from the top while the top interval ends before the query; the
    top is then the answer, or there is none and the answer is <code>-1</code>.</p>
    <h4>Why it works</h4>
    <p>The heap holds every interval that started at or before the query. An interval on top that ended
    before this query also ended before every later one, since the queries only grow, so dropping it
    loses nothing. Intervals buried below the top may have ended too, but they never win while a smaller
    live interval sits above them. Remember each query's index so the answer lands in its own slot.</p>
    <h4>Complexity</h4>
    <p>O(n log n + q log q) for the sorts and O(n log n) for the heap, since each interval is pushed and
    popped at most once: O((n + q) log(n + q)) time and O(n + q) space. Checking every interval for
    every query is O(n * q).</p>
    <h4>Pitfall</h4>
    <p>Both ends are inclusive: the size is <code>right - left + 1</code>, and a query equal to
    <code>left</code> or <code>right</code> is inside. Answer in the original order, not the sorted
    one.</p>
  `,

  signature: {
    name: 'minInterval',
    params: [
      { name: 'intervals', type: 'int[][]' },
      { name: 'queries', type: 'int[]' },
    ],
    returns: 'int[]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: intervals as a JSON array of [left, right] pairs on the first line, queries as
   * a JSON array on the second.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter intervals on line 1 and queries on line 2, for example [[1,4],[2,4]] and [2,3].' };
    let intervals;
    let queries;
    try {
      intervals = JSON.parse(lines[0]);
      queries = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be JSON arrays, for example [[1,4],[2,4]] and [2,3].' };
    }
    if (!Array.isArray(intervals) || intervals.length < 1 || intervals.length > MAX_N) return { ok: false, error: 'intervals must have 1 to 10^5 entries.' };
    for (const r of intervals) {
      if (!Array.isArray(r) || r.length !== 2 || !isInt(r[0], 1, MAX_V) || !isInt(r[1], r[0], MAX_V)) {
        return { ok: false, error: 'Each interval must be [left, right] with 1 <= left <= right <= 10^7.' };
      }
    }
    if (!Array.isArray(queries) || queries.length < 1 || queries.length > MAX_N) return { ok: false, error: 'queries must have 1 to 10^5 entries.' };
    if (!queries.every((v) => isInt(v, 1, MAX_V))) return { ok: false, error: 'Each query must be an integer from 1 to 10^7.' };
    return { ok: true, args: [intervals, queries] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). n intervals and n
  // queries spread over the whole range: checking every interval for every query is n^2 whatever
  // the contents, and a heap sweep pushes every interval once.
  growth: {
    target: 'n log n',
    n: 'intervals.length (queries.length is the same)',
    sizes: [2000, 4000, 8000, 16000, 32000, 64000],
    input: (n, seed) => {
      const rng = mulberry32(seed);
      return [randomIntervals(n, rng, { min: 1, max: MAX_V, maxLength: 100000 }), intArray(n, rng, { min: 1, max: MAX_V })];
    },
  },
};

export default problem;
