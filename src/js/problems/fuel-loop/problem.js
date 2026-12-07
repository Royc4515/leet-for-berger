/**
 * Problem: Fuel Loop
 *
 * Stations sit on a circle; station i gives gas[i] fuel and the drive to station i + 1 costs
 * cost[i]. Return the one start from which a full loop never runs the tank below zero, or -1.
 * Greedy: if the total fuel covers the total cost, the answer exists, and a start that runs dry
 * at station j rules out every station up to j, so the next candidate is j + 1. Trying every start
 * is O(n^2) when each failed start drives a long way first; the max-size tests put the only valid
 * start late in the ring with a tank that never falls until the last station, so it does.
 */

import { mulberry32 } from '../../engine/rng.js';

const MAX_N = 100000;
const MAX_V = 10000;

/**
 * Reference: one pass with a running tank and a total balance.
 * @param {number[]} gas
 * @param {number[]} cost
 * @returns {number}
 */
export function reference(gas, cost) {
  let total = 0;
  let tank = 0;
  let start = 0;
  for (let i = 0; i < gas.length; i++) {
    const d = gas[i] - cost[i];
    total += d;
    tank += d;
    if (tank < 0) {
      start = i + 1;
      tank = 0;
    }
  }
  return total < 0 ? -1 : start;
}

/**
 * How many starts complete the loop, in O(n). Start s works when no prefix sum after it (up to
 * the full loop) drops below its own, and no prefix sum before it drops below its own minus the
 * total. The statement promises at most one, so tests and custom input are checked with this.
 * @param {number[]} gas
 * @param {number[]} cost
 * @returns {number}
 */
export function countValidStarts(gas, cost) {
  const n = gas.length;
  const p = new Array(n + 1);
  p[0] = 0;
  for (let i = 0; i < n; i++) p[i + 1] = p[i] + gas[i] - cost[i];
  const total = p[n];
  if (total < 0) return 0;
  const sufMin = new Array(n + 1);
  sufMin[n] = p[n];
  for (let i = n - 1; i >= 0; i--) sufMin[i] = Math.min(p[i], sufMin[i + 1]);
  let count = 0;
  let preMin = Infinity;
  for (let s = 0; s < n; s++) {
    if (sufMin[s + 1] >= p[s] && preMin >= p[s] - total) count++;
    preMin = Math.min(preMin, p[s]);
  }
  return count;
}

/**
 * A ring whose only valid start is `answer`. Driving from `answer`, the tank reads 1 after the
 * first station, never falls, gains 1 at a station with probability `rise`, and drops back to
 * exactly 0 at the last station. Every other start therefore drives all the way to the station
 * before `answer` and runs dry there: the answer is unique, and trying every start is O(n^2).
 * @param {number} seed
 * @param {number} n
 * @param {number} answer
 * @param {number} rise
 * @returns {[number[], number[]]}
 */
function oneStartRing(seed, n, answer, rise) {
  const rnd = mulberry32(seed);
  const gas = new Array(n);
  const cost = new Array(n);
  let tank = 0;
  for (let k = 0; k < n; k++) {
    const i = (answer + k) % n;
    if (k === n - 1) {
      // Empty the tank exactly: with a final balance of 0, any other start arrives here short.
      gas[i] = Math.floor(rnd() * (MAX_V - tank + 1));
      cost[i] = gas[i] + tank;
      break;
    }
    const g = 1 + Math.floor(rnd() * MAX_V);
    // The first step must gain, so the tank is strictly positive on every intermediate station;
    // the cap keeps the final drop within one station's cost.
    const d = k === 0 || (tank < MAX_V / 2 && rnd() < rise) ? 1 : 0;
    gas[i] = g;
    cost[i] = g - d;
    tank += d;
  }
  return [gas, cost];
}

/** The ring above with one unit of fuel removed, so the total falls short by exactly 1. */
function shortByOne(seed, n, answer, rise) {
  const [gas, cost] = oneStartRing(seed, n, answer, rise);
  const i = gas.findIndex((v) => v > 0);
  gas[i] -= 1;
  return [gas, cost];
}

/** Equal gas and cost everywhere except a deficit of 1 at n - 2 and a surplus of 1 at n - 1. */
function flatWithLateStart(seed, n) {
  const rnd = mulberry32(seed);
  const gas = Array.from({ length: n }, () => 1 + Math.floor(rnd() * (MAX_V - 1)));
  const cost = gas.slice();
  cost[n - 2] += 1;
  gas[n - 1] += 1;
  return [gas, cost];
}

/** Independent uniform values, with cost drawn one wider, so the total is far below zero. */
function randomShort(seed, n) {
  const rnd = mulberry32(seed);
  const gas = Array.from({ length: n }, () => Math.floor(rnd() * MAX_V));
  const cost = Array.from({ length: n }, () => Math.floor(rnd() * (MAX_V + 1)));
  return [gas, cost];
}

const visible = [
  { args: [[1, 2, 3, 4, 5], [3, 4, 5, 1, 2]], expected: 3, note: 'From station 3 the tank reads 3, 6, 4, 2, then 0 on arrival back at 3.' },
  { args: [[2, 3, 4], [3, 4, 3]], expected: -1, note: 'The stations give 9 fuel in total but the loop costs 10.' },
  { args: [[5], [4]], expected: 0, note: 'One station: fill up 5, drive 4 back to it.' },
  { args: [[3, 1, 1], [1, 2, 2]], expected: 0, note: 'The tank reads 2, then 1, then exactly 0 on arrival, which is allowed.' },
  { args: [[1, 4, 2, 3], [3, 1, 3, 2]], expected: 1, note: 'Station 0 and station 2 run dry at once; from station 1 the tank reads 3, 2, 3, then 1.' },
];

// Hidden tests: a single station that cannot pay its way, a single empty station, a total short
// of the cost while the running scan ends happy, the station with the biggest surplus not being
// the answer (the answer is the last index, so the loop wraps), a 1000-station ring, and four
// 10^5-station rings: a flat ring whose only start is the last station, rings with the start near
// the end and in the middle where every wrong start drives most of the loop first, the same ring
// short by one unit of fuel, and a random ring far short of fuel.
const hiddenArgs = [
  [[1], [2]],
  [[0], [0]],
  [[3, 0, 2, 2], [1, 5, 1, 1]],
  [[6, 0, 2, 3, 1, 5], [2, 5, 1, 2, 4, 2]],
  oneStartRing(31, 1000, 617, 0.05),
  flatWithLateStart(37, MAX_N),
  oneStartRing(41, MAX_N, MAX_N - 7, 0.001),
  oneStartRing(43, MAX_N, 50000, 0.001),
  shortByOne(47, MAX_N, MAX_N - 3, 0.001),
  randomShort(53, MAX_N),
];

/**
 * Checks shared by custom input and tests.
 * @param {unknown} gas
 * @param {unknown} cost
 * @returns {string | null} an error message, or null when valid
 */
function checkInput(gas, cost) {
  if (!Array.isArray(gas) || gas.length < 1 || gas.length > MAX_N) return 'gas must have 1 to 10^5 elements.';
  if (!Array.isArray(cost) || cost.length !== gas.length) return 'cost must have the same length as gas.';
  const valid = (v) => Number.isInteger(v) && v >= 0 && v <= MAX_V;
  if (!gas.every(valid) || !cost.every(valid)) return 'Values must be integers from 0 to 10^4.';
  if (countValidStarts(gas, cost) > 1) return 'More than one start completes this loop; the answer must be unique.';
  return null;
}

export const problem = {
  id: 'fuel-loop',
  title: 'Fuel Loop',
  difficulty: 'Medium',
  topics: ['greedy'],
  patterns: ['Greedy', 'Running Balance'],
  timeLimitMs: 2000,
  argNames: ['gas', 'cost'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>There are <code>n</code> fuel stations on a circular road, numbered <code>0</code> to
    <code>n - 1</code>. Station <code>i</code> lets you take <code>gas[i]</code> units of fuel, and
    driving from station <code>i</code> to the next station (<code>(i + 1) mod n</code>) burns
    <code>cost[i]</code> units.</p>
    <p>Your car has a tank with no capacity limit and starts empty at a station of your choice.
    Return the index of the station from which you can drive once around the whole loop, back to
    where you started, without the tank ever going below zero. Return <code>-1</code> if no
    station works.</p>
    <p>The input guarantees that at most one station works, so the answer is unique.</p>
  `,
  constraints: [
    'n == gas.length == cost.length',
    '1 <= n <= 10^5',
    '0 <= gas[i], cost[i] <= 10^4',
    'At most one starting station completes the loop',
    'Target complexity: O(n) time, O(1) extra space',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `gas = ${JSON.stringify(t.args[0])}, cost = ${JSON.stringify(t.args[1])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Before picking a start at all, what single number tells you whether any start can work?',
    'Suppose you start at station s and first run dry while leaving station j. What was the tank like when you passed each station between s and j?',
    'Could starting at any of those in-between stations get you past j?',
    'So after a failure at j, which station is the next one worth trying, and do you ever need to look back?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Keep two sums of <code>gas[i] - cost[i]</code> in one pass: <code>total</code> over every
    station, and <code>tank</code> since the current candidate start. When <code>tank</code> drops
    below zero at station <code>i</code>, make <code>i + 1</code> the candidate and reset
    <code>tank</code> to 0. At the end, return the candidate if <code>total &gt;= 0</code>, else
    <code>-1</code>.</p>
    <h4>Why it works</h4>
    <p>Starting at <code>s</code> and failing at <code>j</code>, you reached every station in
    between with a tank of at least zero. Starting at one of them instead means arriving there with
    an empty tank, which is no better, so it also fails by <code>j</code>. That rules out the whole
    stretch. The last candidate reaches the end of the array; the stretch before it has a balance
    of <code>total - tank</code>, so if <code>total &gt;= 0</code> the fuel left in the tank covers
    the rest of the loop.</p>
    <h4>Complexity</h4>
    <p>O(n) time and O(1) extra space. Simulating the loop from every start is O(n^2), about
    5 * 10^9 steps here.</p>
    <h4>Pitfall</h4>
    <p>The scan alone is not enough: a candidate can finish the array with fuel left while the
    whole loop is still short, as in <code>gas = [3,0,2,2]</code>, <code>cost = [1,5,1,1]</code>.
    Check <code>total</code>, and allow the tank to reach exactly zero.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'canCompleteCircuit',
    params: [
      { name: 'gas', type: 'int[]' },
      { name: 'cost', type: 'int[]' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, gas then cost, each a JSON array.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: gas as a JSON array, then cost as a JSON array.' };
    let gas;
    let cost;
    try {
      gas = JSON.parse(lines[0]);
      cost = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON arrays, for example [1,2,3,4,5].' };
    }
    const error = checkInput(gas, cost);
    if (error) return { ok: false, error };
    return { ok: true, args: [gas, cost] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate (ADR 0004): one valid start near the end and a tank that never falls until the
  // last station, so every wrong start drives the rest of the ring before it runs dry (trying each
  // start is quadratic) and the scan settles on the answer only at the end.
  growth: {
    target: 'n',
    n: 'gas.length',
    sizes: [4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000, 1024000, 2048000, 4096000],
    input: (n, seed) => oneStartRing(seed, n, n - 2, 0.001),
    // The scan is under 1 ns per station on CI (3.3 ms at 2 * 10^6), and building two arrays of that
    // size spends the budget before a third size passes 1 ms, so CI reads "too few sizes". Slower
    // browsers measure it; a quadratic try-every-start still reads as slower than target.
    inconclusiveOk: true,
  },
};

export default problem;
