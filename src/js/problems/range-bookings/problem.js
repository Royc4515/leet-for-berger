/**
 * Problem: Range Bookings
 *
 * Many "add s to every slot from a to b" updates, then read every slot once. The canonical
 * difference array: record +s where a range starts and -s just after it ends, and one prefix sum
 * at the end turns those boundary marks into the totals. Adding each booking slot by slot is
 * O(bookings * n), about 10^10 at the limits.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 100000;
const MAX_BOOKINGS = 100000;
const MAX_SEATS = 10000;

/**
 * Reference: difference array, then a running sum.
 * @param {number[][]} bookings each [first, last, seats], flights numbered from 1
 * @param {number} n number of flights
 * @returns {number[]} seats reserved on flights 1..n
 */
export function reference(bookings, n) {
  // One slot past the end, so a booking that ends on flight n needs no bounds check.
  const diff = new Array(n + 1).fill(0);
  for (const [first, last, seats] of bookings) {
    diff[first - 1] += seats;
    diff[last] -= seats;
  }
  const out = new Array(n);
  let running = 0;
  for (let i = 0; i < n; i++) {
    running += diff[i];
    out[i] = running;
  }
  return out;
}

/** `count` bookings over n flights; `rangeOf` picks [first, last] from the generator. */
function randomBookings(seed, count, n, rangeOf, seatsOf = (rnd) => 1 + Math.floor(rnd() * MAX_SEATS)) {
  const rnd = mulberry32(seed);
  return Array.from({ length: count }, () => [...rangeOf(rnd, n), seatsOf(rnd)]);
}

const anyRange = (rnd, n) => {
  const a = 1 + Math.floor(rnd() * n);
  const b = 1 + Math.floor(rnd() * n);
  return [Math.min(a, b), Math.max(a, b)];
};
const endsAtLast = (rnd, n) => [1 + Math.floor(rnd() * n), n];

const visible = [
  { args: [[[1, 2, 10], [2, 3, 20], [2, 5, 25]], 5], expected: [10, 55, 45, 25, 25], note: 'Flight 2 is covered by all three bookings: 10 + 20 + 25.' },
  { args: [[[1, 2, 10], [2, 2, 15]], 2], expected: [10, 25], note: 'A booking can cover a single flight.' },
  { args: [[[1, 1, 5]], 1], expected: [5], note: 'One flight, one booking.' },
  { args: [[[3, 3, 7]], 4], expected: [0, 0, 7, 0], note: 'Flights without bookings have 0 seats.' },
  { args: [[[1, 4, 1], [1, 4, 2]], 4], expected: [3, 3, 3, 3], note: 'Identical ranges add up.' },
];

// Hidden tests: bookings that end on the last flight (an off-by-one past the array), the largest
// seat counts (10^9 seats on one flight still fits 32 bits), and 10^5 bookings over 10^5 flights
// where adding each booking seat by seat is far too slow.
const hiddenArgs = [
  [[[1, 1, 1]], 1],
  [[[5, 5, 3]], 5],
  [[[1, 5, MAX_SEATS]], 5],
  [[[2, 3, 4], [1, 1, 1], [3, 5, 2], [5, 5, 9]], 6],
  [randomBookings(7, 100, 50, anyRange), 50],
  [randomBookings(11, 2000, 1000, anyRange), 1000],
  [randomBookings(13, MAX_BOOKINGS, MAX_N, anyRange), MAX_N],
  [Array.from({ length: MAX_BOOKINGS }, () => [1, MAX_N, MAX_SEATS]), MAX_N],
  [randomBookings(17, MAX_BOOKINGS, MAX_N, endsAtLast), MAX_N],
  [[[MAX_N, MAX_N, 1]], MAX_N],
];

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export const problem = {
  id: 'range-bookings',
  title: 'Range Bookings',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Difference Array', 'Prefix Sum'],
  timeLimitMs: 3000,
  argNames: ['bookings', 'n'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>An airline runs <code>n</code> flights, numbered <code>1</code> to <code>n</code>. Each
    entry <code>bookings[i] = [first, last, seats]</code> reserves <code>seats</code> seats on
    every flight from <code>first</code> to <code>last</code>, both included.</p>
    <p>Return an array of length <code>n</code> whose element at index <code>j</code> is the total
    number of seats reserved on flight <code>j + 1</code>.</p>
  `,
  constraints: [
    '1 <= n <= 10^5',
    '1 <= bookings.length <= 10^5',
    '1 <= first <= last <= n',
    '1 <= seats <= 10^4',
    'Target complexity: O(n + bookings.length) time',
  ],
  examples: visible.slice(0, 2).map((t) => ({
    input: `bookings = ${JSON.stringify(t.args[0])}, n = ${t.args[1]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If every booking touches up to n flights, how much work is the direct approach in the worst case?',
    'Walking from flight 1 to flight n, at which flights does the number of reserved seats actually change?',
    'Could you record each booking only where it starts and where it stops, and recover the totals later?',
    'What single pass turns those "change here" marks into the totals for every flight?',
    'Where exactly should a booking stop counting: at flight last, or just after it? What array size does that need?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Use a difference array. For each booking, add <code>seats</code> at index <code>first - 1</code>
    and subtract it at index <code>last</code>, the first 0-based slot after the range. A running sum
    over the array then gives every flight's total.</p>
    <h4>Why it works</h4>
    <p>The running sum at index <code>j</code> includes the plus mark of every booking that started on
    or before flight <code>j + 1</code> and the minus mark of every booking that ended before it. What
    remains is exactly the seats of the bookings covering that flight. The array has <code>n + 1</code>
    slots, so a booking that ends on flight <code>n</code> puts its minus mark in a slot that is never
    read.</p>
    <h4>Complexity</h4>
    <p>O(n + b) time for b bookings: constant work per booking, then one pass over the flights. O(n)
    space. Adding each booking flight by flight is O(n * b), about 10^10 at the limits.</p>
    <h4>Pitfall</h4>
    <p>Mixing 1-based flight numbers with 0-based indexes. Putting the minus mark at index <code>last -
    1</code> ends every booking one flight early, and sizing the array <code>n</code> instead of <code>n
    + 1</code> runs past the end when a booking ends on the last flight.</p>
    <h4>Brute force first</h4>
    <p>Start with an array of <code>n</code> zeros and, for each booking, add <code>seats</code> to
    every flight from <code>first</code> to <code>last</code>. It is correct and obvious, but a booking
    can cover all <code>n</code> flights, so the cost is O(n * b): 10^5 bookings over 10^5 flights is
    about 10^10 additions. The difference array touches only the two ends of each range.</p>
    <h4>Trace</h4>
    <p>On <code>bookings = [[1,2,10],[2,3,20],[2,5,25]]</code>, <code>n = 5</code>, with
    <code>diff</code> of length 6:</p>
    <table class="trace" data-case="1">
      <thead><tr><th>step</th><th>marks</th><th>diff after</th></tr></thead>
      <tbody>
        <tr><td>booking [1,2,10]</td><td>diff[0] += 10, diff[2] -= 10</td><td>[10,0,-10,0,0,0]</td></tr>
        <tr><td>booking [2,3,20]</td><td>diff[1] += 20, diff[3] -= 20</td><td>[10,20,-10,-20,0,0]</td></tr>
        <tr><td>booking [2,5,25]</td><td>diff[1] += 25, diff[5] -= 25</td><td>[10,45,-10,-20,0,-25]</td></tr>
        <tr><td>running sum of diff[0..4]</td><td>10, 10+45, 55-10, 45-20, 25+0</td><td>[10,55,45,25,25]</td></tr>
      </tbody>
    </table>
    <p>The minus mark of the last booking lands in <code>diff[5]</code>, the spare slot that is never read.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>Queries for one flight arrive between bookings: a Fenwick tree over the difference array gives O(log n) per update and per query.</li>
      <li>The flights form a grid and bookings are rectangles: a 2D difference array with four marks per rectangle, then a 2D prefix sum.</li>
      <li>Flight numbers go up to 10^9: sort the 2b boundary points and sweep them instead of allocating an array.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you see the totals only change at range boundaries, explain why the minus mark goes one
    slot past <code>last</code>, and handle the 1-based to 0-based shift without a bounds check.</p>
  `,

  signature: {
    name: 'corpFlightBookings',
    params: [
      { name: 'bookings', type: 'int[][]' },
      { name: 'n', type: 'int' },
    ],
    returns: 'int[]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, bookings as a JSON array of [first, last, seats], then n.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: bookings as a JSON array of [first,last,seats], then n.' };
    let bookings;
    let n;
    try {
      bookings = JSON.parse(lines[0]);
      n = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON.' };
    }
    if (!isInt(n, 1, MAX_N)) return { ok: false, error: 'n must be an integer from 1 to 10^5.' };
    if (!Array.isArray(bookings) || bookings.length < 1 || bookings.length > MAX_BOOKINGS) return { ok: false, error: 'bookings must have 1 to 10^5 entries.' };
    for (const b of bookings) {
      if (!Array.isArray(b) || b.length !== 3 || !isInt(b[0], 1, n) || !isInt(b[1], b[0], n) || !isInt(b[2], 1, MAX_SEATS)) {
        return { ok: false, error: 'Each booking must be [first, last, seats] with 1 <= first <= last <= n and 1 <= seats <= 10^4.' };
      }
    }
    return { ok: true, args: [bookings, n] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // One booking per 16 flights, each over a random range of flights with 1 to 1000 seats (totals
  // stay inside 32 bits): the answer has n entries and the ranges are long, so adding every booking
  // to every flight it covers is about n^2 / 48.
  growth: {
    target: 'n',
    n: 'n (flights; bookings.length = n / 16)',
    sizes: [512000, 1024000, 2048000, 4096000],
    input: (n, seed) => {
      const rnd = mulberry32(seed);
      const bookings = Array.from({ length: n >> 4 }, () => {
        const a = 1 + Math.floor(rnd() * n);
        const b = 1 + Math.floor(rnd() * n);
        return [Math.min(a, b), Math.max(a, b), 1 + Math.floor(rnd() * 1000)];
      });
      return [bookings, n];
    },
  },
};

export default problem;
