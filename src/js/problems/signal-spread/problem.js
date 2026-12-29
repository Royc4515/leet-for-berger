/**
 * Problem: Signal Spread
 *
 * A signal leaves node k and travels along weighted directed links; when has every node heard
 * it? That is the largest shortest-path distance from k, or -1 if some node is unreachable.
 * Weights are non-negative, so Dijkstra with a binary heap gives O((V + E) log V).
 *
 * Limits are raised past the usual 100 nodes to 10^5 nodes and 2 * 10^5 links, so the O(V^2)
 * array Dijkstra and Bellman-Ford both time out. Targeted mistakes: BFS by hop count, marking a
 * node done when it is pushed rather than popped, zero-weight links, parallel links, returning
 * the sum instead of the maximum, and forgetting the unreachable case.
 */

import { mulberry32 } from '../../engine/rng.js';
import { randInt } from '../../engine/growth-inputs.js';

const MAX_N = 100000;
const MAX_E = 200000;
const MAX_W = 10000;

/**
 * Reference: Dijkstra with a binary heap of [distance, node] and lazy deletion.
 * @param {number[][]} times
 * @param {number} n
 * @param {number} k
 * @returns {number}
 */
export function reference(times, n, k) {
  const adj = Array.from({ length: n + 1 }, () => []);
  for (const [u, v, w] of times) adj[u].push(v, w);
  const dist = new Array(n + 1).fill(Infinity);
  dist[k] = 0;
  const heap = [[0, k]];
  const less = (a, b) => heap[a][0] < heap[b][0];
  const swap = (a, b) => ([heap[a], heap[b]] = [heap[b], heap[a]]);
  while (heap.length) {
    const [d, u] = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && less(l, m)) m = l;
        if (r < heap.length && less(r, m)) m = r;
        if (m === i) break;
        swap(i, m);
        i = m;
      }
    }
    if (d > dist[u]) continue;
    const list = adj[u];
    for (let j = 0; j < list.length; j += 2) {
      const v = list[j];
      const nd = d + list[j + 1];
      if (nd < dist[v]) {
        dist[v] = nd;
        heap.push([nd, v]);
        for (let i = heap.length - 1; i > 0;) {
          const p = (i - 1) >> 1;
          if (!less(i, p)) break;
          swap(i, p);
          i = p;
        }
      }
    }
  }
  let worst = 0;
  for (let v = 1; v <= n; v++) worst = Math.max(worst, dist[v]);
  return worst === Infinity ? -1 : worst;
}

/** Random links on nodes 1..n (parallel links allowed), plus a spanning path when `connected`. */
function randomCase(seed, n, e, maxW, connected) {
  const rnd = mulberry32(seed);
  const times = [];
  const pick = () => 1 + Math.floor(rnd() * n);
  if (connected) {
    // A random order of the nodes, chained, so every node is reachable from the first.
    const order = Array.from({ length: n }, (_, i) => i + 1);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let i = 1; i < n; i++) times.push([order[i - 1], order[i], Math.floor(rnd() * (maxW + 1))]);
    while (times.length < e) {
      const u = pick();
      const v = pick();
      if (u !== v) times.push([u, v, Math.floor(rnd() * (maxW + 1))]);
    }
    return [shuffle(times, rnd), n, order[0]];
  }
  while (times.length < e) {
    const u = pick();
    const v = pick();
    if (u !== v) times.push([u, v, Math.floor(rnd() * (maxW + 1))]);
  }
  return [times, n, pick()];
}

/** Fisher-Yates with the seeded generator. */
function shuffle(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * A 10^5-node path 1 -> 2 -> ... -> n of weight-1 links, plus 5 * 10^4 heavy shortcuts that look
 * good by hop count. Dijkstra settles it quickly; a label-correcting search that keeps improving nodes
 * along the path does quadratic work.
 */
function pathWithShortcuts(seed) {
  const rnd = mulberry32(seed);
  const times = [];
  for (let v = 2; v <= MAX_N; v++) times.push([v - 1, v, 1]);
  while (times.length < MAX_N + 50000) {
    const u = 1 + Math.floor(rnd() * (MAX_N - 1));
    const v = Math.min(MAX_N, u + 1 + Math.floor(rnd() * 1000));
    times.push([u, v, (v - u) * 2 + Math.floor(rnd() * 5)]);
  }
  times.reverse();
  return [times, MAX_N, 1];
}

const visible = [
  { args: [[[1, 2, 4], [1, 3, 1], [3, 2, 1], [2, 4, 2]], 4, 1], expected: 4, note: '1 -> 3 -> 2 reaches node 2 at time 2, then node 4 hears it at time 4.' },
  { args: [[[1, 2, 3], [1, 3, 4]], 3, 2], expected: -1, note: 'Links are one-way: from node 2 the signal reaches neither node 1 nor node 3.' },
  { args: [[[2, 1, 5], [2, 3, 5]], 3, 2], expected: 5, note: 'Both neighbours hear it at time 5; the answer is the latest arrival, not the sum.' },
  { args: [[[1, 2, 1], [2, 3, 1], [1, 3, 10]], 3, 1], expected: 2, note: 'Two cheap links beat one expensive direct link.' },
  { args: [[[1, 2, 0], [2, 3, 0]], 3, 1], expected: 0, note: 'Zero-delay links: every node hears it immediately.' },
];

// Hidden tests: a single node, an unreachable node among reachable ones, parallel links, the
// push-time "visited" trap, hop count versus weight, a small random graph, two graphs of
// 2 * 10^4 nodes (one with unreachable nodes, one with tiny weights), and two at 10^5 nodes
// (2 * 10^5 random links, and a long path with shortcuts) where O(V^2) Dijkstra or Bellman-Ford
// times out.
const hiddenArgs = [
  [[], 1, 1],
  [[[1, 2, 1], [2, 3, 1], [3, 1, 1], [4, 1, 1]], 4, 1],
  [[[1, 2, 9], [1, 2, 3], [2, 1, 1], [1, 2, 7]], 2, 1],
  [[[1, 2, 1], [1, 3, 10], [2, 4, 1], [4, 3, 1], [3, 5, 1]], 5, 1],
  [[[3, 1, 100], [3, 2, 1], [2, 4, 1], [4, 5, 1], [5, 1, 1], [1, 6, 0]], 6, 3],
  randomCase(7, 200, 1000, 50, true),
  randomCase(11, MAX_N, MAX_E, MAX_W, true),
  randomCase(13, 20000, 40000, MAX_W, false),
  randomCase(17, 20000, 40000, 3, true),
  pathWithShortcuts(19),
];

export const problem = {
  id: 'signal-spread',
  title: 'Signal Spread',
  difficulty: 'Medium',
  topics: ['graphs'],
  patterns: ["Dijkstra's Algorithm", 'Shortest Path', 'Heap'],
  timeLimitMs: 5000,
  argNames: ['times', 'n', 'k'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A network has <code>n</code> nodes labelled <code>1</code> to <code>n</code>. Each
    <code>times[i] = [u, v, w]</code> is a one-way link: a signal at <code>u</code> reaches
    <code>v</code> <code>w</code> time units later. There may be several links between the same
    two nodes.</p>
    <p>At time 0, node <code>k</code> sends a signal, which spreads along every link. Return the
    time at which the last node receives it, or <code>-1</code> if some node never does.</p>
  `,
  constraints: [
    '1 <= n <= 10^5 (raised from the usual 100)',
    '0 <= times.length <= 2 * 10^5',
    '1 <= u, v, k <= n; u != v',
    '0 <= w <= 10^4',
    'Target complexity: O((V + E) log V) (O(V^2) or O(V * E) times out)',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `times = ${JSON.stringify(t.args[0])}, n = ${t.args[1]}, k = ${t.args[2]}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'When does the last node hear the signal, in terms of each node\'s earliest arrival time?',
    'Why does plain BFS, counting links, give wrong arrival times here?',
    'Among the nodes not yet settled, which one\'s arrival time can no longer improve?',
    'How do you find that node quickly when there are 10^5 of them?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Every node hears the signal at its shortest-path time from <code>k</code>, so the answer is the
    largest of those times. Delays are non-negative, so Dijkstra with a min-heap computes them.</p>
    <h4>Why it works</h4>
    <p>When the heap pops the node with the smallest tentative time, no other route can reach it sooner:
    any other route passes through a node with a time at least as large and only adds non-negative
    delays. So that time is final. Stale heap entries, whose time is larger than the node's current
    best, are skipped. A node that is never reached keeps an infinite time, and then the answer is
    <code>-1</code>.</p>
    <h4>Complexity</h4>
    <p>O((V + E) log V) time: each link can push one heap entry. O(V + E) space. The array version of
    Dijkstra is O(V^2) and Bellman-Ford O(V * E), both too slow at 10^5 nodes.</p>
    <h4>Pitfall</h4>
    <p>Plain BFS counts links, not time, and gives wrong arrival times. Return the maximum distance,
    not the sum, and remember links of weight <code>0</code> and parallel links between the same pair.</p>
    <h4>Brute force first</h4>
    <p>Bellman-Ford relaxes every link <code>n - 1</code> times; it is correct for non-negative and even
    negative delays, but it is O(V * E), about 2 * 10^10 at 10^5 nodes and 2 * 10^5 links. Dijkstra
    that scans an array for the closest unsettled node is O(V^2), about 10^10. The heap finds that node
    in O(log V) instead.</p>
    <h4>Trace</h4>
    <p>On <code>times = [[1,2,4],[1,3,1],[3,2,1],[2,4,2]]</code>, <code>n = 4</code>, <code>k = 1</code>
    (dist listed for nodes 1 to 4, <code>inf</code> for not reached):</p>
    <table class="trace" data-case="1">
      <thead><tr><th>pop [time, node]</th><th>relax</th><th>dist after</th><th>heap after</th></tr></thead>
      <tbody>
        <tr><td>[0,1]</td><td>2 at 4, 3 at 1</td><td>[0,4,1,inf]</td><td>[1,3], [4,2]</td></tr>
        <tr><td>[1,3]</td><td>2 at 2 (better than 4)</td><td>[0,2,1,inf]</td><td>[2,2], [4,2]</td></tr>
        <tr><td>[2,2]</td><td>4 at 4</td><td>[0,2,1,4]</td><td>[4,2], [4,4]</td></tr>
        <tr><td>[4,2]</td><td>stale: 4 &gt; dist 2, skip</td><td>[0,2,1,4]</td><td>[4,4]</td></tr>
        <tr><td>[4,4]</td><td>no links out</td><td>[0,2,1,4]</td><td>empty</td></tr>
      </tbody>
    </table>
    <p>Every node is reached; the largest time is <code>4</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>Some delays are negative: Dijkstra is no longer safe; use Bellman-Ford, O(V * E), which also
      detects a negative cycle.</li>
      <li>Report the route to the last node: store each node's predecessor when its time improves and
      walk back.</li>
      <li>The graph is dense (E near V^2): the array version, O(V^2), beats the heap.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>Recognising single-source shortest paths with non-negative weights, explaining why a popped node
    is final, and handling stale heap entries. Good answers also cover the unreachable case and why
    BFS by hop count fails.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'networkDelayTime',
    params: [
      { name: 'times', type: 'int[][]' },
      { name: 'n', type: 'int' },
      { name: 'k', type: 'int' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: three lines, times (JSON), n and k.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 3) return { ok: false, error: 'Enter three lines: times as a JSON array of [u, v, w], then n and k.' };
    let times;
    let n;
    let k;
    try {
      [times, n, k] = lines.map((l) => JSON.parse(l));
    } catch {
      return { ok: false, error: 'All three lines must be valid JSON.' };
    }
    if (!Number.isInteger(n) || n < 1 || n > MAX_N) return { ok: false, error: 'n must be an integer from 1 to 10^5.' };
    if (!Number.isInteger(k) || k < 1 || k > n) return { ok: false, error: 'k must be an integer from 1 to n.' };
    if (!Array.isArray(times) || times.length > MAX_E) return { ok: false, error: 'times must be an array of at most 2 * 10^5 links.' };
    for (const t of times) {
      if (!Array.isArray(t) || t.length !== 3 || !t.every(Number.isInteger)) return { ok: false, error: 'Each link must be three integers [u, v, w].' };
      if (t[0] < 1 || t[0] > n || t[1] < 1 || t[1] > n || t[0] === t[1]) return { ok: false, error: 'u and v must differ and be from 1 to n.' };
      if (t[2] < 0 || t[2] > MAX_W) return { ok: false, error: 'w must be from 0 to 10^4.' };
    }
    return { ok: true, args: [times, n, k] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1], args[2]),
  growth: {
    target: 'n log n',
    n: 'nodes (links = 3n)',
    sizes: [4000, 8000, 16000, 32000, 64000, 128000, 256000],
    // Every node is reachable from node 1 (each node has a link from an earlier one), so Dijkstra settles all n nodes.
    input: (n, seed) => {
      const rnd = mulberry32(seed);
      const times = [];
      for (let v = 2; v <= n; v++) times.push([randInt(rnd, 1, v - 1), v, randInt(rnd, 0, MAX_W)]);
      while (times.length < 3 * n) {
        const u = randInt(rnd, 1, n);
        const v = randInt(rnd, 1, n);
        if (u !== v) times.push([u, v, randInt(rnd, 0, MAX_W)]);
      }
      return [times, n, 1];
    },
  },
};

export default problem;
