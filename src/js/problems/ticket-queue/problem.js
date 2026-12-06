/**
 * Problem: Ticket Queue
 *
 * People queue for tickets, one ticket per turn, rejoining the back until they are done. How long
 * until a given person finishes? Small inputs invite a literal simulation; at these limits the
 * point is to see what the simulation computes and count it directly: everyone ahead buys up to
 * t[k] tickets, everyone behind up to t[k] - 1.
 */

import { mulberry32 } from '../../engine/rng.js';
import { intArray } from '../../engine/growth-inputs.js';

/**
 * Reference: closed form.
 * @param {number[]} tickets
 * @param {number} k
 * @returns {number} seconds until person k has all their tickets
 */
export function reference(tickets, k) {
  const target = tickets[k];
  let total = 0;
  for (let i = 0; i < tickets.length; i++) total += Math.min(tickets[i], i <= k ? target : target - 1);
  return total;
}

const MAX_N = 100000;
const MAX_T = 1000000000;

function randomTickets(seed, n, maxT) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => 1 + Math.floor(rnd() * maxT));
}

const visible = [
  { args: [[2, 3, 2], 2], expected: 6, note: 'Turns go 0,1,2,0,1,2: person 2 finishes at second 6.' },
  { args: [[5, 1, 1, 1], 0], expected: 8, note: 'The others leave after one turn; person 0 then buys alone.' },
  { args: [[1], 0], expected: 1, note: 'Alone in the queue.' },
  { args: [[1, 1, 1], 1], expected: 2, note: 'Everyone needs one ticket; person 1 is second.' },
  { args: [[4, 4, 4], 2], expected: 12, note: 'Last in line among equals finishes last.' },
];

// Hidden tests: the target first and last in line, people behind who need more than the target,
// 32-bit overflow (answers near 10^14), and 10^9 tickets where simulating each turn is far too slow.
const big = randomTickets(11, MAX_N, MAX_T);
const hiddenArgs = [
  [[3, 1, 5], 0],
  [[1, 9, 9, 9], 0],
  [[7, 2, 9, 1], 3],
  [[MAX_T, MAX_T], 1],
  [[3, 8, 3, 8, 3], 2],
  [randomTickets(7, 1000, 1000), 500],
  [big, MAX_N - 1],
  [big, 0],
  [Array(MAX_N).fill(MAX_T), MAX_N - 1],
  [randomTickets(13, MAX_N, 100), 77777],
];

export const problem = {
  id: 'ticket-queue',
  title: 'Ticket Queue',
  difficulty: 'Easy',
  topics: ['arrays-strings'],
  patterns: ['Simulation', 'Counting'],
  timeLimitMs: 2000,
  argNames: ['tickets', 'k'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>People stand in a line to buy tickets; person <code>i</code> wants <code>tickets[i]</code>
    of them. Each second, the person at the front buys exactly one ticket. If they still need more,
    they go to the back of the line; otherwise they leave.</p>
    <p>Return how many seconds pass until person <code>k</code> (0-indexed, in the starting line)
    has bought all of their tickets.</p>
  `,
  constraints: [
    '1 <= tickets.length <= 10^5',
    '1 <= tickets[i] <= 10^9',
    '0 <= k < tickets.length',
    'The answer can exceed 32 bits; return a 64-bit integer',
    'Target complexity: O(n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `tickets = ${JSON.stringify(t.args[0])}, k = ${t.args[1]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Simulate a few seconds by hand. With tickets up to 10^9, how many seconds would a simulation take?',
    'When person k buys their last ticket, how many tickets has each person ahead of them bought?',
    'Is the answer different for someone standing behind person k?',
    'What is the largest possible answer, and does it fit in a 32-bit integer?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Do not simulate the line. Count how many tickets each person has bought at the moment person
    <code>k</code> buys their last one: people at or before <code>k</code> buy up to
    <code>tickets[k]</code>, people after <code>k</code> buy up to <code>tickets[k] - 1</code>. Each
    ticket is one second, so the sum is the answer.</p>
    <h4>Why it works</h4>
    <p>The line cycles in a fixed order. Person <code>k</code> finishes during round
    <code>tickets[k]</code>. In that round everyone ahead of them gets a turn before they do, but
    everyone behind does not, so those people only complete <code>tickets[k] - 1</code> rounds. Nobody
    buys more than they need, which is where the <code>min</code> with <code>tickets[i]</code> comes in.</p>
    <h4>Complexity</h4>
    <p>O(n) time for one pass and O(1) extra space. A literal simulation takes one step per ticket
    sold, up to about 10^14 steps here.</p>
    <h4>Pitfall</h4>
    <p>Overflow. With 10^5 people and up to 10^9 tickets each, the total reaches about 10^14, so
    the sum must be a 64-bit integer. Using <code>tickets[k]</code> for everyone instead of
    <code>tickets[k] - 1</code> for the people behind is the other common slip.</p>
    <h4>Brute force first</h4>
    <p>Simulate the line with a queue: pop the front, sell one ticket, push them back if they still
    need more, and stop when person <code>k</code> buys their last. It is correct because it follows
    the rules literally, but it costs one step per ticket sold, O(sum of tickets). With 10^5 people
    holding up to 10^9 tickets each, that is up to about 10^14 steps, hopeless in two seconds.</p>
    <h4>Trace</h4>
    <p>On <code>tickets = [5,1,1,1]</code>, <code>k = 0</code>, so person <code>k</code> needs 5 and
    everyone behind is capped at 4:</p>
    <table class="trace" data-case="2">
      <thead><tr><th>i</th><th>tickets[i]</th><th>cap</th><th>bought = min</th><th>total</th></tr></thead>
      <tbody>
        <tr><td>0</td><td>5</td><td>5 (i &lt;= k)</td><td>5</td><td>5</td></tr>
        <tr><td>1</td><td>1</td><td>4 (behind k)</td><td>1</td><td>6</td></tr>
        <tr><td>2</td><td>1</td><td>4 (behind k)</td><td>1</td><td>7</td></tr>
        <tr><td>3</td><td>1</td><td>4 (behind k)</td><td>1</td><td>8</td></tr>
        <tr><td>end</td><td></td><td></td><td></td><td>return <code>8</code></td></tr>
      </tbody>
    </table>
    <h4>Follow-ups</h4>
    <ul>
      <li>Answer the finishing time for every person: sort people by tickets and sweep, or binary search the round count, O(n log n).</li>
      <li>Each turn buys up to <code>c</code> tickets: replace counts by <code>ceil(tickets[i] / c)</code> turns, then the same sum.</li>
      <li>Return the order in which people leave: sort by (tickets, position), since fewer tickets leave in an earlier round.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>Starting from the simulation, then asking what it actually counts, and landing on the
    <code>tickets[k]</code> versus <code>tickets[k] - 1</code> split with a clear reason. Spotting the
    64-bit total without a hint separates a strong answer.</p>
  `,

  signature: {
    name: 'timeToBuy',
    params: [
      { name: 'tickets', type: 'int[]' },
      { name: 'k', type: 'int' },
    ],
    returns: 'long',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, tickets (JSON array) then k.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: tickets as a JSON array, then k.' };
    let tickets;
    let k;
    try {
      tickets = JSON.parse(lines[0]);
      k = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON.' };
    }
    if (!Array.isArray(tickets) || tickets.length < 1 || tickets.length > MAX_N) return { ok: false, error: 'tickets must have 1 to 10^5 entries.' };
    if (!tickets.every((v) => Number.isInteger(v) && v >= 1 && v <= MAX_T)) return { ok: false, error: 'Each entry must be an integer from 1 to 10^9.' };
    if (!Number.isInteger(k) || k < 0 || k >= tickets.length) return { ok: false, error: 'k must be a valid index.' };
    return { ok: true, args: [tickets, k] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Random counts and k in the middle: the one pass reads every element whatever k is, and the answer (a sum of at most n values below 10^9) stays one number.
  growth: {
    target: 'n',
    n: 'tickets.length',
    sizes: [32000, 64000, 128000, 256000, 512000, 1024000, 2048000, 4096000],
    input: (n, seed) => [intArray(n, mulberry32(seed), { min: 1, max: 1e9 }), n >> 1],
  },
};

export default problem;
