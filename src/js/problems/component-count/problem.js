/**
 * Problem: Component Count
 *
 * How many connected pieces does an undirected graph fall into? Union-find with path halving and
 * union by size merges the endpoints of every edge; each successful merge removes one piece, so
 * the answer is n minus the merges: O(n + E) in practice, and no recursion, which matters because
 * a single path here can be 10^5 nodes long.
 *
 * Limits are raised from LeetCode's (2000 nodes, 5000 edges) to 10^5 each, so "quick find", which
 * relabels a whole component on every merge by scanning all n labels, is O(n * E) and times out.
 */

import { mulberry32 } from '../../engine/rng.js';
import { edgeList } from '../../engine/growth-inputs.js';

const MAX_N = 100000;
const MAX_E = 100000;

/**
 * Reference: union-find with path halving and union by size.
 * @param {number} n
 * @param {number[][]} edges
 * @returns {number}
 */
export function reference(n, edges) {
  const parent = new Int32Array(n);
  const size = new Int32Array(n).fill(1);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  let count = n;
  for (const [a, b] of edges) {
    let ra = find(a);
    let rb = find(b);
    if (ra === rb) continue;
    if (size[ra] < size[rb]) [ra, rb] = [rb, ra];
    parent[rb] = ra;
    size[ra] += size[rb];
    count--;
  }
  return count;
}

/** Fisher-Yates shuffle with a seeded generator. */
function shuffle(arr, rnd) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** One path through all n nodes in a random label order, edges shuffled and randomly flipped. */
function shuffledPath(seed, n) {
  const rnd = mulberry32(seed);
  const order = shuffle(Array.from({ length: n }, (_, i) => i), rnd);
  const edges = [];
  for (let i = 0; i + 1 < n; i++) edges.push(rnd() < 0.5 ? [order[i], order[i + 1]] : [order[i + 1], order[i]]);
  return [n, shuffle(edges, rnd)];
}

/**
 * The path 0-1-2-...-(n-2) listed in order, with node n - 1 left isolated: 2 components. Merging
 * in this order builds a 10^5-deep chain for a union-find that links without size or compression.
 */
function orderedPath(n) {
  const edges = [];
  for (let i = 0; i + 2 < n; i++) edges.push([i, i + 1]);
  return [n, edges];
}

/**
 * e random edges whose endpoints both fall in the same one of k hidden groups, duplicates allowed.
 * Few edges per group leave many pieces; many edges merge each group into one.
 */
function clustered(seed, n, e, k) {
  const rnd = mulberry32(seed);
  const order = shuffle(Array.from({ length: n }, (_, i) => i), rnd);
  // Group g owns order[g * n / k .. (g + 1) * n / k), so group sizes differ by at most one.
  const lo = (g) => Math.floor((g * n) / k);
  const edges = [];
  while (edges.length < e) {
    const g = Math.floor(rnd() * k);
    const span = lo(g + 1) - lo(g);
    if (span < 2) continue;
    const a = order[lo(g) + Math.floor(rnd() * span)];
    const b = order[lo(g) + Math.floor(rnd() * span)];
    if (a !== b) edges.push([a, b]);
  }
  return [n, edges];
}

/** n / 2 disjoint pairs, each edge listed twice (once flipped): n / 2 components, n / 2 merges. */
function doubledPairs(seed, n) {
  const rnd = mulberry32(seed);
  const order = shuffle(Array.from({ length: n }, (_, i) => i), rnd);
  const edges = [];
  for (let i = 0; i + 1 < n; i += 2) edges.push([order[i], order[i + 1]], [order[i + 1], order[i]]);
  return [n, shuffle(edges, rnd)];
}

const visible = [
  { args: [5, [[0, 1], [1, 2], [3, 4]]], expected: 2, note: 'Nodes 0, 1, 2 form one piece and 3, 4 another.' },
  { args: [5, [[0, 1], [1, 2], [2, 3], [3, 4]]], expected: 1, note: 'One path joins every node.' },
  { args: [4, []], expected: 4, note: 'With no edges, every node is its own piece.' },
  { args: [6, [[0, 1], [1, 2], [2, 0], [3, 4]]], expected: 3, note: 'A triangle, a pair, and node 5 on its own.' },
  { args: [3, [[0, 1], [1, 0], [0, 1]]], expected: 2, note: 'The same edge three times still joins only 0 and 1; node 2 stays alone.' },
];

// Hidden tests: one node, only isolated nodes, a cycle that adds no merge, duplicates in both
// directions, a seeded medium graph, a 10^5-node path in random order (too deep for a recursive
// DFS), the path in order plus an isolated node (deep chain for a union-find without size or
// compression), 5 * 10^4 doubled pairs (5 * 10^4 merges, so quick find scans 5 * 10^9 labels),
// and random and clustered graphs at 10^5 nodes and 10^5 edges.
const hiddenArgs = [
  [1, []],
  [7, []],
  [6, [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]]],
  [5, [[3, 1], [1, 3], [3, 1], [4, 0], [0, 4]]],
  clustered(5, 2000, 1500, 400),
  shuffledPath(7, MAX_N),
  orderedPath(MAX_N),
  doubledPairs(11, MAX_N),
  clustered(13, MAX_N, MAX_E, 1000),
  [MAX_N, edgeList(MAX_N, MAX_E, mulberry32(17))],
];

/** Shared by the parser: validates an edge list for n nodes. */
function checkEdges(edges, n) {
  if (!Array.isArray(edges) || edges.length > MAX_E) return 'edges must be an array of at most 10^5 pairs.';
  for (const p of edges) {
    if (!Array.isArray(p) || p.length !== 2 || !p.every((v) => Number.isInteger(v) && v >= 0 && v < n)) return 'Each edge must be [a, b] with 0 <= a, b < n.';
    if (p[0] === p[1]) return 'An edge must join two different nodes.';
  }
  return null;
}

export const problem = {
  id: 'component-count',
  title: 'Component Count',
  difficulty: 'Medium',
  topics: ['graphs'],
  patterns: ['Union-Find', 'Graph Traversal'],
  timeLimitMs: 3000,
  argNames: ['n', 'edges'],

  // Statement is trusted, author-written HTML. Never interpolate user input into it.
  statementHtml: `
    <p>A network has <code>n</code> nodes labeled <code>0</code> to <code>n - 1</code>. Each pair
    <code>[a, b]</code> in <code>edges</code> is an undirected link between nodes <code>a</code> and
    <code>b</code>.</p>
    <p>Two nodes are in the same component when a sequence of links leads from one to the other.
    Return the number of components. A node with no links is a component on its own.</p>
    <p>The same link may appear more than once, in either direction.</p>
    <p>Note: a single path can run through 10^5 nodes, deeper than a recursive search can safely go
    in Python or a browser.</p>
  `,
  constraints: [
    '1 <= n <= 10^5 (raised from LeetCode\'s 2000)',
    '0 <= edges.length <= 10^5 (raised from 5000)',
    'edges[i] = [a, b] with 0 <= a, b < n and a != b',
    'Duplicate edges are allowed, including [b, a] after [a, b]',
    'Target complexity: O(n + edges.length) time',
  ],
  examples: visible.slice(0, 3).map((t) => ({
    input: `n = ${t.args[0]}, edges = ${JSON.stringify(t.args[1])}`,
    output: String(t.expected),
    explanation: t.note,
  })),

  // Socratic hint ladder, consumed by the AI Mentor (scripted provider today).
  hints: [
    'Before reading any edge, how many components are there?',
    'When an edge joins two nodes, when does the count go down, and when does it stay the same?',
    'How could you tell quickly whether two nodes already belong to the same group?',
    'If every group had one representative node, what would merging two groups change?',
    'A path of 10^5 nodes can make a recursive walk, or a long chain of representatives, very deep. How do you keep both shallow?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Start with <code>n</code> components, one per node. Each edge that joins two different
    components merges them and lowers the count by one; an edge inside one component changes
    nothing. Union-find answers "same component?" and performs the merge.</p>
    <h4>Why it works</h4>
    <p>Every component keeps one root. <code>find</code> follows parent links to the root, and
    <code>union</code> points one root at the other. Two nodes are connected exactly when their
    roots match, so the count drops only on a real merge and ends at the number of components.
    Path halving and union by size keep the parent chains short.</p>
    <h4>Complexity</h4>
    <p>O(n + E * alpha(n)) time, which is linear in practice, and O(n) space for the parent and size
    arrays. An iterative DFS or BFS over an adjacency list is O(n + E) too, with O(n + E) space.</p>
    <h4>Pitfall</h4>
    <p>A recursive DFS goes as deep as the longest path, and a path here reaches 10^5 nodes, past
    the stack limit in Python and the browser. "Quick find", which relabels a whole component by
    scanning all <code>n</code> labels on every merge, is O(n * E) and times out. Isolated nodes
    still count, and duplicate edges must not lower the count twice.</p>
  `,

  // Neutral signature: starter code and harnesses for all 8 languages are generated from it.
  signature: {
    name: 'countComponents',
    params: [
      { name: 'n', type: 'int' },
      { name: 'edges', type: 'int[][]' },
    ],
    returns: 'int',
  },

  /** Exactly 5 visible tests (detailed feedback). */
  visibleTests: visible.map(({ args, expected }) => ({ args, expected })),

  /** Exactly 10 hidden tests (pass/fail only). Expected values come from the reference. */
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /**
   * Custom input: n on the first line, edges as JSON on the second.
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
      return { ok: false, error: 'Both lines must be valid JSON.' };
    }
    if (!Number.isInteger(n) || n < 1 || n > MAX_N) return { ok: false, error: 'n must be an integer from 1 to 10^5.' };
    const error = checkEdges(edges, n);
    if (error) return { ok: false, error };
    return { ok: true, args: [n, edges] };
  },

  /** Custom inputs have no author-provided answer, so the reference supplies it. */
  solveReference: (args) => reference(args[0], args[1]),
  growth: {
    target: 'n',
    n: 'n = edges.length',
    // Stops at 256000: random parent lookups leave the cache above that and the curve bends up.
    sizes: [2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000],
    // A sparse random graph with as many edges as nodes: many merges, a giant component and
    // scattered small ones, and every edge has to be read, so nothing ends early.
    input: (n, seed) => [n, edgeList(n, n, mulberry32(seed))],
  },
};

export default problem;
