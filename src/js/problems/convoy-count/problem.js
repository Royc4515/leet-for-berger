/**
 * Problem: Convoy Count
 *
 * Cars drive toward a target; a faster car that catches a slower one stays behind it as one
 * convoy. Sorted from the front, a car starts a new convoy exactly when it would arrive strictly
 * later than the convoy ahead of it, so one pass after the sort counts them.
 *
 * Arrival times are fractions (distance / speed). They are compared exactly by cross-multiplying,
 * never by dividing: distance and speed reach 10^6, so the products reach 10^12 and need 64 bits
 * (exact in a JS double, which holds every integer below 2^53).
 */

import { mulberry32 } from '../../engine/rng.js';
import { intArray } from '../../engine/growth-inputs.js';

/**
 * Reference: sort cars from the front, keep the arrival time of the convoy ahead as a fraction.
 * @param {number} target
 * @param {number[]} position
 * @param {number[]} speed
 * @returns {number}
 */
export function reference(target, position, speed) {
  const order = position.map((_, i) => i).sort((a, b) => position[b] - position[a]);
  let convoys = 0;
  // Arrival time of the convoy ahead as leadDist / leadSpeed; 0 / 1 before the first car.
  let leadDist = 0;
  let leadSpeed = 1;
  for (const i of order) {
    const dist = target - position[i];
    // dist / speed[i] > leadDist / leadSpeed, cross-multiplied: both speeds are positive.
    if (dist * leadSpeed > leadDist * speed[i]) {
      convoys++;
      leadDist = dist;
      leadSpeed = speed[i];
    }
  }
  return convoys;
}

const MAX_N = 100000;
const MAX_TARGET = 1000000;
const MAX_SPEED = 1000000;

/** n cars at distinct seeded positions in [0, target) with seeded speeds in [minSpeed, maxSpeed]. */
function randomCars(seed, n, target, minSpeed, maxSpeed) {
  const rnd = mulberry32(seed);
  const position = intArray(n, rnd, { min: 0, max: target - 1, distinct: true });
  const speed = intArray(n, rnd, { min: minSpeed, max: maxSpeed });
  return [target, position, speed];
}

/**
 * n cars whose arrival times d / (d + 1) all differ by about 10^-12 and rise toward the back, so
 * every car is its own convoy. A 32-bit float (about 7 digits) rounds them to a few values and
 * merges most of them.
 */
function nearlyTied(n) {
  const position = Array.from({ length: n }, (_, i) => i + 1);
  const speed = position.map((p) => MAX_TARGET - p + 1);
  return [MAX_TARGET, position, speed];
}

/** A slow car at the front holds up everyone: every car behind is at least as fast as its distance. */
function oneConvoy(seed, n) {
  const rnd = mulberry32(seed);
  const position = intArray(n - 1, rnd, { min: 0, max: MAX_TARGET - 2, distinct: true });
  // Arrival time dist / speed <= 1, which is the front car's time, so all of them catch up.
  const speed = position.map((p) => {
    const dist = MAX_TARGET - p;
    return dist + Math.floor(rnd() * (MAX_SPEED - dist + 1));
  });
  return [MAX_TARGET, [...position, MAX_TARGET - 1], [...speed, 1]];
}

const visible = [
  {
    args: [20, [18, 14, 0, 9, 5], [1, 3, 2, 2, 4]],
    expected: 3,
    note: 'The cars at 18 and 14 both need 2 hours and meet exactly at the target: one convoy. The car at 5 catches the car at 9 (5.5 hours). The car at 0 arrives alone after 10 hours.',
  },
  { args: [10, [3], [3]], expected: 1, note: 'A single car is a convoy on its own.' },
  {
    args: [10, [0, 4, 8], [1, 2, 3]],
    expected: 3,
    note: 'Every car ahead is faster, so nobody catches anybody.',
  },
  {
    args: [10, [2, 5], [3, 2]],
    expected: 2,
    note: 'The car at 2 needs 8 / 3 hours, the car at 5 needs 2.5: the one behind arrives later. Whole-number division would call both 2.',
  },
  {
    args: [100, [0, 1, 2], [10, 5, 1]],
    expected: 1,
    note: 'The slow car at the front holds up both cars behind it.',
  },
];

// Hidden tests: one car; nearly equal times that a 32-bit float merges; equal times that
// target / s - p / s rounds apart; products past 2^31; a faster car that still arrives later;
// then 10^5 cars, where comparing every car with every car ahead is quadratic.
const hiddenArgs = [
  [1, [0], [1]],
  [MAX_TARGET, [2, 1], [999999, 1000000]],
  [10, [6, 9, 2, 5, 4], [20, 5, 40, 25, 30]],
  [MAX_TARGET, [8357, 529922], [80945, 245473]],
  [12, [0, 7], [2, 1]],
  randomCars(7, 1000, 5000, 1, 100),
  randomCars(11, MAX_N, MAX_TARGET, 1, MAX_SPEED),
  nearlyTied(MAX_N),
  oneConvoy(13, MAX_N),
  randomCars(17, MAX_N, MAX_TARGET, 900000, MAX_SPEED),
];

export const problem = {
  id: 'convoy-count',
  title: 'Convoy Count',
  difficulty: 'Medium',
  topics: ['arrays-strings'],
  patterns: ['Sorting', 'Stack', 'Monotonic Stack'],
  timeLimitMs: 2000,
  argNames: ['target', 'position', 'speed'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p><code>n</code> cars drive along one lane toward a point at mile <code>target</code>. Car
    <code>i</code> starts at mile <code>position[i]</code> and drives at a constant
    <code>speed[i]</code> miles per hour. No two cars start at the same mile.</p>
    <p>A car can never pass the car in front of it. When a faster car catches up with a slower one,
    it slows down and the two drive on together, bumper to bumper, as one <strong>convoy</strong>.
    A convoy moves at the speed of its slowest car, and a single car with nobody next to it is a
    convoy too.</p>
    <p>A car that catches a convoy exactly at mile <code>target</code> still joins it. Return how
    many convoys arrive at the target.</p>
  `,
  constraints: [
    'n == position.length == speed.length',
    '1 <= n <= 10^5',
    '0 < target <= 10^6',
    '0 <= position[i] < target, all positions are distinct',
    '0 < speed[i] <= 10^6',
    'Target complexity: O(n log n) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `target = ${t.args[0]}, position = ${JSON.stringify(t.args[1])}, speed = ${JSON.stringify(t.args[2])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'If nobody were in the way, how long would each car need to reach the target?',
    'Which cars can a given car be held up by: the ones ahead of it, or the ones behind it?',
    'Going from the car closest to the target backward, when does a car start a new convoy instead of joining the one ahead?',
    'Arrival times are fractions. How can you compare two of them without dividing?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Sort the cars by position, closest to the target first. Walk backward and keep the arrival
    time of the convoy just ahead. A car whose own time <code>(target - position) / speed</code> is
    strictly greater cannot catch that convoy, so it starts a new one and its time becomes the new
    lead time; otherwise it joins.</p>
    <h4>Why it works</h4>
    <p>A car is only ever slowed by cars ahead of it. If it would arrive no later than the convoy in
    front, it catches it at or before the target and arrives with it. If it would arrive later, it
    never catches anyone, and every car behind it is now held up by it, not by the convoys further
    ahead. The lead times only grow, like a monotonic stack where only the top matters.</p>
    <h4>Complexity</h4>
    <p>O(n log n) time for the sort and O(n) for the walk; O(n) space for the sorted order.
    Comparing each car with every car ahead is O(n^2).</p>
    <h4>Pitfall</h4>
    <p>Dividing. Integer division calls 2.5 and 8 / 3 equal, and a 32-bit float merges times that
    differ by 10^-12. Compare <code>d1 * s2</code> with <code>d2 * s1</code> instead, in 64 bits:
    both products reach 10^12.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'carFleet',
    params: [
      { name: 'target', type: 'int' },
      { name: 'position', type: 'int[]' },
      { name: 'speed', type: 'int[]' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: target on line 1, position on line 2, speed on line 3 (JSON).
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 3) return { ok: false, error: 'Enter target on line 1, position on line 2 and speed on line 3.' };
    let target;
    let position;
    let speed;
    try {
      target = JSON.parse(lines[0]);
      position = JSON.parse(lines[1]);
      speed = JSON.parse(lines[2]);
    } catch {
      return { ok: false, error: 'Enter target as an integer and position and speed as JSON arrays, for example 10, [0,4] and [1,2].' };
    }
    if (!Number.isInteger(target) || target < 1 || target > MAX_TARGET) return { ok: false, error: 'target must be an integer from 1 to 10^6.' };
    if (!Array.isArray(position) || position.length < 1 || position.length > MAX_N) return { ok: false, error: 'position must have 1 to 10^5 elements.' };
    if (!Array.isArray(speed) || speed.length !== position.length) return { ok: false, error: 'speed must have one entry per car.' };
    if (!position.every((v) => Number.isInteger(v) && v >= 0 && v < target)) return { ok: false, error: 'Each position must be an integer from 0 to target - 1.' };
    if (new Set(position).size !== position.length) return { ok: false, error: 'Positions must be distinct.' };
    if (!speed.every((v) => Number.isInteger(v) && v >= 1 && v <= MAX_SPEED)) return { ok: false, error: 'Each speed must be an integer from 1 to 10^6.' };
    return { ok: true, args: [target, position, speed] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1], args[2]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). Shuffled distinct
  // positions make the sort the n log n part. Speed dist + 1 gives every car the time
  // dist / (dist + 1), which grows toward the back, so no car joins another: a solution that
  // checks the cars ahead of each car until one holds it up never stops early and is n^2.
  growth: {
    target: 'n log n',
    n: 'position.length',
    sizes: [1000, 2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000],
    input: (n, seed) => {
      const position = intArray(n, mulberry32(seed), { min: 1, max: MAX_TARGET - 1, distinct: true });
      return [MAX_TARGET, position, position.map((p) => MAX_TARGET - p + 1)];
    },
  },
};

export default problem;
