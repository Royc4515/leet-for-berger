/**
 * Problem: Straight Hands
 *
 * Can the cards be split into groups of exactly groupSize consecutive values? The smallest card
 * left must start a group, since nothing smaller can contain it, so walk the values in ascending
 * order and let each remaining copy of the smallest value claim the next groupSize - 1 values.
 * Picking the minimum by scanning an unsorted list and removing cards one at a time is O(n^2);
 * sorting once and keeping counts is O(n log n).
 */

import { mulberry32 } from '../../engine/rng.js';
import { shuffle, randInt } from '../../engine/growth-inputs.js';

const MAX_N = 10000;
const MAX_V = 1000000000;

/**
 * Reference: sort once, count each value, then let the smallest remaining value start groups.
 * @param {number[]} hand card values
 * @param {number} groupSize cards per group
 * @returns {boolean}
 */
export function reference(hand, groupSize) {
  if (hand.length % groupSize !== 0) return false;
  const sorted = [...hand].sort((a, b) => a - b);
  const cnt = new Map();
  for (const x of sorted) cnt.set(x, (cnt.get(x) || 0) + 1);
  for (const x of sorted) {
    const c = cnt.get(x);
    if (c === 0) continue;
    // All c copies of x start their own group, so every next value needs at least c copies.
    for (let y = x; y < x + groupSize; y++) {
      const have = cnt.get(y) || 0;
      if (have < c) return false;
      cnt.set(y, have - c);
    }
  }
  return true;
}

/**
 * n / size groups of consecutive values with random starts in [lo, hi], shuffled together: always
 * splittable, and many groups overlap when the start range is narrow.
 */
function groupedHand(seed, n, size, lo, hi) {
  const rnd = mulberry32(seed);
  const out = [];
  for (let g = 0; g < n / size; g++) {
    const start = randInt(rnd, lo, hi);
    for (let k = 0; k < size; k++) out.push(start + k);
  }
  return shuffle(out, rnd);
}

/** A splittable hand with one card moved up by one: the group it left is now broken. */
function brokenHand(seed, n, size, lo, hi) {
  const hand = groupedHand(seed, n, size, lo, hi);
  let top = 0;
  for (let i = 1; i < hand.length; i++) if (hand[i] > hand[top]) top = i;
  hand[top] += 1; // the largest card moves past the end of its run, so no group can hold it
  return hand;
}

function randomNums(seed, n, lo, hi) {
  const rnd = mulberry32(seed);
  return Array.from({ length: n }, () => randInt(rnd, lo, hi));
}

/** Every value from start to start + n - 1 once, shuffled. */
function shuffledRun(seed, n, start) {
  return shuffle(Array.from({ length: n }, (_, i) => start + i), mulberry32(seed));
}

const visible = [
  { args: [[4, 1, 2, 3, 3, 2, 5, 6, 4], 3], expected: true, note: 'The groups are [1,2,3], [2,3,4] and [4,5,6].' },
  { args: [[1, 2, 3, 4, 5], 4], expected: false, note: 'Five cards cannot be split into groups of four.' },
  { args: [[8, 10, 12], 3], expected: false, note: 'The values are not consecutive.' },
  { args: [[1, 1, 2, 3], 2], expected: false, note: 'Card 1 must start a group, so both 1s need a 2, but there is only one 2.' },
  { args: [[5, 5, 5], 1], expected: true, note: 'With groups of one, every card is its own group.' },
];

// Hidden tests: one card, a start that is not the smallest card (2 first would strand 1 and 4),
// a gap inside an otherwise even split, values at 10^9, then 10^4 cards: groups of one, one group
// of all 10^4 cards (split and broken), and many overlapping small groups (split and broken).
const lastRunStart = MAX_V - MAX_N + 1;
const hiddenArgs = [
  [[0], 1],
  [[2, 3, 1, 4], 2],
  [[1, 2, 4, 5], 4],
  [[MAX_V, MAX_V - 1, MAX_V - 2, MAX_V - 2, MAX_V - 1, MAX_V], 3],
  [randomNums(31, MAX_N, 0, MAX_V), 1],
  [shuffledRun(37, MAX_N, lastRunStart), MAX_N],
  [(() => { const h = shuffledRun(41, MAX_N, 0); h[h.indexOf(MAX_N - 1)] = MAX_N - 2; return h; })(), MAX_N],
  [groupedHand(43, MAX_N, 4, 0, 50), 4],
  [brokenHand(47, MAX_N, 5, 0, 200), 5],
  [groupedHand(53, MAX_N, 2, 0, MAX_V - 1), 2],
];

export const problem = {
  id: 'straight-hands',
  title: 'Straight Hands',
  difficulty: 'Medium',
  topics: ['greedy'],
  patterns: ['Greedy', 'Sorting', 'Hash Map'],
  timeLimitMs: 2000,
  argNames: ['hand', 'groupSize'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You hold a hand of cards, where <code>hand[i]</code> is the value written on card
    <code>i</code>. Values can repeat.</p>
    <p>You want to split every card into groups so that each group has exactly
    <code>groupSize</code> cards whose values are consecutive, such as <code>[4,5,6]</code>. Each
    card belongs to exactly one group.</p>
    <p>Return <code>true</code> if such a split exists, and <code>false</code> otherwise.</p>
  `,
  constraints: [
    '1 <= hand.length <= 10^4',
    '0 <= hand[i] <= 10^9',
    '1 <= groupSize <= hand.length',
    'Target complexity: O(n log n) time',
  ],
  examples: visible.slice(0, 4).map((t) => ({
    input: `hand = ${JSON.stringify(t.args[0])}, groupSize = ${t.args[1]}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Look at the smallest card in the hand. Which group could it possibly be the first card of?',
    'If the smallest value appears c times, how many groups must start at that value?',
    'Once those groups are formed, which cards are gone, and what is the new smallest card?',
    'How can you avoid searching the whole hand every time you need the next smallest card or a card of a given value?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>If the number of cards is not a multiple of <code>groupSize</code>, stop. Otherwise count
    each value and visit the values in ascending order. When value <code>x</code> still has
    <code>c</code> copies left, all of them start groups, so each of <code>x + 1</code> to
    <code>x + groupSize - 1</code> must have at least <code>c</code> copies; subtract
    <code>c</code> from each, or return false.</p>
    <h4>Why it works</h4>
    <p>The smallest card left cannot sit in the middle or at the end of a group, since that group
    would need a smaller card. So it must start one, and that group is forced. Removing a forced
    group leaves a smaller instance of the same question, and the greedy only ever makes forced
    moves.</p>
    <h4>Complexity</h4>
    <p>O(n log n) time for the sort; every card is subtracted once afterwards. O(n) space for the
    counts.</p>
    <h4>Pitfall</h4>
    <p>Starting a group from any card other than the smallest can fail on a splittable hand:
    with <code>[1,2,3,4]</code> and groups of two, taking <code>[2,3]</code> strands 1 and 4.
    Also, finding the smallest card by scanning an unsorted list and deleting cards one by one is
    O(n^2).</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'isNStraightHand',
    params: [
      { name: 'hand', type: 'int[]' },
      { name: 'groupSize', type: 'int' },
    ],
    returns: 'bool',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, hand as a JSON array, then groupSize as an integer.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: hand as a JSON array, then groupSize.' };
    let hand;
    let groupSize;
    try {
      hand = JSON.parse(lines[0]);
      groupSize = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'hand must be a JSON array and groupSize an integer.' };
    }
    if (!Array.isArray(hand) || hand.length < 1 || hand.length > MAX_N) return { ok: false, error: 'hand must have 1 to 10^4 cards.' };
    if (!hand.every((v) => Number.isInteger(v) && v >= 0 && v <= MAX_V)) return { ok: false, error: 'Card values must be integers from 0 to 10^9.' };
    if (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > hand.length) return { ok: false, error: 'groupSize must be an integer from 1 to hand.length.' };
    return { ok: true, args: [hand, groupSize] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),

  // Growth estimate after Accepted (docs/adr/0004-complexity-feedback.md). n / 4 groups of four
  // consecutive values with random starts, shuffled: the answer is true, so every card is visited
  // and nothing exits early, and a solution that scans for the smallest card or removes cards one
  // by one from an unsorted list does a linear search per group. Length may pass 10^4; values stay
  // within 0 to 10^9.
  growth: {
    target: 'n log n',
    n: 'hand.length',
    sizes: [2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000],
    input: (n, seed) => [groupedHand(seed, n - (n % 4), 4, 0, MAX_V - 3), 4],
  },
};

export default problem;
