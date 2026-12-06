/**
 * Problem: Stair Paths
 *
 * Count the ways to climb n steps taking 1 or 2 at a time: ways(n) = ways(n - 1) + ways(n - 2),
 * the Fibonacci numbers. LeetCode stops at n = 45 so the answer fits in an int; here n goes up to
 * 10^6 and the count is returned modulo 1_000_000_007. That rules out naive recursion (exponential)
 * and memoized recursion (10^6 frames deep), and the sum must be reduced before it overflows.
 */

const MOD = 1000000007;
const MAX_N = 1000000;

/**
 * Reference: iterate the recurrence, reducing every step.
 * @param {number} n
 * @returns {number} number of ways modulo 1_000_000_007
 */
export function reference(n) {
  let a = 1; // ways(0)
  let b = 1; // ways(1)
  for (let i = 2; i <= n; i++) [a, b] = [b, (a + b) % MOD];
  return b;
}

const visible = [
  { args: [2], expected: 2, note: '1 + 1 or 2.' },
  { args: [3], expected: 3, note: '1 + 1 + 1, 1 + 2 or 2 + 1.' },
  { args: [1], expected: 1, note: 'A single step.' },
  { args: [10], expected: 89, note: 'Each count is the sum of the two before it.' },
  { args: [45], expected: 836311896, note: 'There are 1836311903 ways, which is 836311896 after reducing modulo 1000000007.' },
];

// Hidden tests: small n, the first counts past 2^31 and past the modulus, then large n where only
// a linear loop with a reduction at every step works.
const hiddenArgs = [[4], [44], [46], [80], [1000], [12345], [100000], [500000], [999999], [MAX_N]];

export const problem = {
  id: 'stair-paths',
  title: 'Stair Paths',
  difficulty: 'Easy',
  topics: ['dp'],
  patterns: ['Dynamic Programming', 'Fibonacci', 'Modular Arithmetic'],
  timeLimitMs: 2000,
  argNames: ['n'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A staircase has <code>n</code> steps. With each move you climb either <code>1</code> or
    <code>2</code> steps. Two climbs are different if their sequences of moves differ.</p>
    <p>Return the number of different ways to reach the top. The count grows very fast, so return it
    <strong>modulo</strong> <code>1000000007</code>.</p>
  `,
  constraints: [
    '1 <= n <= 10^6 (raised from LeetCode\'s 45)',
    'Return the count modulo 10^9 + 7',
    'Target complexity: O(n) time, O(1) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `n = ${t.args[0]}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Think about the very last move of a climb. What can it be, and where were you standing before it?',
    'So how does the count for n relate to the counts for smaller staircases?',
    'Plain recursion recomputes the same staircases many times. How many distinct ones are there?',
    'Two counts below 10^9 + 7 add up to about 2 * 10^9. Does that still fit in a 32-bit int, and when should you reduce?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>The last move onto step <code>n</code> is either 1 or 2 steps, so
    <code>ways(n) = ways(n - 1) + ways(n - 2)</code>, the Fibonacci recurrence. Compute it bottom up
    with two variables, reducing modulo <code>1000000007</code> at every step.</p>
    <h4>Why it works</h4>
    <p>Every climb ends with exactly one of the two moves, and removing that move leaves a climb of
    <code>n - 1</code> or <code>n - 2</code> steps. The two groups never overlap, so their counts
    add. Starting from one way to stand at step 0 builds every later count in order, and reducing
    each sum keeps the result correct modulo the prime.</p>
    <h4>Complexity</h4>
    <p>O(n) time and O(1) space: one addition per step, only the last two counts kept. Plain
    recursion is exponential, and memoized recursion needs 10^6 stack frames here.</p>
    <h4>Pitfall</h4>
    <p>Reduce inside the loop, not at the end. The counts grow exponentially, so they overflow 64-bit
    integers (and lose precision in JavaScript past 2^53) within about 90 steps.</p>
    <h4>Brute force first</h4>
    <p>Recurse straight from the recurrence: <code>ways(n) = ways(n - 1) + ways(n - 2)</code> with
    <code>ways(0) = ways(1) = 1</code>. It is correct, but it recomputes the same staircases over and
    over and makes <code>2 * ways(n) - 1</code> calls, O(1.618^n) time: already about 3.7 * 10^9 calls
    at <code>n = 45</code>, and hopeless at 10^6. Memoizing cuts it to O(n) time, but the recursion
    is still 10^6 frames deep and the memo holds O(n) values when two are enough.</p>
    <h4>Trace</h4>
    <p>On <code>n = 10</code>, with <code>a = ways(i - 2)</code> and <code>b = ways(i - 1)</code>
    before each step (no reduction happens yet, every count is below the modulus):</p>
    <table class="trace" data-case="4">
      <thead><tr><th>i</th><th>a</th><th>b</th><th>ways(i) = a + b</th></tr></thead>
      <tbody>
        <tr><td>2</td><td>1</td><td>1</td><td>2</td></tr>
        <tr><td>3</td><td>1</td><td>2</td><td>3</td></tr>
        <tr><td>4</td><td>2</td><td>3</td><td>5</td></tr>
        <tr><td>5</td><td>3</td><td>5</td><td>8</td></tr>
        <tr><td>6</td><td>5</td><td>8</td><td>13</td></tr>
        <tr><td>7</td><td>8</td><td>13</td><td>21</td></tr>
        <tr><td>8</td><td>13</td><td>21</td><td>34</td></tr>
        <tr><td>9</td><td>21</td><td>34</td><td>55</td></tr>
        <tr><td>10</td><td>34</td><td>55</td><td>89: return <code>89</code></td></tr>
      </tbody>
    </table>
    <h4>Follow-ups</h4>
    <ul>
      <li>Moves of 1 to <code>k</code> steps: sum the last <code>k</code> counts, kept as a sliding window sum for O(n) time and O(k) space.</li>
      <li>Some steps are broken: set their count to 0 and run the same loop.</li>
      <li><code>n</code> up to 10^18: raise the matrix <code>[[1,1],[1,0]]</code> to the n-th power by repeated squaring, O(log n).</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you find the recurrence from the last move instead of listing small cases, name the
    exponential recursion and why memoization fixes it, then drop to two variables. Here, also that
    you reduce on every step and know why a 32-bit sum of two values near 10^9 can overflow.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'climbStairs',
    params: [{ name: 'n', type: 'int' }],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: n as a single integer.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const text = raw.trim();
    if (!/^\d+$/.test(text)) return { ok: false, error: 'Enter n as a positive integer, for example 10.' };
    const n = Number(text);
    if (n < 1 || n > MAX_N) return { ok: false, error: 'n must be from 1 to 10^6.' };
    return { ok: true, args: [n] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),
  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). n is the number of
  // stairs: the loop runs n steps with a modulo each. The ladder passes the statement's 10^6
  // because one call takes about 5 ms at that size; the answer stays correct modulo 10^9 + 7.
  growth: {
    target: 'n',
    n: 'n (stairs)',
    sizes: [500000, 1000000, 2000000, 4000000, 8000000, 16000000],
    input: (n) => [n],
  },
};

export default problem;
