/**
 * Problem: Warmer Days
 *
 * For each day, how long until a strictly warmer day. Days still waiting for their answer form
 * a stack whose temperatures never increase from bottom to top (a monotonic stack): a warmer day
 * settles every cooler day on top at once, so each day is pushed and popped only once.
 */

import { mulberry32 } from '../../engine/rng.js';

/**
 * Reference: monotonic stack of day indices still waiting for a warmer day.
 * @param {number[]} temperatures
 * @returns {number[]}
 */
export function reference(temperatures) {
  const answer = new Array(temperatures.length).fill(0);
  const waiting = [];
  for (let i = 0; i < temperatures.length; i++) {
    while (waiting.length && temperatures[waiting[waiting.length - 1]] < temperatures[i]) {
      const d = waiting.pop();
      answer[d] = i - d;
    }
    waiting.push(i);
  }
  return answer;
}

const MAX_N = 100000;
const MIN_T = 30;
const MAX_T = 100;

/** Seeded temperatures in [lo, hi]. */
function randomTemps(seed, n, lo, hi) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => lo + Math.floor(rnd() * (hi - lo + 1)));
}

const visible = [
  { args: [[71, 72, 74, 70, 68, 73, 77, 72]], expected: [1, 1, 4, 2, 1, 1, 0, 0], note: 'Day 2 (74) waits until day 6 (77).' },
  { args: [[30, 40, 50, 60]], expected: [1, 1, 1, 0], note: 'Rising every day: the answer is always 1, except the last day.' },
  { args: [[30, 60, 90]], expected: [1, 1, 0], note: 'The last day has no later day at all.' },
  { args: [[50]], expected: [0], note: 'A single day.' },
  { args: [[70, 70, 71]], expected: [2, 1, 0], note: 'An equal temperature is not warmer.' },
];

// Hidden tests: falling temperatures, ties, a dip, and 10^5 days that are all equal or all
// equal until the last day, where scanning forward from every day is quadratic.
const hiddenArgs = [
  [[100, 99, 98]],
  [[55, 55, 55]],
  [[31, 30, 32]],
  [[89, 62, 70, 58, 47, 47, 46, 76, 100, 70]],
  [[30, 100, 30, 100, 30]],
  [randomTemps(7, 1000, MIN_T, MAX_T)],
  [new Array(MAX_N).fill(50)],
  [[...new Array(MAX_N - 1).fill(50), 51]],
  [randomTemps(11, MAX_N, MIN_T, MAX_T)],
  [Array.from({ length: MAX_N }, (_, i) => MAX_T - (i % 71))],
];

export const problem = {
  id: 'warmer-days',
  title: 'Warmer Days',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Stack', 'Monotonic Stack'],
  timeLimitMs: 2000,
  argNames: ['temperatures'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p><code>temperatures[i]</code> is the temperature on day <code>i</code>. For every day,
    find how many days you have to wait after it until a day that is <strong>strictly</strong>
    warmer. If no later day is warmer, the answer for that day is <code>0</code>.</p>
    <p>Return the answers as an array with one entry per day.</p>
  `,
  constraints: [
    '1 <= temperatures.length <= 10^5',
    '30 <= temperatures[i] <= 100',
    'Target complexity: O(n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `temperatures = ${JSON.stringify(t.args[0])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Scanning forward from every day works. What does it cost when all 10^5 days have the same temperature?',
    'When a warm day arrives, which earlier days does it answer, and could it answer several at once?',
    'Among the days still waiting for an answer, how are their temperatures ordered?',
    'Which structure lets you look at the most recent waiting day and remove it once it is answered?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Keep a stack of the indices of days still waiting for a warmer day. Each new day <code>i</code>
    pops every waiting day <code>d</code> that is strictly cooler and records <code>i - d</code> as its
    answer, then waits on the stack itself.</p>
    <h4>Why it works</h4>
    <p>The temperatures on the stack never increase from bottom to top, because a day warmer than the
    top would have popped it. So when today pops a day, today is the first later day warmer than it, and
    the answer is final. Days still on the stack at the end never see a warmer day and keep their
    default <code>0</code>.</p>
    <h4>Complexity</h4>
    <p>O(n) time: each day is pushed once and popped at most once. O(n) space for the stack in the worst
    case, a run of falling temperatures. Scanning forward from every day is O(n^2), for example on 10^5
    equal temperatures.</p>
    <h4>Pitfall</h4>
    <p>Popping on <code>&lt;=</code> instead of <code>&lt;</code>. An equal temperature is not warmer,
    so a day with the same temperature must keep waiting, and its answer comes from a later, strictly
    warmer day.</p>
    <h4>Brute force first</h4>
    <p>For every day, scan forward until a strictly warmer day appears. It is correct by definition,
    but it is O(n^2) time: on 10^5 equal or falling temperatures every scan runs to the end, about
    5 * 10^9 comparisons. A 71-slot table of the next index per temperature, filled from the right,
    gives O(71n), but the stack is O(n) and needs no bound on the values.</p>
    <h4>Trace</h4>
    <p>On <code>temperatures = [71,72,74,70,68,73,77,72]</code>, the stack holds waiting indices:</p>
    <table class="trace" data-case="1">
      <thead><tr><th>i</th><th>temp</th><th>pops (day: answer)</th><th>stack after</th></tr></thead>
      <tbody>
        <tr><td>0</td><td>71</td><td>none</td><td>[0]</td></tr>
        <tr><td>1</td><td>72</td><td>0: 1</td><td>[1]</td></tr>
        <tr><td>2</td><td>74</td><td>1: 1</td><td>[2]</td></tr>
        <tr><td>3</td><td>70</td><td>none</td><td>[2,3]</td></tr>
        <tr><td>4</td><td>68</td><td>none</td><td>[2,3,4]</td></tr>
        <tr><td>5</td><td>73</td><td>4: 1, 3: 2</td><td>[2,5]</td></tr>
        <tr><td>6</td><td>77</td><td>5: 1, 2: 4</td><td>[6]</td></tr>
        <tr><td>7</td><td>72</td><td>none</td><td>[6,7]</td></tr>
      </tbody>
    </table>
    <p>Days 6 and 7 never pop and keep <code>0</code>: the answer is <code>[1,1,4,2,1,1,0,0]</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>O(1) extra space: walk from the right and jump with the answers already found
      (<code>j += answer[j]</code>) instead of keeping a stack.</li>
      <li>The next warmer day to the left: the same stack, scanning from the right end.</li>
      <li>Next greater element in a circular array: run the loop over <code>2n</code> indices modulo
      <code>n</code>.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you name the monotonic stack pattern, argue the O(n) bound by counting pushes and pops
    rather than loop nesting, and get strict versus equal temperatures right, as in
    <code>[70,70,71]</code>.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'dailyTemperatures',
    params: [{ name: 'temperatures', type: 'int[]' }],
    returns: 'int[]',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: temperatures as a JSON array.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    let temps;
    try {
      temps = JSON.parse(raw.trim());
    } catch {
      return { ok: false, error: 'Enter temperatures as a JSON array, for example [73,74,75].' };
    }
    if (!Array.isArray(temps) || temps.length < 1 || temps.length > MAX_N) return { ok: false, error: 'temperatures must have 1 to 10^5 elements.' };
    if (!temps.every((v) => Number.isInteger(v) && v >= MIN_T && v <= MAX_T)) return { ok: false, error: 'Temperatures must be integers from 30 to 100.' };
    return { ok: true, args: [temps] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Temperatures never
  // rise, so no day has an answer: scanning ahead from every day costs n^2 / 2, while the stack
  // just keeps every day.
  growth: {
    target: 'n',
    n: 'temperatures.length',
    sizes: [4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000, 1024000],
    input: (n, seed) => [randomTemps(seed, n, MIN_T, MAX_T).sort((a, b) => b - a)],
  },
};

export default problem;
