/**
 * Problem: Add Without Plus
 *
 * Add two 32-bit integers using only bitwise operations. XOR adds without carrying, AND finds
 * the columns that carry, a left shift moves each carry to the column it lands in; repeat until
 * nothing carries. The sum wraps like 32-bit two's complement hardware, which is natural in
 * Java and C#, needs unsigned types in C and C++ (signed overflow is undefined there), a uint32
 * in Go (int is 64-bit), and an explicit 32-bit mask in Python (ints never overflow).
 */

import { mulberry32 } from '../../engine/rng.js';

const INT_MIN = -2147483648;
const INT_MAX = 2147483647;

/**
 * Reference: carry propagation with JS 32-bit bitwise operators.
 * @param {number} a 32-bit signed integer
 * @param {number} b 32-bit signed integer
 * @returns {number} a + b wrapped to 32-bit two's complement
 */
export function reference(a, b) {
  let x = a | 0;
  let y = b | 0;
  // Each round moves every carry one column left, so after at most 32 rounds it falls off.
  while (y !== 0) {
    const carry = (x & y) << 1;
    x ^= y;
    y = carry;
  }
  return x;
}

/** A seeded pair of 32-bit signed integers. */
function randomPair(seed) {
  const rnd = mulberry32(seed);
  const draw = () => Math.floor(rnd() * 4294967296) + INT_MIN;
  return [draw(), draw()];
}

const visible = [
  { args: [1, 2], expected: 3, note: '01 and 10 share no bits, so nothing carries.' },
  { args: [2, 3], expected: 5, note: '10 + 11: the shared bit carries one column left.' },
  { args: [-1, 1], expected: 0, note: 'In two\'s complement -1 is all 1s; the carry ripples off the top.' },
  { args: [-5, -7], expected: -12, note: 'Two negatives.' },
  { args: [INT_MAX, 1], expected: INT_MIN, note: 'The sum does not fit, so it wraps to the smallest 32-bit value.' },
];

// Hidden tests: zero, mixed signs that cancel, overflow in both directions, the carry chain
// through all 32 bits, and seeded pairs spread over the full range.
const hiddenArgs = [
  [0, 0],
  [1000, -1000],
  [INT_MIN, -1],
  [INT_MIN, INT_MIN],
  [INT_MAX, INT_MAX],
  [0, INT_MIN],
  [1, -2],
  [123456789, -987654321],
  randomPair(7),
  randomPair(11),
];

/** Parses one line as a 32-bit signed integer, or returns null. */
function parseInt32(line) {
  if (!/^-?\d+$/.test(line)) return null;
  const v = Number(line);
  return v >= INT_MIN && v <= INT_MAX ? v : null;
}

export const problem = {
  id: 'add-without-plus',
  title: 'Add Without Plus',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Bit Manipulation', 'Carry Propagation'],
  timeLimitMs: 1000,
  argNames: ['a', 'b'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You are given two 32-bit signed integers <code>a</code> and <code>b</code>. Return their
    sum <strong>without</strong> using the <code>+</code> or <code>-</code> operators (or library
    calls that add for you).</p>
    <p>Treat the numbers as 32-bit two's complement values, the way the hardware does: if the
    true sum does not fit in 32 bits, keep only the lowest 32 bits and read them as a signed
    number. For example, <code>2147483647 + 1</code> gives <code>-2147483648</code>.</p>
  `,
  constraints: [
    '-2^31 <= a, b <= 2^31 - 1',
    'The result is a + b wrapped to 32-bit two\'s complement',
    'Target complexity: O(32) bit operations',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `a = ${t.args[0]}, b = ${t.args[1]}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Add two one-bit numbers by hand. Which bitwise operation gives the sum digit, and which gives the carry?',
    'Once you know which columns carry, where does each carry go, and how do you add it in?',
    'When does that process stop, and why can it not go on forever with 32 bits?',
    'In your language, what happens to a value that grows past 32 bits, or to a negative number shifted left?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Split addition into two parts: <code>a ^ b</code> adds each column without carrying, and
    <code>(a &amp; b) &lt;&lt; 1</code> is the carry, moved one column left. Add those two the same way and
    repeat until the carry is <code>0</code>.</p>
    <h4>Why it works</h4>
    <p>At every step <code>a + b</code> (wrapped to 32 bits) stays equal to the original sum, because
    <code>x + y = (x ^ y) + ((x &amp; y) &lt;&lt; 1)</code>. Each round pushes the lowest carry at least one
    column higher, so after at most 32 rounds every carry has moved past bit 31 and fallen off, which is
    exactly the two's complement wrap the statement asks for.</p>
    <h4>Complexity</h4>
    <p>O(32) time, so O(1): each round clears at least one more low column of carries. O(1) space.</p>
    <h4>Pitfall</h4>
    <p>Languages without fixed 32-bit integers break the termination argument. In Python a negative carry
    grows forever unless you mask both values with <code>0xFFFFFFFF</code> each round, and then convert a
    result with bit 31 set back to a negative number. In C and C++ use unsigned types, since signed
    overflow is undefined, and in Go use <code>uint32</code> because <code>int</code> is 64 bits.</p>
    <h4>Brute force first</h4>
    <p>Build a ripple-carry adder by hand: walk the 32 columns from bit 0 up, compute each sum bit as
    <code>ai ^ bi ^ carry</code> and the next carry as a majority of the three, and set the bit in the
    result. It is correct and O(32), so the big-O is already optimal, but it always visits all 32
    columns one at a time with more code per step. The XOR and AND version handles every column at once
    each round and stops as soon as the carry dies out.</p>
    <h4>Trace</h4>
    <p>On <code>a = 2</code>, <code>b = 3</code>, the expected answer is <code>5</code>:</p>
    <table class="trace" data-case="2">
      <thead><tr><th>x</th><th>y</th><th>x ^ y</th><th>(x &amp; y) &lt;&lt; 1</th><th>step</th></tr></thead>
      <tbody>
        <tr><td>2 (010)</td><td>3 (011)</td><td>1 (001)</td><td>4 (100)</td><td>bit 1 carries into bit 2</td></tr>
        <tr><td>1 (001)</td><td>4 (100)</td><td>5 (101)</td><td>0 (000)</td><td>no carry left</td></tr>
        <tr><td>5 (101)</td><td>0</td><td></td><td></td><td>y is 0, return <code>5</code></td></tr>
      </tbody>
    </table>
    <h4>Follow-ups</h4>
    <ul>
      <li>Subtract without minus: add the two's complement, <code>a + (~b + 1)</code>, using the same routine for both additions.</li>
      <li>Do it in Python: mask with <code>0xFFFFFFFF</code> every round, and map a result above <code>0x7FFFFFFF</code> back with <code>~(x ^ 0xFFFFFFFF)</code>.</li>
      <li>What is the worst number of rounds? 32, when a carry ripples through every column, as in <code>-1 + 1</code>.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you derive XOR as the sum bit and AND as the carry from a one-column truth table, argue why
    the loop terminates, and know how your language treats overflow and negative shifts instead of
    hoping the tests stay small.</p>
  `,

  signature: {
    name: 'getSum',
    params: [
      { name: 'a', type: 'int' },
      { name: 'b', type: 'int' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, a then b.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: a, then b.' };
    const a = parseInt32(lines[0]);
    const b = parseInt32(lines[1]);
    if (a === null || b === null) return { ok: false, error: 'a and b must be whole numbers from -2^31 to 2^31 - 1.' };
    return { ok: true, args: [a, b] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),
};

export default problem;
