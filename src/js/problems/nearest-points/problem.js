/**
 * Problem: Nearest Points
 *
 * Return the k points closest to the origin. The canonical "top k by a key" problem: keep a
 * max-heap of the k best points seen so far (O(n log k)), or sort everything (O(n log n)).
 *
 * The classic version accepts the k points in any order and leaves ties at the cut-off open, so
 * it cannot be judged by exact equality. Here the order is fixed: squared distance ascending,
 * then x ascending, then y ascending, and the same rule decides who makes the cut at position k.
 */

import { mulberry32 } from '../../engine/rng.js';
import { randInt } from '../../engine/growth-inputs.js';

/** Squared distance: exact in integers, and at most 2 * 10^8, so it fits 32 bits. */
const dist = (p) => p[0] * p[0] + p[1] * p[1];

/** The full order of the statement: distance, then x, then y. */
const byRule = (a, b) => dist(a) - dist(b) || a[0] - b[0] || a[1] - b[1];

/**
 * Reference: sort a copy by the rule and keep the first k. Simple on purpose, since it doubles as
 * the oracle that every hidden expectation is computed with.
 * @param {number[][]} points
 * @param {number} k
 * @returns {number[][]}
 */
export function reference(points, k) {
  return points
    .map((p) => [p[0], p[1]])
    .sort(byRule)
    .slice(0, k);
}

const MAX_N = 10000;
const LIMIT = 10000;

/** n seeded points with both coordinates in [-range, range]. */
function randomPoints(seed, n, range) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => [randInt(rnd, -range, range), randInt(rnd, -range, range)]);
}

/**
 * n points drawn from the lattice points on a few circles (squared radii 25, 50, 65, 85, 125),
 * each circle holding 8 to 16 points: almost every point ties with many others on distance, and
 * the cut-off falls inside a circle, so x and then y decide who makes it.
 */
function ringPoints(seed, n) {
  const rnd = mulberry32(seed);
  const ring = [];
  for (let x = -12; x <= 12; x++) {
    for (let y = -12; y <= 12; y++) if ([25, 50, 65, 85, 125].includes(x * x + y * y)) ring.push([x, y]);
  }
  return Array.from({ length: n }, () => {
    const p = ring[Math.floor(rnd() * ring.length)];
    return [p[0], p[1]];
  });
}

const visible = [
  { args: [[[1, 3], [-2, 2]], 1], expected: [[-2, 2]], note: 'Squared distances are 10 and 8, so [-2,2] is closer.' },
  { args: [[[3, 3], [5, -1], [-2, 4]], 2], expected: [[3, 3], [-2, 4]], note: 'Squared distances 18, 26 and 20: keep 18 and 20, nearest first.' },
  {
    args: [[[1, 0], [0, 1], [-1, 0], [0, -1], [2, 2]], 3],
    expected: [[-1, 0], [0, -1], [0, 1]],
    note: 'Four points tie at distance 1. Smaller x first, then smaller y; [1,0] misses the cut.',
  },
  { args: [[[0, 0]], 1], expected: [[0, 0]], note: 'A single point at the origin.' },
  { args: [[[2, -2], [0, 3], [-1, 1]], 3], expected: [[-1, 1], [2, -2], [0, 3]], note: 'k = n: every point, sorted by distance (2, 8, 9).' },
];

// Hidden tests: duplicate points, a full circle of ties, the corners of the grid (largest
// distance), and 10^4 points: random, packed on a few circles so the cut-off lands inside a tie,
// a tiny box full of duplicates, k = n, and k = 1 with the nearest point last. Picking the
// minimum k times is O(n * k), 5 * 10^7 steps at the largest sizes.
const lastNearest = randomPoints(23, MAX_N - 1, LIMIT).map((p) => [p[0] === 0 && p[1] === 0 ? 1 : p[0], p[1]]);
lastNearest.push([0, 0]);
const hiddenArgs = [
  [[[1, 1], [1, 1], [0, 0]], 2],
  [[[3, -4], [3, 4], [-3, 4], [-3, -4], [4, 3], [0, 5], [5, 0], [0, -5]], 5],
  [[[10000, 10000], [-10000, -10000], [10000, -10000], [0, 0], [-10000, 10000]], 3],
  [randomPoints(3, 50, 6), 17],
  [randomPoints(5, 1000, LIMIT), 100],
  [randomPoints(7, MAX_N, LIMIT), 5000],
  [ringPoints(11, MAX_N), 4321],
  [randomPoints(13, MAX_N, 3), 7777],
  [randomPoints(17, MAX_N, LIMIT), MAX_N],
  [lastNearest, 1],
];

export const problem = {
  id: 'nearest-points',
  title: 'Nearest Points',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Heap', 'Top K', 'Sorting'],
  timeLimitMs: 2000,
  argNames: ['points', 'k'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given an array <code>points</code> where <code>points[i] = [x, y]</code> is a point on the
    plane, and an integer <code>k</code>, return the <code>k</code> points closest to the origin
    <code>(0, 0)</code>.</p>
    <p>Distance is the squared Euclidean distance <code>x * x + y * y</code>. Return the points in
    this order: smaller distance first; on equal distance, smaller <code>x</code> first; on equal
    <code>x</code> too, smaller <code>y</code> first. The same order decides which points make the
    cut when several tie at position <code>k</code>. The same point may appear more than once, and
    each copy counts as its own point.</p>
  `,
  constraints: [
    '1 <= k <= points.length <= 10^4',
    'points[i].length == 2',
    '-10^4 <= x, y <= 10^4 (so x * x + y * y fits in a 32-bit integer)',
    'Target complexity: O(n log k) with a heap of size k; O(n log n) sorting also passes',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `points = ${JSON.stringify(t.args[0])}, k = ${t.args[1]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Do you need the square root to compare two distances?',
    'If you write one comparison that captures distance, then x, then y, what does sorting with it give you?',
    'Can you keep only the k best points seen so far instead of ordering all n?',
    'Among those k, which one should a new point compete against, and which heap gives it to you in O(1)?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Rank points by the key <code>(x * x + y * y, x, y)</code>. Keep a max-heap of the
    <code>k</code> best points seen so far; a new point replaces the heap's worst one only when it
    ranks ahead of it. At the end, sort the <code>k</code> survivors by the same key.</p>
    <h4>Why it works</h4>
    <p>The heap always holds the <code>k</code> best points among those read. Its root is the worst
    of them, so a newcomer belongs in the answer exactly when it beats the root. Because the key
    includes <code>x</code> and <code>y</code>, every comparison is a strict order, and ties at the
    cut-off resolve the way the statement asks.</p>
    <h4>Complexity</h4>
    <p>O(n log k) time and O(k) extra space for the heap, plus O(k log k) for the final sort.
    Sorting all points is O(n log n) and also passes. Picking the minimum <code>k</code> times is
    O(n * k), too slow when both are 10^4.</p>
    <h4>Pitfall</h4>
    <p>Comparing distance alone. A heap or sort keyed only on distance returns the right distances
    but can pick the wrong point among ties at position <code>k</code> and list tied points in the
    wrong order. Taking a square root adds rounding for nothing: squared distances compare the same
    way and stay exact integers.</p>
  `,

  signature: {
    name: 'kClosest',
    params: [
      { name: 'points', type: 'int[][]' },
      { name: 'k', type: 'int' },
    ],
    returns: 'int[][]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, points (JSON array of [x, y] pairs) then k.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: points as a JSON array of [x, y] pairs, then k.' };
    let points;
    let k;
    try {
      points = JSON.parse(lines[0]);
      k = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON.' };
    }
    if (!Array.isArray(points) || points.length < 1 || points.length > MAX_N) return { ok: false, error: 'points must have 1 to 10^4 entries.' };
    const ok = (v) => Number.isInteger(v) && Math.abs(v) <= LIMIT;
    if (!points.every((p) => Array.isArray(p) && p.length === 2 && ok(p[0]) && ok(p[1]))) {
      return { ok: false, error: 'Each point must be [x, y] with integers within +-10^4.' };
    }
    if (!Number.isInteger(k) || k < 1 || k > points.length) return { ok: false, error: 'k must be between 1 and the number of points.' };
    return { ok: true, args: [points, k] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Random points with
  // k = n / 2, so k grows with n: picking the minimum k times shows up as quadratic, while a heap
  // of size k or a full sort reads as n log n. The ladder stops at 64000 because a small array per
  // point bends the curve once allocations outgrow the young generation (PROBLEM_FORMAT.md).
  growth: {
    target: 'n log n',
    n: 'points.length',
    sizes: [1000, 2000, 4000, 8000, 16000, 32000, 64000],
    input: (n, seed) => [randomPoints(seed, n, LIMIT), Math.max(1, n >> 1)],
  },
};

export default problem;
