/**
 * Problem: Edge Tree Check
 *
 * n nodes labeled 0..n-1 and an undirected edge list (no self loops, no duplicates). Return
 * whether the edges form exactly one tree. A graph on n nodes is a tree exactly when it has
 * n - 1 edges and no cycle (equivalently, n - 1 edges and connected). Union-find over the edges
 * finds a cycle the moment an edge joins two nodes already connected. O(n + E alpha(n)).
 *
 * Limits are raised from LeetCode's n <= 2000 and 5000 edges to 10^5 of each. That makes
 * "for each edge, search from one end for the other before adding it" (O(n * E)) time out on
 * a 10^5-node path given in order, and a recursive DFS overflow the stack on that path.
 */

import { mulberry32 } from '../../engine/rng.js';
import { edgeList } from '../../engine/growth-inputs.js';

const MAX_N = 100000;
const MAX_E = 100000;

/**
 * Reference: edge count first, then union-find with union by size and an iterative find.
 * @param {number} n
 * @param {number[][]} edges
 * @returns {boolean}
 */
export function reference(n, edges) {
  if (edges.length !== n - 1) return false;
  const parent = Array.from({ length: n }, (_, i) => i);
  const size = new Array(n).fill(1);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (const [a, b] of edges) {
    let ra = find(a);
    let rb = find(b);
    if (ra === rb) return false;
    if (size[ra] < size[rb]) [ra, rb] = [rb, ra];
    parent[rb] = ra;
    size[ra] += size[rb];
  }
  // n - 1 edges and no cycle: every edge merged two pieces, so one piece remains.
  return true;
}

/** Fisher-Yates shuffle with a seeded generator. */
function shuffle(arr, rnd) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** A random tree on n nodes, edges shuffled and each written in a random direction. */
function randomTree(seed, n) {
  return edgeList(n, n - 1, mulberry32(seed), { connected: true });
}

/** The path 0 - 1 - ... - n-1 in order: each new edge reaches a node not yet seen. */
function orderedPath(n) {
  const edges = [];
  for (let v = 1; v < n; v++) edges.push([v - 1, v]);
  return edges;
}

/** A star centred on a random node, shuffled, each edge in a random direction. */
function star(seed, n) {
  const rnd = mulberry32(seed);
  const centre = Math.floor(rnd() * n);
  const edges = [];
  for (let v = 0; v < n; v++) if (v !== centre) edges.push(rnd() < 0.5 ? [centre, v] : [v, centre]);
  return shuffle(edges, rnd);
}

/**
 * n - 1 edges but no tree: a path over nodes 0..n-2 whose last edge closes a triangle, and node
 * n-1 left alone. The edge count is right, and the cycle only shows at the very end.
 */
function lateCycleIsolated(n) {
  const edges = [];
  for (let v = 1; v < n - 1; v++) edges.push([v - 1, v]);
  edges.push([n - 4, n - 2]);
  return edges;
}

/**
 * n - 1 edges but no tree: a random tree with one edge removed (two pieces) and one random new
 * edge inside a piece (a cycle). Shuffled, so the cycle can close anywhere.
 */
function brokenTree(seed, n) {
  const rnd = mulberry32(seed);
  const edges = edgeList(n, n - 1, rnd, { connected: true });
  const removed = edges.pop();
  // Label the two pieces left after removing that edge.
  const adj = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const side = new Int8Array(n);
  side[removed[0]] = 1;
  const stack = [removed[0]];
  while (stack.length) for (const w of adj[stack.pop()]) if (!side[w]) (side[w] = 1), stack.push(w);
  const seen = new Set(edges.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b)));
  for (;;) {
    const a = Math.floor(rnd() * n);
    const b = Math.floor(rnd() * n);
    if (a !== b && side[a] === side[b] && !seen.has(Math.min(a, b) * n + Math.max(a, b))) {
      edges.push([a, b]);
      return shuffle(edges, rnd);
    }
  }
}

const visible = [
  { args: [5, [[0, 1], [0, 2], [0, 3], [1, 4]]], expected: true, note: 'Four edges, every node reached, no cycle.' },
  { args: [5, [[0, 1], [1, 2], [2, 3], [1, 3], [1, 4]]], expected: false, note: '1-2-3 is a cycle, and five edges are one too many.' },
  { args: [4, [[0, 1], [2, 3]]], expected: false, note: 'Two separate pieces: 0-1 and 2-3.' },
  { args: [4, [[2, 1], [3, 1], [0, 3]]], expected: true, note: 'The path 2-1-3-0.' },
  { args: [4, [[0, 1], [1, 2], [2, 0]]], expected: false, note: 'Three edges for four nodes, but 0-1-2 is a cycle and node 3 is cut off.' },
];

// Hidden tests: one node and no edges, n - 1 edges with a cycle and a cut-off piece, two nodes
// with no edge, a forest, a star plus one extra edge, a random tree, a 10^5-node path in order
// (O(n * E) search per edge, deep recursion), a 10^5-node star, n - 1 edges whose cycle closes
// last at 10^5, and a random broken tree at 10^5.
const hiddenArgs = [
  [1, []],
  [5, [[0, 1], [1, 2], [2, 0], [3, 4]]],
  [2, []],
  [6, [[0, 1], [2, 3], [4, 5]]],
  [7, [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [3, 5]]],
  [1000, randomTree(17, 1000)],
  [MAX_N, orderedPath(MAX_N)],
  [MAX_N, star(19, MAX_N)],
  [MAX_N, lateCycleIsolated(MAX_N)],
  [MAX_N, brokenTree(23, MAX_N)],
];

export const problem = {
  id: 'edge-tree-check',
  title: 'Edge Tree Check',
  difficulty: 'Medium',
  topics: ['graphs'],
  patterns: ['Union-Find', 'Cycle Detection'],
  timeLimitMs: 3000,
  argNames: ['n', 'edges'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>You have <code>n</code> nodes labeled <code>0</code> to <code>n - 1</code> and a list
    <code>edges</code>, where <code>edges[i] = [a, b]</code> is an undirected edge between
    <code>a</code> and <code>b</code>.</p>
    <p>Return <code>true</code> if these edges make the nodes into a single tree: every node can
    reach every other node, and there is no cycle. Otherwise return <code>false</code>.</p>
  `,
  constraints: [
    '1 <= n <= 10^5 (raised from LeetCode\'s 2000)',
    '0 <= edges.length <= 10^5 (raised from LeetCode\'s 5000)',
    '0 <= a, b < n and a != b',
    'No edge appears twice, in either direction',
    'Edges can form a 10^5-long path: recursion that deep fails in Python and browsers',
    'Target complexity: O(n + E) (searching before each edge, O(n * E), times out)',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `n = ${t.args[0]}, edges = ${JSON.stringify(t.args[1])}`,
    output: JSON.stringify(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'How many edges does a tree on n nodes have? What does that alone rule out?',
    'With exactly n - 1 edges, is it enough to check only one of "connected" and "no cycle"?',
    'If you add edges one at a time, how do you notice the edge that closes a cycle?',
    'How can you tell quickly whether two nodes are already connected as edges keep arriving?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>A tree on <code>n</code> nodes has exactly <code>n - 1</code> edges. Check that count first,
    then add the edges to a union-find. If an edge joins two nodes that are already connected, it
    closes a cycle: return <code>false</code>. If every edge merges two pieces, return
    <code>true</code>.</p>
    <h4>Why it works</h4>
    <p>Each edge that merges two pieces lowers the piece count by one. Starting from
    <code>n</code> pieces, <code>n - 1</code> merging edges leave exactly one piece, so the graph is
    connected. With no cycle and connected, it is a tree. Any edge that finds its ends already
    connected makes a cycle, so the answer is <code>false</code>.</p>
    <h4>Complexity</h4>
    <p>O(n + E alpha(n)) time with union by size and path halving, practically linear. O(n) space.
    A BFS from node 0 after the count check is also O(n + E).</p>
    <h4>Pitfall</h4>
    <p>Counting edges alone is not enough: three edges on four nodes can be a triangle plus a lone
    node. Checking connectivity alone is not enough either: extra edges keep a graph connected.
    And a recursive DFS or <code>find</code> on a 10^5-node path overflows the stack; stay
    iterative.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'validTree',
    params: [
      { name: 'n', type: 'int' },
      { name: 'edges', type: 'int[][]' },
    ],
    returns: 'bool',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: two lines, n, then edges as a JSON array of pairs.
   * @param {string} raw
   * @returns {{ ok: true, args: unknown[] } | { ok: false, error: string }}
   */
  parseCustomInput(raw) {
    const lines = raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 2) return { ok: false, error: 'Enter two lines: n, then edges as a JSON array of pairs.' };
    let n;
    let edges;
    try {
      n = JSON.parse(lines[0]);
      edges = JSON.parse(lines[1]);
    } catch {
      return { ok: false, error: 'Both lines must be valid JSON, for example 3 and [[0,1],[1,2]].' };
    }
    if (!Number.isInteger(n) || n < 1 || n > MAX_N) return { ok: false, error: 'n must be an integer from 1 to 10^5.' };
    if (!Array.isArray(edges) || edges.length > MAX_E) return { ok: false, error: 'edges must be an array of at most 10^5 pairs.' };
    const seen = new Set();
    for (const e of edges) {
      if (!Array.isArray(e) || e.length !== 2 || !e.every((v) => Number.isInteger(v) && v >= 0 && v < n) || e[0] === e[1]) {
        return { ok: false, error: 'Each edge must be [a, b] with 0 <= a, b < n and a != b.' };
      }
      const key = Math.min(e[0], e[1]) * n + Math.max(e[0], e[1]);
      if (seen.has(key)) return { ok: false, error: 'An edge must not appear twice, in either direction.' };
      seen.add(key);
    }
    return { ok: true, args: [n, edges] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),
  growth: {
    target: 'n',
    n: 'n = edges.length + 1',
    sizes: [2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000],
    // A random spanning tree: the count check passes and no edge closes a cycle, so every edge is processed.
    input: (n, seed) => [n, edgeList(n, n - 1, mulberry32(seed), { connected: true })],
  },
};

export default problem;
