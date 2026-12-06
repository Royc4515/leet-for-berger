/**
 * Problem: Power Mod
 *
 * Compute x^n modulo 1_000_000_007 for n up to 10^18. Multiplying n times is hopeless; squaring
 * halves the exponent each step (O(log n)). The traps are all about integer width: residues up to
 * 10^9 multiply to about 10^18, which overflows 32 bits and loses precision in a double, and n
 * itself needs 64 bits.
 */

import { mulberry32 } from '../../engine/rng.js';

const MOD = 1000000007n;

/**
 * Reference: binary exponentiation in BigInt, so no step can lose precision.
 * @param {number} x
 * @param {number} n
 * @returns {number} x^n mod 1_000_000_007 (with 0^0 = 1)
 */
export function reference(x, n) {
  let base = BigInt(x) % MOD;
  let e = BigInt(n);
  let result = 1n;
  while (e > 0n) {
    if (e & 1n) result = (result * base) % MOD;
    base = (base * base) % MOD;
    e >>= 1n;
  }
  return Number(result);
}

const MAX_X = 1000000000;
const MAX_N = 10n ** 18n;

// don't touch / exponents travel as JSON numbers (doubles), so every n above 2^53 in a test must be
// exactly representable and print exactly; a * 10^9 with a < 2^32 is both. The unit test checks it.
const EXACT_STEP = 1000000000;

/** A random [x, n] pair with n a multiple of 10^9 near 10^18, exact as a double (see EXACT_STEP). */
function randomCase(seed) {
  const rnd = mulberry32(seed);
  const x = 2 + Math.floor(rnd() * (MAX_X - 1));
  const a = 1 + Math.floor(rnd() * 999999999);
  return [x, a * EXACT_STEP];
}

const visible = [
  { args: [2, 10], expected: 1024, note: '2^10 = 1024, already below the modulus.' },
  { args: [3, 0], expected: 1, note: 'Anything to the power 0 is 1.' },
  { args: [2, 31], expected: 147483634, note: '2^31 = 2147483648, minus 2 * 1000000007.' },
  { args: [10, 10], expected: 999999937, note: '10^10 = 9 * 1000000007 + 999999937.' },
  { args: [123456789, 2], expected: 643499475, note: 'The square has 17 digits: it overflows 32 bits before the reduction.' },
];

// Hidden tests: 0^0 and 0^big, 1^big, n = 1 with the largest x, Fermat's little theorem
// (x^(p-1) = 1), exponents right above 2^31 and 2^32 (where 32-bit shifts break), and exponents near
// 10^18 where looping n times or a double-based pow cannot work.
const hiddenArgs = [
  [0, 0],
  [0, 1000000000000000000],
  [1, 1000000000000000000],
  [MAX_X, 1],
  [7, 1000000006],
  [2, 2147483648],
  [3, 4294967297],
  [MAX_X, 1000000000000000000],
  [999999999, 999999999000000000],
  randomCase(83),
];

export const problem = {
  id: 'power-mod',
  title: 'Power Mod',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Math', 'Fast Exponentiation'],
  timeLimitMs: 2000,
  argNames: ['x', 'n'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>Given integers <code>x</code> and <code>n</code>, return
    <code>x<sup>n</sup> mod 1000000007</code>, that is, the remainder of <code>x</code> raised to
    the power <code>n</code> when divided by 1&nbsp;000&nbsp;000&nbsp;007. By convention
    <code>0<sup>0</sup> = 1</code>.</p>
    <p>The exponent can be as large as 10<sup>18</sup>, so <code>n</code> is a 64-bit integer.
    Use integer arithmetic only: floating-point powers lose precision long before these values.</p>
  `,
  constraints: [
    '0 <= x <= 10^9',
    '0 <= n <= 10^18 (64-bit)',
    'The answer is in [0, 1000000006]',
    'Target complexity: O(log n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `x = ${t.args[0]}, n = ${t.args[1]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'How many multiplications does the obvious loop need when n = 10^18?',
    'If you already know x^(n/2), how do you get x^n with one or two more multiplications?',
    'How does the binary representation of n tell you which squares to multiply together?',
    'Two remainders below 1000000007 multiply to about 10^18. Which integer type holds that exactly?',
    'Why is reducing modulo 1000000007 after every multiplication allowed?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Binary exponentiation. Keep <code>base = x^(2^k) mod p</code>, squaring it each step, and multiply
    it into <code>result</code> whenever bit <code>k</code> of <code>n</code> is set. Shift
    <code>n</code> right until it reaches zero.</p>
    <h4>Why it works</h4>
    <p>Writing <code>n</code> in binary turns <code>x^n</code> into a product of the squares
    <code>x^(2^k)</code> for the set bits. The loop visits each bit once, from lowest to highest, and
    <code>base</code> always holds the square that bit stands for. Since
    <code>(a * b) mod p = ((a mod p) * (b mod p)) mod p</code>, reducing after every multiplication
    gives the same remainder. With <code>n = 0</code> the loop never runs and the result is
    <code>1</code>, which matches the <code>0^0 = 1</code> convention.</p>
    <h4>Complexity</h4>
    <p>O(log n) time, about 60 iterations for n near 10^18, and O(1) space. A plain loop would need
    10^18 multiplications.</p>
    <h4>Pitfall</h4>
    <p>Overflow and precision. Two residues near 10^9 multiply to about 10^18, which wraps in 32 bits
    and is not exact in a double, so use 64-bit integers or BigInt. Reduce <code>x</code> modulo
    <code>p</code> before the first square, and do not shift a 64-bit <code>n</code> with 32-bit
    operators.</p>
    <h4>Brute force first</h4>
    <p>Start from <code>1</code> and multiply by <code>x</code> modulo p, <code>n</code> times. It is
    correct because reducing after each step keeps the same remainder, but it is O(n): at n = 10^18
    that is 10^18 multiplications, centuries of work. Squaring needs about 60 steps instead.</p>
    <h4>Trace</h4>
    <p>On <code>x = 2</code>, <code>n = 10</code> (binary <code>1010</code>), the answer is
    <code>1024</code>:</p>
    <table class="trace" data-case="1">
      <thead><tr><th>n left</th><th>low bit</th><th>base</th><th>result after</th><th>base squared</th></tr></thead>
      <tbody>
        <tr><td>10</td><td>0</td><td>2</td><td>1</td><td>4</td></tr>
        <tr><td>5</td><td>1</td><td>4</td><td>1 * 4 = 4</td><td>16</td></tr>
        <tr><td>2</td><td>0</td><td>16</td><td>4</td><td>256</td></tr>
        <tr><td>1</td><td>1</td><td>256</td><td>4 * 256 = 1024</td><td>65536</td></tr>
      </tbody>
    </table>
    <p>Then <code>n</code> is 0 and the loop returns <code>1024</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>Write it recursively: <code>x^n = (x^(n/2))^2</code>, times <code>x</code> when n is odd,
      with O(log n) stack depth.</li>
      <li>Modular inverse of <code>a</code> modulo a prime p: <code>a^(p-2)</code> with the same
      function (Fermat).</li>
      <li>Fibonacci number <code>n</code> for n near 10^18: square a 2 by 2 matrix the same way.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you see the bits of <code>n</code> driving the loop, size every product (two residues near
    10^9 need 64 bits) without being asked, and check <code>n = 0</code> and <code>x = 0</code> and
    an <code>x</code> larger than p.</p>
  `,

  signature: {
    name: 'powerMod',
    params: [
      { name: 'x', type: 'int' },
      { name: 'n', type: 'long' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, x then n.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: x, then n.' };
    if (!lines.every((l) => /^\d+$/.test(l))) return { ok: false, error: 'x and n must be non-negative integers.' };
    const x = Number(lines[0]);
    if (x > MAX_X) return { ok: false, error: 'x must be at most 10^9.' };
    const big = BigInt(lines[1]);
    if (big > MAX_N) return { ok: false, error: 'n must be at most 10^18.' };
    // The runner passes n as a JSON number. Above 2^53 most integers silently round, which would
    // run the code on a different n than the one typed, so only exactly representable ones pass.
    const n = Number(big);
    if (BigInt(n) !== big || String(n) !== big.toString()) {
      return { ok: false, error: 'Above 2^53 the browser can only pass some values of n exactly, such as 10^18 or 123456789000000000. Pick one of those or a smaller n.' };
    }
    return { ok: true, args: [x, n] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),
};

export default problem;
