import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import initSqlJs from 'sql.js';
import { GUIDED_TOPICS, GUIDE_SECTIONS, hasGuide, guideHash, inlineCode, proseRuns, guideProblems, patternSnippets, validateGuide } from '../src/js/data/guides.js';
import { TOPICS } from '../src/js/data/taxonomy.js';

// ci-deps: src/js/data/guides/*.json
const GUIDE_DIR = new URL('../src/js/data/guides/', import.meta.url);
const readGuide = (topic) => JSON.parse(readFileSync(new URL(`${topic}.json`, GUIDE_DIR), 'utf8'));
const PATH = JSON.parse(readFileSync(new URL('../src/js/data/essential-path.json', import.meta.url), 'utf8'));

/** A valid guide for a topic, built from its concepts: the shape validateGuide accepts. */
function sampleGuide(topicId) {
  const t = TOPICS.find((x) => x.id === topicId);
  const prose = (he) => ({
    summary: he ? 'תקציר עם `code`' : 'A summary with `code`',
    why: [he ? 'למה' : 'Why'],
    idea: [he ? 'רעיון' : 'Idea'],
    patterns: Object.fromEntries(t.concepts.map((c) => [c, { title: c, body: [he ? 'הסבר' : 'Body'] }])),
    recognise: he ? ['סימן', 'עוד סימן'] : ['Cue', 'Another cue'],
    mistakes: he ? ['טעות', 'עוד טעות'] : ['Slip', 'Another slip'],
  });
  return { topic: topicId, code: Object.fromEntries(t.concepts.map((c) => [c, { js: 'x;', py: 'x' }])), en: prose(false), he: prose(true) };
}

test('inlineCode: backticks become code spans; a lone backtick throws', () => {
  assert.deepEqual(inlineCode('Use `map.get(k)` then add'), [
    { text: 'Use ', code: false },
    { text: 'map.get(k)', code: true },
    { text: ' then add', code: false },
  ]);
  assert.deepEqual(inlineCode('`a`'), [{ text: 'a', code: true }]);
  assert.throws(() => inlineCode('a `b'), /unbalanced/);
  assert.throws(() => inlineCode(undefined), TypeError);
});

test('guide helpers: address, membership, sections end with the generated problem list', () => {
  assert.equal(guideHash('two-pointers'), '#/learn/two-pointers');
  assert.equal(hasGuide('arrays-hashing'), true);
  assert.equal(hasGuide('no-such-topic'), false);
  assert.equal(GUIDE_SECTIONS.at(-1).id, 'problems');
  for (const s of GUIDE_SECTIONS) assert.match(s.he, /[\u0590-\u05FF]/, s.id);
});

test('guideProblems: the topic problems from the essential path, in ladder order; none for an unknown topic', () => {
  const tier0 = PATH[0].topics.find((t) => t.id === 'arrays-hashing');
  assert.deepEqual(guideProblems(PATH, 'arrays-hashing'), tier0.problems);
  assert.deepEqual(guideProblems(PATH, 'nope'), []);
  assert.deepEqual(guideProblems(null, 'arrays-hashing'), []);
});

test('validateGuide: a sample passes; each kind of break is named', () => {
  assert.deepEqual(validateGuide(sampleGuide('two-pointers'), 'two-pointers'), []);
  const broken = (fn) => {
    const g = sampleGuide('two-pointers');
    fn(g);
    return validateGuide(g, 'two-pointers').join('\n');
  };
  assert.match(broken((g) => delete g.code['opposite-ends'].py), /opposite-ends: no py snippet/);
  assert.match(broken((g) => (g.code['opposite-ends'].sql = 'x')), /unexpected sql/);
  assert.match(broken((g) => delete g.he.patterns['sort-then-scan']), /he: patterns .* not the topic's concepts/);
  assert.match(broken((g) => (g.he.why = ['English only'])), /he\.why\[0\]: no Hebrew/);
  assert.match(broken((g) => (g.en.idea = ['a \u2014 b'])), /en\.idea\[0\]: an em or en dash/);
  assert.match(broken((g) => (g.en.mistakes = ['only one'])), /mistakes: needs at least 2/);
  assert.match(broken((g) => (g.en.summary = 'a `b')), /summary: unbalanced backtick/);
  assert.match(broken((g) => (g.topic = 'x')), /"topic" is "x"/);
  // Backticked code does not count as Hebrew.
  assert.match(broken((g) => (g.he.idea = ['`מערך`'])), /he\.idea\[0\]: no Hebrew/);
  assert.deepEqual(validateGuide({}, 'nope'), ['nope: not a taxonomy topic']);
  // SQL takes SQL snippets and a schema to run them on.
  const sql = sampleGuide('sql');
  for (const c of Object.keys(sql.code)) sql.code[c] = { sql: 'SELECT 1;' };
  assert.match(validateGuide(sql, 'sql').join(), /needs a "schema"/);
  sql.schema = 'CREATE TABLE t (a INTEGER);';
  assert.deepEqual(validateGuide(sql, 'sql'), []);
});

test('patternSnippets: in tab order, only the languages present', () => {
  const g = { code: { c: { py: 'p', js: 'j' } } };
  assert.deepEqual(patternSnippets(g, 'c').map((s) => s.lang), ['js', 'py']);
  assert.deepEqual(patternSnippets(g, 'missing'), []);
});

// The guides that ship. Waves add topics (docs/GAP_PLAN.md part 3); the list never shrinks.
test('guides: every listed topic has a valid file, and every file is listed', () => {
  assert.ok(GUIDED_TOPICS.length >= 3, 'the guided topics only grow');
  assert.equal(new Set(GUIDED_TOPICS).size, GUIDED_TOPICS.length);
  const files = readdirSync(GUIDE_DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort();
  assert.deepEqual(files, [...GUIDED_TOPICS].sort());
  for (const topic of GUIDED_TOPICS) {
    assert.ok(TOPICS.some((t) => t.id === topic), `${topic} is a taxonomy topic`);
    assert.deepEqual(validateGuide(readGuide(topic), topic), [], topic);
    assert.ok(guideProblems(PATH, topic).length > 0, `${topic} has problems on the path`);
  }
});

test('guides: every JavaScript snippet parses', () => {
  for (const topic of GUIDED_TOPICS) {
    for (const [concept, code] of Object.entries(readGuide(topic).code)) {
      if (code.js === undefined) continue;
      assert.doesNotThrow(() => new vm.Script(code.js, { filename: `${topic}/${concept}.js` }), `${topic}/${concept}`);
    }
  }
});

test('guides: every Python snippet compiles', (t) => {
  const snippets = GUIDED_TOPICS.flatMap((topic) => Object.entries(readGuide(topic).code).filter(([, c]) => c.py !== undefined).map(([concept, c]) => [`${topic}/${concept}`, c.py]));
  const probe = spawnSync('python3', ['--version']);
  if (probe.error) return t.skip('python3 is not installed');
  const checker = 'import ast, json, sys\nfor name, src in json.load(sys.stdin):\n    try:\n        ast.parse(src, filename=name)\n    except SyntaxError as e:\n        print(f"{name}: {e}")\n';
  const r = spawnSync('python3', ['-I', '-c', checker], { input: JSON.stringify(snippets), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), '', r.stdout);
});

test('guides: every SQL snippet runs on its schema (SQLite, as the site does)', async () => {
  const SQL = await initSqlJs();
  for (const topic of GUIDED_TOPICS) {
    const g = readGuide(topic);
    if (!g.schema) continue;
    for (const [concept, code] of Object.entries(g.code)) {
      const db = new SQL.Database();
      db.run(g.schema);
      assert.doesNotThrow(() => db.exec(code.sql), `${topic}/${concept}`);
      db.close();
    }
  }
});

// Parsing is not enough: each snippet must do what its comment says. One call per pattern and
// language, with the result the comment promises (PY_CHECKS below for Python).
const JS_CHECKS = {
  'arrays-hashing': {
    'frequency-count': ["JSON.stringify([...counts(['a', 'b', 'a'])])", '[["a",2],["b",1]]'],
    'hash-set-membership': ['firstRepeat([1, 2, 3, 2])', 2],
    'complement-lookup': ['JSON.stringify(pairWithSum([2, 7, 11, 15], 9))', '[0,1]'],
    'group-by-key': ["JSON.stringify(groupByLength(['a', 'bb', 'c']))", '[["a","c"],["bb"]]'],
    'two-way-mapping': ["[sameShape('egg', 'add'), sameShape('ab', 'xx'), sameShape('foo', 'bar')].join()", 'true,false,false'],
    'in-place-indexing': ['JSON.stringify(missingNumbers([4, 3, 2, 7, 8, 2, 3, 1]))', '[5,6]'],
    'string-processing': ["compress('aaab')", 'a3b1'],
    'array-simulation': ['JSON.stringify(rotateRight([1, 2, 3, 4, 5], 2))', '[4,5,1,2,3]'],
    'encode-decode': ["JSON.stringify(decode(encode(['a#b', '', '12#'])))", '["a#b","","12#"]'],
  },
  'math-basics': {
    'digit-manipulation': ['reverseDigits(1234)', 4321],
    'number-conversion': ['toBase(10, 2) + toBase(255, 16) + toBase(0, 2)', '1010ff0'],
    'big-number-arithmetic': ["addStrings('999', '1') + ',' + addStrings('0', '0')", '1000,0'],
    'closed-form': ['missingFromRange([3, 0, 1])', 2],
    'modular-arithmetic': ['productMod([1e9, 1e9])', Number(10n ** 18n % 1000000007n)],
    'gcd-lcm': ['gcd(12, 18) * 100 + lcm(4, 6)', 612],
    'prime-sieve': ['primesBelow(20).join()', '2,3,5,7,11,13,17,19'],
    'fast-power': ["powMod(2, 10, 1000) + ',' + powMod(3, 200, 1000000007)", `24,${Number(3n ** 200n % 1000000007n)}`],
    combinatorics: ["choose(5, 2) + ',' + choose(10, 3)", '10,120'],
    geometry: ["cross([0, 0], [1, 0], [0, 1]) + ',' + dist2([0, 0], [3, 4])", '1,25'],
    'game-theory': ['[1, 2, 3, 4, 5, 8].map(firstPlayerWins).join()', 'true,true,true,false,true,false'],
  },
  'two-pointers': {
    'opposite-ends': ['JSON.stringify([pairInSorted([1, 3, 4, 6, 9], 10), pairInSorted([1, 2], 10)])', '[[0,4],null]'],
    'same-direction': ['(() => { const a = [1, 1, 2, 3, 3]; return JSON.stringify(a.slice(0, dedupeSorted(a))); })()', '[1,2,3]'],
    'partition-in-place': ['JSON.stringify(evensFirst([3, 2, 5, 8, 6]))', '[2,8,6,3,5]'],
    'sort-then-scan': ['pairsBelow([4, 1, 3, 2], 6)', 4],
  },
  matrix: {
    'traversal-order': ['JSON.stringify(snake([[1, 2, 3], [4, 5, 6]]))', '[1,2,3,6,5,4]'],
    'in-place-transform': ['JSON.stringify(transpose([[1, 2, 3], [4, 5, 6], [7, 8, 9]]))', '[[1,4,7],[2,5,8],[3,6,9]]'],
    'in-place-marker': ['JSON.stringify(repeatedValues([[2, 1], [2, 4]]))', '[2]'],
    'grid-simulation': ['JSON.stringify(spreadOnce([[0, 0, 0], [0, 1, 0], [0, 0, 0]]))', '[[0,1,0],[1,1,1],[0,1,0]]'],
  },
  stack: {
    'matching-brackets': ["JSON.stringify(matchIndex('(()'))", '[-1,2,1]'],
    simulation: ["typed('ab#c##d') + '|' + typed('##a')", 'd|a'],
    'auxiliary-stack-design': ['(() => { const s = new StackQueue(); s.push(1); s.push(2); const a = s.pop(); s.push(3); return [a, s.pop(), s.pop()].join(); })()', '1,2,3'],
    'monotonic-stack': ['JSON.stringify(previousSmaller([3, 1, 4, 2, 5]))', '[-1,-1,1,1,2]'],
    'expression-evaluation': ["[evaluate('2+3*4'), evaluate('12*2+1'), evaluate('7')].join()", '14,25,7'],
  },
  'prefix-sum': {
    'prefix-1d': ['sum(1, 2) + sum(0, 3) * 100', 1205],
    'prefix-plus-hashmap': ['longestBalanced([0, 1, 1, 0, 1, 1])', 4],
    'prefix-2d': ['bestSquare([[1, 2, 0], [3, 4, 0], [0, 0, 9]], 2)', 13],
    'difference-array': ['mostLit(5, [[0, 2], [1, 3], [2, 2]])', 3],
  },
  'sorting-intervals': {
    'custom-comparator': ["lineUp([{ name: 'Noa', height: 170 }, { name: 'Ari', height: 180 }, { name: 'Dan', height: 170 }]).map((p) => p.name).join()", 'Ari,Dan,Noa'],
    'merge-intervals': ['coveredLength([[1, 4], [2, 3], [6, 8]])', 5],
    'sweep-line': ['[busiestMoment([[1, 5], [2, 6], [5, 7]]), busiestMoment([[1, 2], [2, 3]])].join()', '2,1'],
    'counting-bucket-sort': ['sortAges([30, 5, 30, 18]).join()', '5,18,30,30'],
  },
  'bit-manipulation': {
    'xor-tricks': ['singleNumber([4, 1, 2, 1, 2])', 4],
    'masks-and-shifts': ['[hasBit(5, 2), hasBit(5, 1), setBit(5, 1), clearBit(5, 0), toggleBit(5, 2)].join()', 'true,false,7,4,1'],
    'counting-bits': ["ones(11) + '|' + countBits(5).join()", '3|0,1,1,2,1,2'],
    'bitmask-subsets': ["subsets(['a', 'b', 'c']).map((s) => s.join('')).join()", ',a,b,ab,c,ac,bc,abc'],
  },
  recursion: {
    'base-and-step': ['JSON.stringify(flatten([1, [2, [3, 4]], 5]))', '[1,2,3,4,5]'],
    'divide-and-conquer': ['JSON.stringify([mergeSort([5, 2, 4, 1, 3]), mergeSort([]), mergeSort([2, 1, 2])])', '[[1,2,3,4,5],[],[1,2,2]]'],
    'memoization-intro': ['[ways(5), ways(50)].join()', '8,20365011074'],
  },
  'sliding-window': {
    'fixed-window': ['maxSumOfK([2, 1, 5, 1, 3, 2], 3)', 9],
    'variable-window': ['[shortestAtLeast([2, 3, 1, 2, 4, 3], 7), shortestAtLeast([1, 1], 5)].join()', '2,0'],
    'window-frequency-map': ["[longestKDistinct('eceba', 2), longestKDistinct('aa', 1), longestKDistinct('', 2)].join()", '3,2,0'],
    'monotonic-deque': ['JSON.stringify(windowMax([1, 3, -1, -3, 5, 3, 6, 7], 3))', '[3,3,5,5,6,7]'],
  },
  'binary-search': {
    'classic-search': ['[indexOf([1, 3, 5, 7, 9], 7), indexOf([1, 3, 5, 7, 9], 4), indexOf([], 1)].join()', '3,-1,-1'],
    'lower-upper-bound': ['[lowerBound([1, 2, 2, 2, 5], 2), lowerBound([1, 2, 2, 2, 5], 6), countOf([1, 2, 2, 2, 5], 2), countOf([1, 2, 2, 2, 5], 3)].join()', '1,5,3,0'],
    'peak-finding': ['[findPeak([1, 3, 5, 4, 2]), findPeak([1, 2]), findPeak([7])].join()', '2,1,0'],
    'rotated-array': ['[rotatedMin([4, 5, 6, 7, 0, 1, 2]), rotatedMin([1, 2, 3]), rotatedMin([2, 1])].join()', '0,1,1'],
    'search-on-answer': ['[smallestDivisor([1, 2, 5, 9], 6), smallestDivisor([2, 3], 5)].join()', '5,1'],
    'search-2d': ['[inMatrix([[1, 3, 5], [7, 9, 11]], 9), inMatrix([[1, 3, 5], [7, 9, 11]], 4), inMatrix([[1]], 1)].join()', 'true,false,true'],
  },
  'linked-list': {
    'dummy-node-traversal': ['JSON.stringify([values(removeAll(list(6, 1, 6, 2), 6)), values(removeAll(list(7, 7), 7))])', '[[1,2],[]]'],
    reversal: ['JSON.stringify([values(reverse(list(1, 2, 3))), values(reverse(null))])', '[[3,2,1],[]]'],
    'fast-slow-cycle': ['(() => { const h = list(1, 2, 3, 4); h.next.next.next.next = h.next; return [hasCycle(h), hasCycle(list(1, 2, 3)), hasCycle(null)].join(); })()', 'true,false,false'],
    'merge-lists': ['JSON.stringify([values(mergeSorted(list(1, 4, 6), list(2, 3, 7))), values(mergeSorted(null, list(1)))])', '[[1,2,3,4,6,7],[1]]'],
    'list-restructuring': ['JSON.stringify([values(oddEven(list(1, 2, 3, 4, 5))), values(oddEven(list(1, 2)))])', '[[1,3,5,2,4],[1,2]]'],
    'deep-copy': ['(() => { const a = { val: 1, next: null, random: null }; const b = { val: 2, next: null, random: null }; a.next = b; a.random = b; b.random = b; const c = copyRandom(a); return [c !== a, c.val, c.next.val, c.random === c.next, c.next.random === c.next, copyRandom(null)].join(); })()', 'true,1,2,true,true,'],
    'cache-design': ['(() => { const c = new LRUCache(2); c.put(1, 1); c.put(2, 2); const r = [c.get(1)]; c.put(3, 3); r.push(c.get(2)); c.put(4, 4); r.push(c.get(1), c.get(3), c.get(4)); c.put(3, 30); r.push(c.get(3)); return r.join(); })()', '1,-1,-1,3,4,30'],
  },
  greedy: {
    'local-choice': ['[profit([7, 1, 5, 3, 6, 4]), profit([5, 4, 3])].join()', '7,0'],
    'greedy-construction': ["[smallestAfterRemoving('1432219', 3), smallestAfterRemoving('10200', 1), smallestAfterRemoving('10', 2), smallestAfterRemoving('12345', 2)].join()", '1219,200,0,123'],
    'exchange-argument': ['[totalWait([3, 1, 2]), totalWait([])].join()', '4,0'],
    'interval-scheduling': ['[maxMeetings([[1, 3], [2, 4], [3, 5], [6, 7]]), maxMeetings([[1, 10], [2, 3], [4, 5]])].join()', '3,2'],
    'reach-extension': ['[minJumps([2, 3, 1, 1, 4]), minJumps([3, 2, 1, 0, 4]), minJumps([0])].join()', '2,-1,0'],
  },
  trees: {
    'dfs-traversal': ['JSON.stringify([inorder(node(4, node(2, node(1), node(3)), node(6))), inorder(null)])', '[[1,2,3,4,6],[]]'],
    'bfs-level-order': ['JSON.stringify([levels(node(4, node(2, node(1), node(3)), node(6))), levels(null)])', '[[[4],[2,6],[1,3]],[]]'],
    'bst-properties': ['[isValidBST(node(5, node(1), node(7, node(3), node(8)))), isValidBST(node(4, node(2, node(1), node(3)), node(6))), isValidBST(node(2, node(2))), isValidBST(null)].join()', 'false,true,false,true'],
    'path-problems': ['JSON.stringify(pathsWithSum(node(5, node(4, node(11, node(7), node(2))), node(8, node(13), node(4, node(5), node(1)))), 22))', '[[5,4,11,2],[5,8,4,5]]'],
    'tree-dp': ['[maxPathSum(node(-10, node(9), node(20, node(15), node(7)))), maxPathSum(node(-3)), maxPathSum(node(2, node(-1), node(3)))].join()', '42,-3,5'],
    'construct-serialize': ["(() => { const t = node(1, node(2), node(3, node(4))); const s = serialize(t); return [s, serialize(deserialize(s)) === s, serialize(null), serialize(deserialize('#'))].join('|'); })()", '1,2,#,#,3,4,#,#,#|true|#|#'],
  },
  backtracking: {
    subsets: ["subsets([1, 2, 3]).map((s) => s.join('')).join()", ',1,12,123,13,2,23,3'],
    permutations: ["permutations([1, 2, 3]).map((p) => p.join('')).join()", '123,132,213,231,312,321'],
    'combinations-with-pruning': ['JSON.stringify([combinationSum([2, 3, 6, 7], 7), combinationSum([2], 1)])', '[[[2,2,3],[7]],[]]'],
    'constraint-search': ['[queens(1), queens(4), queens(6), queens(8)].join()', '1,2,4,92'],
  },
  'dp-1d': {
    'linear-recurrence': ['[minCostClimb([10, 15, 20]), minCostClimb([1, 100, 1, 1, 1, 100, 1, 1, 100, 1])].join()', '15,6'],
    'take-or-skip': ['[rob([2, 7, 9, 3, 1]), rob([2, 1, 1, 2]), rob([])].join()', '12,4,0'],
    'subarray-dp': ['[maxSubarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]), maxSubarray([-3, -1, -2])].join()', '6,-1'],
    'longest-increasing': ['[lisLength([10, 9, 2, 5, 3, 7, 101, 18]), lisLength([7, 7, 7]), lisLength([])].join()', '4,1,0'],
    'knapsack-1d': ['[bestValue([1, 3, 4], [15, 20, 30], 4), bestValue([5], [10], 4)].join()', '35,0'],
    'counting-dp': ["['226', '06', '11106', '10', '0'].map(decodeWays).join()", '3,0,2,1,0'],
  },
  design: {
    'hash-structure-design': ['(() => { const m = new IntHashMap(7); m.put(1, 10); m.put(8, 80); m.put(1, 11); const r = [m.get(1), m.get(8), m.get(15)]; m.remove(1); r.push(m.get(1), m.get(8)); m.remove(99); return r.join(); })()', '11,80,-1,-1,80'],
    'iterator-design': ['(() => { const it = new FlatIterator([[1, 1], 2, [], [1, [3]], [[]]]); const out = []; while (it.hasNext()) out.push(it.next()); return [out.join(), it.hasNext()].join("|"); })()', '1,1,2,1,3|false'],
    'data-stream': ['(() => { const m = new MovingAverage(3); return [1, 10, 3, 5].map((v) => m.next(v).toFixed(2)).join(); })()', '1.00,5.50,4.67,6.00'],
    'randomized-set': ['(() => { const s = new RandomizedSet(); const r = [s.insert(1), s.remove(2), s.insert(2), s.insert(2), s.remove(1), s.getRandom(), s.remove(2), s.insert(3), s.getRandom()]; return r.join(); })()', 'true,false,true,false,true,2,true,true,3'],
    'time-keyed-store': ["(() => { const t = new TimeMap(); t.set('a', 'x', 1); t.set('a', 'y', 4); return [t.get('a', 0), t.get('a', 1), t.get('a', 3), t.get('a', 4), t.get('a', 9), t.get('b', 1)].join('|'); })()", '|x|x|y|y|'],
    'composite-design': ['(() => { const f = new FreqStack(); [5, 7, 5, 7, 4, 5].forEach((v) => f.push(v)); return [f.pop(), f.pop(), f.pop(), f.pop()].join(); })()', '5,7,5,4'],
  },
  'strings-advanced': {
    'expand-around-center': ["['babad', 'cbbd', 'a', 'forgeeksskeegfor'].map(longestPalindrome).join()", 'bab,bb,a,geeksskeeg'],
    'prefix-function': ["JSON.stringify([findAll('abababa', 'aba'), findAll('aaaa', 'aa'), findAll('abc', 'd')])", '[[0,2,4],[0,1,2],[]]'],
    'rolling-hash': ["[hasRepeat('banana', 3), hasRepeat('banana', 4), hasRepeat('abcd', 2), hasRepeat('aa', 1)].join()", 'true,false,false,true'],
    'z-function': ["JSON.stringify([zArray('aabxaab'), zArray('aaaaa')])", '[[0,1,0,0,3,1,0],[0,4,3,2,1]]'],
  },
  heap: {
    'top-k': ['[kthLargest([3, 2, 1, 5, 6, 4], 2), kthLargest([3, 2, 3, 1, 2, 4, 5, 5, 6], 4), kthLargest([7], 1)].join()', '5,4,7'],
    'k-way-merge': ['JSON.stringify([mergeSorted([[1, 4, 7], [2, 5], [], [0, 9]]), mergeSorted([]), mergeSorted([[], []])])', '[[0,1,2,4,5,7,9],[],[]]'],
    'greedy-with-heap': ["['aab', 'aaab', 'a', 'aaabbc', ''].map(rearrange).join('|')", 'aba||a|ababac|'],
    'two-heaps': ['(() => { const f = new MedianFinder(); const r = []; for (const x of [5, 1, 9, 3, 3, 8]) { f.add(x); r.push(f.median()); } return r.join(); })()', '5,3,5,4,3,4'],
    scheduling: ["[leastTime(['A', 'A', 'A', 'B', 'B', 'B'], 2), leastTime(['A', 'A', 'A', 'B', 'B', 'B'], 0), leastTime(['A', 'A', 'A', 'A', 'B', 'C', 'D', 'E', 'F', 'G'], 2), leastTime(['A'], 5)].join()", '8,6,10,1'],
  },
  tries: {
    'insert-search': ["(() => { const tr = new Trie(); tr.insert('apple'); tr.insert('app'); const r = [tr.search('app'), tr.search('ap'), tr.startsWith('ap'), tr.startsWith('b'), tr.search('apple'), tr.search('apples'), tr.startsWith('')]; return r.join(); })()", 'true,false,true,false,true,false,true'],
    'prefix-counting': ["(() => { const p = new PrefixCounter(); ['flower', 'flow', 'flight'].forEach((w) => p.insert(w)); const q = new PrefixCounter(); ['dog', 'racecar'].forEach((w) => q.insert(w)); const e = new PrefixCounter(); ['ab', 'abc'].forEach((w) => e.insert(w)); return [p.countPrefix('flo'), p.countPrefix('fl'), p.countPrefix('x'), p.countPrefix(''), p.sharedPrefix(), q.sharedPrefix(), e.sharedPrefix()].join('|'); })()", '2|3|0|3|fl||ab'],
    'trie-guided-search': ["JSON.stringify([findWords([['o', 'a', 'a', 'n'], ['e', 't', 'a', 'e'], ['i', 'h', 'k', 'r'], ['i', 'f', 'l', 'v']], ['oath', 'pea', 'eat', 'rain']), findWords([['a', 'b'], ['c', 'd']], ['abcb', 'abdc', 'ab', 'ab']), findWords([['a']], ['a', 'aa'])])", '[["eat","oath"],["ab","abdc"],["a"]]'],
  },
  graphs: {
    'grid-traversal': ["[countIslands(['1100', '1100', '0010', '0001']), countIslands(['111', '010', '111']), countIslands(['000']), countIslands(['101', '010', '101'])].join()", '3,1,0,5'],
    'adjacency-traversal': ['(() => { const e = [[0, 1], [1, 2], [0, 3], [3, 2], [4, 5]]; return [shortestPath(6, e, 0, 2), shortestPath(6, e, 0, 5), shortestPath(6, e, 3, 3), shortestPath(6, e, 5, 4)].join(); })()', '2,-1,0,1'],
    'implicit-graph-bfs': ["[openLock(['0201', '0101', '0102', '1212', '2002'], '0202'), openLock(['8888'], '0009'), openLock(['8887', '8889', '8878', '8898', '8788', '8988', '7888', '9888'], '8888'), openLock(['0000'], '8888'), openLock([], '0000')].join()", '6,1,-1,-1,0'],
    'cycle-detection': ['[hasCycle(3, [[0, 1], [1, 2]]), hasCycle(3, [[0, 1], [1, 2], [2, 0]]), hasCycle(4, [[0, 1], [0, 2], [1, 3], [2, 3]]), hasCycle(1, [[0, 0]]), hasCycle(2, [])].join()', 'false,true,false,true,false'],
    'topological-sort': ['JSON.stringify([topoOrder(4, [[1, 0], [2, 0], [3, 1], [3, 2]]), topoOrder(2, [[0, 1], [1, 0]]), topoOrder(3, [])])', '[[3,1,2,0],[],[0,1,2]]'],
    bipartite: ['[isBipartite([[1, 3], [0, 2], [1, 3], [0, 2]]), isBipartite([[1, 2], [0, 2], [0, 1]]), isBipartite([[], [2], [1], [4, 5], [3, 5], [3, 4]]), isBipartite([[]])].join()', 'true,false,false,true'],
  },
  'dp-2d': {
    'grid-paths': ['[minPathSum([[1, 3, 1], [1, 5, 1], [4, 2, 1]]), minPathSum([[1, 2, 3], [4, 5, 6]]), minPathSum([[7]])].join()', '7,12,7'],
    'two-sequences': ["[editDistance('horse', 'ros'), editDistance('intention', 'execution'), editDistance('', 'abc'), editDistance('abc', ''), editDistance('same', 'same')].join()", '3,5,3,3,0'],
    'knapsack-2d': ['[countWays([1, 2, 5], 5), countWays([2], 3), countWays([10], 10), countWays([3, 5], 0)].join()', '4,0,1,1'],
    'interval-dp': ['[maxCoins([3, 1, 5, 8]), maxCoins([1, 5]), maxCoins([]), maxCoins([7])].join()', '167,10,0,7'],
    'state-machine': ['[maxProfit([1, 2, 3, 0, 2]), maxProfit([1]), maxProfit([5, 4, 3]), maxProfit([1, 4, 2]), maxProfit([])].join()', '3,0,0,3,0'],
  },
  'union-find': {
    connectivity: ['[countGroups(5, [[0, 1], [1, 2], [3, 4]]), countGroups(3, []), countGroups(1, []), countGroups(4, [[0, 1], [1, 0], [2, 3], [0, 3]])].join()', '2,3,1,1'],
    'union-by-rank': ['JSON.stringify([extraEdge([[1, 2], [1, 3], [2, 3]]), extraEdge([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]])])', '[[2,3],[1,4]]'],
    'offline-queries': ['JSON.stringify([limitedPaths(3, [[0, 1, 2], [1, 2, 4], [2, 0, 8], [1, 0, 16]], [[0, 1, 2], [0, 2, 5]]), limitedPaths(5, [[0, 1, 10], [1, 2, 5], [2, 3, 9], [3, 4, 13]], [[0, 4, 14], [1, 4, 13]]), limitedPaths(2, [], [[0, 1, 5], [1, 1, 1]])])', '[[false,true],[true,false],[false,true]]'],
  },
  'advanced-graphs': {
    dijkstra: ["[shortestTimes(4, [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1]], 0), shortestTimes(3, [[0, 1, 5]], 0), shortestTimes(2, [[0, 1, 7], [0, 1, 2], [1, 0, 0]], 1)].map((d) => d.map((x) => (x === Infinity ? -1 : x)).join()).join('|')", '0,3,1,4|0,5,-1|0,0'],
    'bounded-hops-shortest-path': ['(() => { const f = [[0, 1, 100], [1, 2, 100], [0, 2, 500]]; return [cheapestWithin(3, f, 0, 2, 1), cheapestWithin(3, f, 0, 2, 0), cheapestWithin(3, [[0, 1, 100]], 0, 2, 5), cheapestWithin(4, [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]], 0, 3, 1)].join(); })()', '200,500,-1,700'],
    'minimum-spanning-tree': ['[connectCost([[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]]), connectCost([[3, 12], [-2, 5], [-4, 1]]), connectCost([[0, 0]])].join()', '20,18,0'],
    'dag-dp': ['[finishTime(3, [[0, 2], [1, 2]], [3, 2, 5]), finishTime(5, [[0, 4], [1, 4], [2, 4], [2, 3], [3, 4]], [1, 2, 3, 4, 5]), finishTime(2, [], [4, 1])].join()', '8,12,4'],
    'zero-one-bfs': ['[fewestRemovals([[0, 1, 1], [1, 1, 0], [1, 1, 0]]), fewestRemovals([[0, 1, 0, 0, 0], [0, 1, 0, 1, 0], [0, 0, 0, 1, 0]]), fewestRemovals([[0]]), fewestRemovals([[0, 1], [1, 0]])].join()', '2,0,0,1'],
    'eulerian-path': ["[itinerary([['JFK', 'SFO'], ['JFK', 'ATL'], ['SFO', 'ATL'], ['ATL', 'JFK'], ['ATL', 'SFO']]), itinerary([['MUC', 'LHR'], ['JFK', 'MUC'], ['SFO', 'SJC'], ['LHR', 'SFO']]), itinerary([['JFK', 'KUL'], ['JFK', 'NRT'], ['NRT', 'JFK']])].map((r) => r.join(' ')).join('|')", 'JFK ATL JFK SFO ATL SFO|JFK MUC LHR SFO SJC|JFK NRT JFK KUL'],
  },
  'range-queries': {
    'fenwick-tree': ['(() => { const f = new Fenwick(5); [1, 2, 3, 4, 5].forEach((v, i) => f.add(i, v)); f.add(2, 10); return [f.range(0, 4), f.range(2, 2), f.range(1, 3), f.prefix(0), countInversions([3, 1, 2, 5, 4]), countInversions([]), countInversions([2, 2, 1]), countInversions([5, 4, 3, 2, 1])].join(); })()', '25,13,19,0,3,0,2,10'],
    'segment-tree': ['(() => { const t = new MinTree([5, 2, 8, 6, 3, 7]); const r = [t.min(2, 4), t.min(0, 5), t.min(0, 0)]; t.set(4, 9); t.set(1, 4); r.push(t.min(2, 4), t.min(0, 5), t.min(5, 5), new MinTree([7]).min(0, 0)); return r.join(); })()', '3,2,5,6,4,7,7'],
  },
};

// The same promises in Python: [expression, expected result as JSON]. Tuples compare as lists.
const PY_CHECKS = {
  'arrays-hashing': {
    'frequency-count': ["counts(['a', 'b', 'a'])", '{"a": 2, "b": 1}'],
    'hash-set-membership': ['first_repeat([1, 2, 3, 2])', '2'],
    'complement-lookup': ['pair_with_sum([2, 7, 11, 15], 9)', '[0, 1]'],
    'group-by-key': ["group_by_length(['a', 'bb', 'c'])", '[["a", "c"], ["bb"]]'],
    'two-way-mapping': ["[same_shape('egg', 'add'), same_shape('ab', 'xx'), same_shape('foo', 'bar')]", '[true, false, false]'],
    'in-place-indexing': ['missing_numbers([4, 3, 2, 7, 8, 2, 3, 1])', '[5, 6]'],
    'string-processing': ["compress('aaab')", '"a3b1"'],
    'array-simulation': ['rotate_right([1, 2, 3, 4, 5], 2)', '[4, 5, 1, 2, 3]'],
    'encode-decode': ["decode(encode(['a#b', '', '12#']))", '["a#b", "", "12#"]'],
  },
  'math-basics': {
    'digit-manipulation': ['reverse_digits(1234)', '4321'],
    'number-conversion': ['to_base(10, 2) + to_base(255, 16) + to_base(0, 2)', '"1010ff0"'],
    'big-number-arithmetic': ["[add_strings('999', '1'), add_strings('0', '0')]", '["1000", "0"]'],
    'closed-form': ['missing_from_range([3, 0, 1])', '2'],
    'modular-arithmetic': ['product_mod([10**9, 10**9])', String(10n ** 18n % 1000000007n)],
    'gcd-lcm': ['[gcd(12, 18), lcm(4, 6)]', '[6, 12]'],
    'prime-sieve': ['primes_below(20)', '[2, 3, 5, 7, 11, 13, 17, 19]'],
    'fast-power': ['[pow_mod(2, 10, 1000), pow_mod(3, 200, 1000000007)]', `[24, ${3n ** 200n % 1000000007n}]`],
    combinatorics: ['[choose(5, 2), choose(10, 3)]', '[10, 120]'],
    geometry: ['[cross((0, 0), (1, 0), (0, 1)), dist2((0, 0), (3, 4))]', '[1, 25]'],
    'game-theory': ['[first_player_wins(n) for n in (1, 2, 3, 4, 5, 8)]', '[true, true, true, false, true, false]'],
  },
  'two-pointers': {
    'opposite-ends': ['[pair_in_sorted([1, 3, 4, 6, 9], 10), pair_in_sorted([1, 2], 10)]', '[[0, 4], null]'],
    'same-direction': ['(lambda a: a[:dedupe_sorted(a)])([1, 1, 2, 3, 3])', '[1, 2, 3]'],
    'partition-in-place': ['evens_first([3, 2, 5, 8, 6])', '[2, 8, 6, 3, 5]'],
    'sort-then-scan': ['pairs_below([4, 1, 3, 2], 6)', '4'],
  },
  matrix: {
    'traversal-order': ['snake([[1, 2, 3], [4, 5, 6]])', '[1, 2, 3, 6, 5, 4]'],
    'in-place-transform': ['transpose([[1, 2, 3], [4, 5, 6], [7, 8, 9]])', '[[1, 4, 7], [2, 5, 8], [3, 6, 9]]'],
    'in-place-marker': ['repeated_values([[2, 1], [2, 4]])', '[2]'],
    'grid-simulation': ['spread_once([[0, 0, 0], [0, 1, 0], [0, 0, 0]])', '[[0, 1, 0], [1, 1, 1], [0, 1, 0]]'],
  },
  stack: {
    'matching-brackets': ["match_index('(()')", '[-1, 2, 1]'],
    simulation: ["[typed('ab#c##d'), typed('##a')]", '["d", "a"]'],
    'auxiliary-stack-design': ['(lambda r: [r[2], r[4], r[5]])((lambda s: [s.push(1), s.push(2), s.pop(), s.push(3), s.pop(), s.pop()])(StackQueue()))', '[1, 2, 3]'],
    'monotonic-stack': ['previous_smaller([3, 1, 4, 2, 5])', '[-1, -1, 1, 1, 2]'],
    'expression-evaluation': ["[evaluate('2+3*4'), evaluate('12*2+1'), evaluate('7')]", '[14, 25, 7]'],
  },
  'prefix-sum': {
    'prefix-1d': ['(lambda f: [f(1, 2), f(0, 3)])(range_sums([2, 4, 1, 5]))', '[5, 12]'],
    'prefix-plus-hashmap': ['longest_balanced([0, 1, 1, 0, 1, 1])', '4'],
    'prefix-2d': ['best_square([[1, 2, 0], [3, 4, 0], [0, 0, 9]], 2)', '13'],
    'difference-array': ['most_lit(5, [[0, 2], [1, 3], [2, 2]])', '3'],
  },
  'sorting-intervals': {
    'custom-comparator': ["[p['name'] for p in line_up([{'name': 'Noa', 'height': 170}, {'name': 'Ari', 'height': 180}, {'name': 'Dan', 'height': 170}])]", '["Ari", "Dan", "Noa"]'],
    'merge-intervals': ['covered_length([[1, 4], [2, 3], [6, 8]])', '5'],
    'sweep-line': ['[busiest_moment([[1, 5], [2, 6], [5, 7]]), busiest_moment([[1, 2], [2, 3]])]', '[2, 1]'],
    'counting-bucket-sort': ['sort_ages([30, 5, 30, 18])', '[5, 18, 30, 30]'],
  },
  'bit-manipulation': {
    'xor-tricks': ['single_number([4, 1, 2, 1, 2])', '4'],
    'masks-and-shifts': ['[has_bit(5, 2), has_bit(5, 1), set_bit(5, 1), clear_bit(5, 0), toggle_bit(5, 2)]', '[true, false, 7, 4, 1]'],
    'counting-bits': ['[ones(11), count_bits(5)]', '[3, [0, 1, 1, 2, 1, 2]]'],
    'bitmask-subsets': ["[''.join(s) for s in subsets(['a', 'b', 'c'])]", '["", "a", "b", "ab", "c", "ac", "bc", "abc"]'],
  },
  recursion: {
    'base-and-step': ['flatten([1, [2, [3, 4]], 5])', '[1, 2, 3, 4, 5]'],
    'divide-and-conquer': ['[merge_sort([5, 2, 4, 1, 3]), merge_sort([]), merge_sort([2, 1, 2])]', '[[1, 2, 3, 4, 5], [], [1, 2, 2]]'],
    'memoization-intro': ['[ways(5), ways(50)]', '[8, 20365011074]'],
  },
  'sliding-window': {
    'fixed-window': ['max_sum_of_k([2, 1, 5, 1, 3, 2], 3)', '9'],
    'variable-window': ['[shortest_at_least([2, 3, 1, 2, 4, 3], 7), shortest_at_least([1, 1], 5)]', '[2, 0]'],
    'window-frequency-map': ["[longest_k_distinct('eceba', 2), longest_k_distinct('aa', 1), longest_k_distinct('', 2)]", '[3, 2, 0]'],
    'monotonic-deque': ['window_max([1, 3, -1, -3, 5, 3, 6, 7], 3)', '[3, 3, 5, 5, 6, 7]'],
  },
  'binary-search': {
    'classic-search': ['[index_of([1, 3, 5, 7, 9], 7), index_of([1, 3, 5, 7, 9], 4), index_of([], 1)]', '[3, -1, -1]'],
    'lower-upper-bound': ['[lower_bound([1, 2, 2, 2, 5], 2), lower_bound([1, 2, 2, 2, 5], 6), count_of([1, 2, 2, 2, 5], 2), count_of([1, 2, 2, 2, 5], 3)]', '[1, 5, 3, 0]'],
    'peak-finding': ['[find_peak([1, 3, 5, 4, 2]), find_peak([1, 2]), find_peak([7])]', '[2, 1, 0]'],
    'rotated-array': ['[rotated_min([4, 5, 6, 7, 0, 1, 2]), rotated_min([1, 2, 3]), rotated_min([2, 1])]', '[0, 1, 1]'],
    'search-on-answer': ['[smallest_divisor([1, 2, 5, 9], 6), smallest_divisor([2, 3], 5)]', '[5, 1]'],
    'search-2d': ['[in_matrix([[1, 3, 5], [7, 9, 11]], 9), in_matrix([[1, 3, 5], [7, 9, 11]], 4), in_matrix([[1]], 1)]', '[true, false, true]'],
  },
  'linked-list': {
    'dummy-node-traversal': ['[values(remove_all(build([6, 1, 6, 2]), 6)), values(remove_all(build([7, 7]), 7))]', '[[1, 2], []]'],
    reversal: ['[values(reverse(build([1, 2, 3]))), values(reverse(None))]', '[[3, 2, 1], []]'],
    'fast-slow-cycle': ['(h := build([1, 2, 3, 4]), setattr(h.next.next.next, "next", h.next), [has_cycle(h), has_cycle(build([1, 2, 3])), has_cycle(None)])[-1]', '[true, false, false]'],
    'merge-lists': ['[values(merge_sorted(build([1, 4, 6]), build([2, 3, 7]))), values(merge_sorted(None, build([1])))]', '[[1, 2, 3, 4, 6, 7], [1]]'],
    'list-restructuring': ['[values(odd_even(build([1, 2, 3, 4, 5]))), values(odd_even(build([1, 2])))]', '[[1, 3, 5, 2, 4], [1, 2]]'],
    'deep-copy': ['(a := Node(1), b := Node(2), setattr(a, "next", b), setattr(a, "random", b), setattr(b, "random", b), c := copy_random(a), [c is not a, c.val, c.next.val, c.random is c.next, c.next.random is c.next, copy_random(None)])[-1]', '[true, 1, 2, true, true, null]'],
    'cache-design': ['(c := LRUCache(2), c.put(1, 1), c.put(2, 2), g1 := c.get(1), c.put(3, 3), g2 := c.get(2), c.put(4, 4), r := [g1, g2, c.get(1), c.get(3), c.get(4)], c.put(3, 30), r + [c.get(3)])[-1]', '[1, -1, -1, 3, 4, 30]'],
  },
  greedy: {
    'local-choice': ['[profit([7, 1, 5, 3, 6, 4]), profit([5, 4, 3])]', '[7, 0]'],
    'greedy-construction': ["[smallest_after_removing('1432219', 3), smallest_after_removing('10200', 1), smallest_after_removing('10', 2), smallest_after_removing('12345', 2)]", '["1219", "200", "0", "123"]'],
    'exchange-argument': ['[total_wait([3, 1, 2]), total_wait([])]', '[4, 0]'],
    'interval-scheduling': ['[max_meetings([[1, 3], [2, 4], [3, 5], [6, 7]]), max_meetings([[1, 10], [2, 3], [4, 5]])]', '[3, 2]'],
    'reach-extension': ['[min_jumps([2, 3, 1, 1, 4]), min_jumps([3, 2, 1, 0, 4]), min_jumps([0])]', '[2, -1, 0]'],
  },
  trees: {
    'dfs-traversal': ['[inorder(TreeNode(4, TreeNode(2, TreeNode(1), TreeNode(3)), TreeNode(6))), inorder(None)]', '[[1, 2, 3, 4, 6], []]'],
    'bfs-level-order': ['[levels(TreeNode(4, TreeNode(2, TreeNode(1), TreeNode(3)), TreeNode(6))), levels(None)]', '[[[4], [2, 6], [1, 3]], []]'],
    'bst-properties': ['[is_valid_bst(TreeNode(5, TreeNode(1), TreeNode(7, TreeNode(3), TreeNode(8)))), is_valid_bst(TreeNode(4, TreeNode(2, TreeNode(1), TreeNode(3)), TreeNode(6))), is_valid_bst(TreeNode(2, TreeNode(2))), is_valid_bst(None)]', '[false, true, false, true]'],
    'path-problems': ['paths_with_sum(TreeNode(5, TreeNode(4, TreeNode(11, TreeNode(7), TreeNode(2))), TreeNode(8, TreeNode(13), TreeNode(4, TreeNode(5), TreeNode(1)))), 22)', '[[5, 4, 11, 2], [5, 8, 4, 5]]'],
    'tree-dp': ['[max_path_sum(TreeNode(-10, TreeNode(9), TreeNode(20, TreeNode(15), TreeNode(7)))), max_path_sum(TreeNode(-3)), max_path_sum(TreeNode(2, TreeNode(-1), TreeNode(3)))]', '[42, -3, 5]'],
    'construct-serialize': ["(t := serialize(TreeNode(1, TreeNode(2), TreeNode(3, TreeNode(4)))), [t, serialize(deserialize(t)) == t, serialize(None), serialize(deserialize('#'))])[-1]", '["1,2,#,#,3,4,#,#,#", true, "#", "#"]'],
  },
  backtracking: {
    subsets: ["[''.join(map(str, s)) for s in subsets([1, 2, 3])]", '["", "1", "12", "123", "13", "2", "23", "3"]'],
    permutations: ["[''.join(map(str, p)) for p in permutations([1, 2, 3])]", '["123", "132", "213", "231", "312", "321"]'],
    'combinations-with-pruning': ['[combination_sum([2, 3, 6, 7], 7), combination_sum([2], 1)]', '[[[2, 2, 3], [7]], []]'],
    'constraint-search': ['[queens(1), queens(4), queens(6), queens(8)]', '[1, 2, 4, 92]'],
  },
  'dp-1d': {
    'linear-recurrence': ['[min_cost_climb([10, 15, 20]), min_cost_climb([1, 100, 1, 1, 1, 100, 1, 1, 100, 1])]', '[15, 6]'],
    'take-or-skip': ['[rob([2, 7, 9, 3, 1]), rob([2, 1, 1, 2]), rob([])]', '[12, 4, 0]'],
    'subarray-dp': ['[max_subarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]), max_subarray([-3, -1, -2])]', '[6, -1]'],
    'longest-increasing': ['[lis_length([10, 9, 2, 5, 3, 7, 101, 18]), lis_length([7, 7, 7]), lis_length([])]', '[4, 1, 0]'],
    'knapsack-1d': ['[best_value([1, 3, 4], [15, 20, 30], 4), best_value([5], [10], 4)]', '[35, 0]'],
    'counting-dp': ["[decode_ways(s) for s in ('226', '06', '11106', '10', '0')]", '[3, 0, 2, 1, 0]'],
  },
  design: {
    'hash-structure-design': ['(m := IntHashMap(7), m.put(1, 10), m.put(8, 80), m.put(1, 11), r := [m.get(1), m.get(8), m.get(15)], m.remove(1), r + [m.get(1), m.get(8)])[-1]', '[11, 80, -1, -1, 80]'],
    'iterator-design': ['(it := FlatIterator([[1, 1], 2, [], [1, [3]], [[]]]), out := [], [out.append(it.next()) for _ in iter(it.has_next, False)], [out, it.has_next()])[-1]', '[[1, 1, 2, 1, 3], false]'],
    'data-stream': ['(m := MovingAverage(3), [round(m.next(v), 2) for v in (1, 10, 3, 5)])[-1]', '[1, 5.5, 4.67, 6]'],
    'randomized-set': ['(s := RandomizedSet(), [s.insert(1), s.remove(2), s.insert(2), s.insert(2), s.remove(1), s.get_random(), s.remove(2), s.insert(3), s.get_random()])[-1]', '[true, false, true, false, true, 2, true, true, 3]'],
    'time-keyed-store': ["(t := TimeMap(), t.set('a', 'x', 1), t.set('a', 'y', 4), [t.get('a', 0), t.get('a', 1), t.get('a', 3), t.get('a', 4), t.get('a', 9), t.get('b', 1)])[-1]", '["", "x", "x", "y", "y", ""]'],
    'composite-design': ['(f := FreqStack(), [f.push(v) for v in (5, 7, 5, 7, 4, 5)], [f.pop() for _ in range(4)])[-1]', '[5, 7, 5, 4]'],
  },
  'strings-advanced': {
    'expand-around-center': ["[longest_palindrome(s) for s in ('babad', 'cbbd', 'a', 'forgeeksskeegfor')]", '["bab", "bb", "a", "geeksskeeg"]'],
    'prefix-function': ["[find_all('abababa', 'aba'), find_all('aaaa', 'aa'), find_all('abc', 'd')]", '[[0, 2, 4], [0, 1, 2], []]'],
    'rolling-hash': ["[has_repeat('banana', 3), has_repeat('banana', 4), has_repeat('abcd', 2), has_repeat('aa', 1)]", '[true, false, false, true]'],
    'z-function': ["[z_array('aabxaab'), z_array('aaaaa')]", '[[0, 1, 0, 0, 3, 1, 0], [0, 4, 3, 2, 1]]'],
  },
  heap: {
    'top-k': ['[kth_largest([3, 2, 1, 5, 6, 4], 2), kth_largest([3, 2, 3, 1, 2, 4, 5, 5, 6], 4), kth_largest([7], 1)]', '[5, 4, 7]'],
    'k-way-merge': ['[merge_sorted([[1, 4, 7], [2, 5], [], [0, 9]]), merge_sorted([]), merge_sorted([[], []])]', '[[0, 1, 2, 4, 5, 7, 9], [], []]'],
    'greedy-with-heap': ["[rearrange(s) for s in ('aab', 'aaab', 'a', 'aaabbc', '')]", '["aba", "", "a", "ababac", ""]'],
    'two-heaps': ['(f := MedianFinder(), [(f.add(x), f.median())[1] for x in (5, 1, 9, 3, 3, 8)])[-1]', '[5, 3.0, 5, 4.0, 3, 4.0]'],
    scheduling: ["[least_time(['A', 'A', 'A', 'B', 'B', 'B'], 2), least_time(['A', 'A', 'A', 'B', 'B', 'B'], 0), least_time(['A', 'A', 'A', 'A', 'B', 'C', 'D', 'E', 'F', 'G'], 2), least_time(['A'], 5)]", '[8, 6, 10, 1]'],
  },
  tries: {
    'insert-search': ["(tr := Trie(), tr.insert('apple'), tr.insert('app'), [tr.search('app'), tr.search('ap'), tr.starts_with('ap'), tr.starts_with('b'), tr.search('apple'), tr.search('apples'), tr.starts_with('')])[-1]", '[true, false, true, false, true, false, true]'],
    'prefix-counting': ["(p := PrefixCounter(), [p.insert(w) for w in ('flower', 'flow', 'flight')], q := PrefixCounter(), [q.insert(w) for w in ('dog', 'racecar')], e := PrefixCounter(), [e.insert(w) for w in ('ab', 'abc')], [p.count_prefix('flo'), p.count_prefix('fl'), p.count_prefix('x'), p.count_prefix(''), p.shared_prefix(), q.shared_prefix(), e.shared_prefix()])[-1]", '[2, 3, 0, 3, "fl", "", "ab"]'],
    'trie-guided-search': ["[find_words([['o', 'a', 'a', 'n'], ['e', 't', 'a', 'e'], ['i', 'h', 'k', 'r'], ['i', 'f', 'l', 'v']], ['oath', 'pea', 'eat', 'rain']), find_words([['a', 'b'], ['c', 'd']], ['abcb', 'abdc', 'ab', 'ab']), find_words([['a']], ['a', 'aa'])]", '[["eat", "oath"], ["ab", "abdc"], ["a"]]'],
  },
  graphs: {
    'grid-traversal': ["[count_islands(['1100', '1100', '0010', '0001']), count_islands(['111', '010', '111']), count_islands(['000']), count_islands(['101', '010', '101'])]", '[3, 1, 0, 5]'],
    'adjacency-traversal': ['(e := [[0, 1], [1, 2], [0, 3], [3, 2], [4, 5]], [shortest_path(6, e, 0, 2), shortest_path(6, e, 0, 5), shortest_path(6, e, 3, 3), shortest_path(6, e, 5, 4)])[-1]', '[2, -1, 0, 1]'],
    'implicit-graph-bfs': ["[open_lock(['0201', '0101', '0102', '1212', '2002'], '0202'), open_lock(['8888'], '0009'), open_lock(['8887', '8889', '8878', '8898', '8788', '8988', '7888', '9888'], '8888'), open_lock(['0000'], '8888'), open_lock([], '0000')]", '[6, 1, -1, -1, 0]'],
    'cycle-detection': ['[has_cycle(3, [[0, 1], [1, 2]]), has_cycle(3, [[0, 1], [1, 2], [2, 0]]), has_cycle(4, [[0, 1], [0, 2], [1, 3], [2, 3]]), has_cycle(1, [[0, 0]]), has_cycle(2, [])]', '[false, true, false, true, false]'],
    'topological-sort': ['[topo_order(4, [[1, 0], [2, 0], [3, 1], [3, 2]]), topo_order(2, [[0, 1], [1, 0]]), topo_order(3, [])]', '[[3, 1, 2, 0], [], [0, 1, 2]]'],
    bipartite: ['[is_bipartite([[1, 3], [0, 2], [1, 3], [0, 2]]), is_bipartite([[1, 2], [0, 2], [0, 1]]), is_bipartite([[], [2], [1], [4, 5], [3, 5], [3, 4]]), is_bipartite([[]])]', '[true, false, false, true]'],
  },
  'dp-2d': {
    'grid-paths': ['[min_path_sum([[1, 3, 1], [1, 5, 1], [4, 2, 1]]), min_path_sum([[1, 2, 3], [4, 5, 6]]), min_path_sum([[7]])]', '[7, 12, 7]'],
    'two-sequences': ["[edit_distance('horse', 'ros'), edit_distance('intention', 'execution'), edit_distance('', 'abc'), edit_distance('abc', ''), edit_distance('same', 'same')]", '[3, 5, 3, 3, 0]'],
    'knapsack-2d': ['[count_ways([1, 2, 5], 5), count_ways([2], 3), count_ways([10], 10), count_ways([3, 5], 0)]', '[4, 0, 1, 1]'],
    'interval-dp': ['[max_coins([3, 1, 5, 8]), max_coins([1, 5]), max_coins([]), max_coins([7])]', '[167, 10, 0, 7]'],
    'state-machine': ['[max_profit([1, 2, 3, 0, 2]), max_profit([1]), max_profit([5, 4, 3]), max_profit([1, 4, 2]), max_profit([])]', '[3, 0, 0, 3, 0]'],
  },
  'union-find': {
    connectivity: ['[count_groups(5, [[0, 1], [1, 2], [3, 4]]), count_groups(3, []), count_groups(1, []), count_groups(4, [[0, 1], [1, 0], [2, 3], [0, 3]])]', '[2, 3, 1, 1]'],
    'union-by-rank': ['[extra_edge([[1, 2], [1, 3], [2, 3]]), extra_edge([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]])]', '[[2, 3], [1, 4]]'],
    'offline-queries': ['[limited_paths(3, [[0, 1, 2], [1, 2, 4], [2, 0, 8], [1, 0, 16]], [[0, 1, 2], [0, 2, 5]]), limited_paths(5, [[0, 1, 10], [1, 2, 5], [2, 3, 9], [3, 4, 13]], [[0, 4, 14], [1, 4, 13]]), limited_paths(2, [], [[0, 1, 5], [1, 1, 1]])]', '[[false, true], [true, false], [false, true]]'],
  },
  'advanced-graphs': {
    dijkstra: ["[[-1 if x == float('inf') else x for x in d] for d in (shortest_times(4, [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1]], 0), shortest_times(3, [[0, 1, 5]], 0), shortest_times(2, [[0, 1, 7], [0, 1, 2], [1, 0, 0]], 1))]", '[[0, 3, 1, 4], [0, 5, -1], [0, 0]]'],
    'bounded-hops-shortest-path': ['(f := [[0, 1, 100], [1, 2, 100], [0, 2, 500]], [cheapest_within(3, f, 0, 2, 1), cheapest_within(3, f, 0, 2, 0), cheapest_within(3, [[0, 1, 100]], 0, 2, 5), cheapest_within(4, [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]], 0, 3, 1)])[-1]', '[200, 500, -1, 700]'],
    'minimum-spanning-tree': ['[connect_cost([[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]]), connect_cost([[3, 12], [-2, 5], [-4, 1]]), connect_cost([[0, 0]])]', '[20, 18, 0]'],
    'dag-dp': ['[finish_time(3, [[0, 2], [1, 2]], [3, 2, 5]), finish_time(5, [[0, 4], [1, 4], [2, 4], [2, 3], [3, 4]], [1, 2, 3, 4, 5]), finish_time(2, [], [4, 1])]', '[8, 12, 4]'],
    'zero-one-bfs': ['[fewest_removals([[0, 1, 1], [1, 1, 0], [1, 1, 0]]), fewest_removals([[0, 1, 0, 0, 0], [0, 1, 0, 1, 0], [0, 0, 0, 1, 0]]), fewest_removals([[0]]), fewest_removals([[0, 1], [1, 0]])]', '[2, 0, 0, 1]'],
    'eulerian-path': ["[itinerary([['JFK', 'SFO'], ['JFK', 'ATL'], ['SFO', 'ATL'], ['ATL', 'JFK'], ['ATL', 'SFO']]), itinerary([['MUC', 'LHR'], ['JFK', 'MUC'], ['SFO', 'SJC'], ['LHR', 'SFO']]), itinerary([['JFK', 'KUL'], ['JFK', 'NRT'], ['NRT', 'JFK']])]", '[["JFK", "ATL", "JFK", "SFO", "ATL", "SFO"], ["JFK", "MUC", "LHR", "SFO", "SJC"], ["JFK", "NRT", "JFK", "KUL"]]'],
  },
  'range-queries': {
    'fenwick-tree': ['(f := Fenwick(5), [f.add(i, v) for i, v in enumerate([1, 2, 3, 4, 5])], f.add(2, 10), [f.range(0, 4), f.range(2, 2), f.range(1, 3), f.prefix(0), count_inversions([3, 1, 2, 5, 4]), count_inversions([]), count_inversions([2, 2, 1]), count_inversions([5, 4, 3, 2, 1])])[-1]', '[25, 13, 19, 0, 3, 0, 2, 10]'],
    'segment-tree': ['(t := MinTree([5, 2, 8, 6, 3, 7]), r := [t.min(2, 4), t.min(0, 5), t.min(0, 0)], t.set(4, 9), t.set(1, 4), r + [t.min(2, 4), t.min(0, 5), t.min(5, 5), MinTree([7]).min(0, 0)])[-1]', '[3, 2, 5, 6, 4, 7, 7]'],
  },
};

test('guides: each JavaScript snippet computes what its comment says', () => {
  for (const topic of GUIDED_TOPICS) {
    const g = readGuide(topic);
    if (!Object.values(g.code).some((c) => c.js)) continue;
    assert.deepEqual(Object.keys(JS_CHECKS[topic] ?? {}), Object.keys(g.code), `${topic}: one check per pattern`);
    for (const [concept, [expr, want]] of Object.entries(JS_CHECKS[topic])) {
      const got = vm.runInNewContext(`${g.code[concept].js}\n;${expr}`, {});
      assert.equal(String(got), String(want), `${topic}/${concept}`);
    }
  }
});

test('guides: the SQL examples show what their comments promise (NULL in a LEFT JOIN, ties in DENSE_RANK, an empty department)', async () => {
  const SQL = await initSqlJs();
  const g = readGuide('sql');
  const rows = (concept, i = 0) => {
    const db = new SQL.Database();
    db.run(g.schema);
    const out = db.exec(g.code[concept].sql)[i];
    db.close();
    return out.values;
  };
  assert.ok(rows('joins').some(([name, dept]) => name === 'Eli' && dept === null), 'LEFT JOIN keeps Eli with NULL');
  assert.deepEqual(rows('subqueries', 0), [[25000]]);
  assert.deepEqual(rows('subqueries', 1), [['Legal']]);
  const ranks = rows('window-functions').filter(([, dept]) => dept === 1).map((r) => r[3]);
  assert.deepEqual(ranks, [1, 2, 2], 'a tie shares a rank, no gap');
});

test('proseRuns: English is one plain run; Hebrew isolates code with the words around it', () => {
  assert.deepEqual(proseRuns('Use `map.get(k)` once', 'en'), [{ ltr: false, parts: [{ text: 'Use ', code: false }, { text: 'map.get(k)', code: true }, { text: ' once', code: false }] }]);
  const he = proseRuns('hash map (`Map` ב-JavaScript) עובד ב-O(1)', 'he');
  const ltr = he.filter((r) => r.ltr).map((r) => r.parts.map((p) => (p.code ? `<${p.text}>` : p.text)).join(''));
  assert.deepEqual(ltr, ['hash map', '<Map>', 'JavaScript', 'O(1)']);
  // Joined back, the runs are the line without its backticks.
  assert.equal(he.flatMap((r) => r.parts.map((p) => p.text)).join(''), 'hash map (Map ב-JavaScript) עובד ב-O(1)');
  assert.throws(() => proseRuns('a `b', 'he'), /unbalanced/);
});

test('guides: each Python snippet computes what its comment says', (t) => {
  const cases = [];
  for (const topic of GUIDED_TOPICS) {
    const g = readGuide(topic);
    if (!Object.values(g.code).some((c) => c.py)) continue;
    assert.deepEqual(Object.keys(PY_CHECKS[topic] ?? {}), Object.keys(g.code), `${topic}: one Python check per pattern`);
    for (const [concept, [expr, want]] of Object.entries(PY_CHECKS[topic])) cases.push([`${topic}/${concept}`, g.code[concept].py, expr, want]);
  }
  if (spawnSync('python3', ['--version']).error) return t.skip('python3 is not installed');
  // Each snippet runs in a fresh namespace; the result goes through JSON so tuples and lists compare alike.
  const runner = [
    'import json, sys',
    'for name, src, expr, want in json.load(sys.stdin):',
    '    env = {}',
    '    exec(src, env)',
    '    got = json.loads(json.dumps(eval(expr, env)))',
    '    if got != json.loads(want):',
    '        print(f"{name}: got {json.dumps(got)}, want {want}")',
  ].join('\n');
  const r = spawnSync('python3', ['-I', '-c', runner], { input: JSON.stringify(cases), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), '', r.stdout);
});

test('proseRuns: inline code with no letters is still isolated left to right in Hebrew', () => {
  // `>>>` inside a right-to-left run would be drawn mirrored, as `<<<`.
  const runs = proseRuns('משתמשים ב-`>>>` או ב-`<=` כאן', 'he');
  const code = runs.flatMap((r) => r.parts.filter((p) => p.code).map((p) => [p.text, r.ltr]));
  assert.deepEqual(code, [['>>>', true], ['<=', true]]);
  assert.equal(runs.flatMap((r) => r.parts.map((p) => (p.code ? `\`${p.text}\`` : p.text))).join(''), 'משתמשים ב-`>>>` או ב-`<=` כאן');
  assert.equal(proseRuns('use `>>>` here', 'en').length, 1);
});
