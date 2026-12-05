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

// Parsing is not enough: each snippet must do what its comment says. One call per pattern, in
// JavaScript (the Python twins mirror them line for line and were checked the same way by hand).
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
