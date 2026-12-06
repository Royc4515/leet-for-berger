// Walkthrough prose (explanationHtml): format and coverage of the essential path (docs/PLAN.md, stage D),
// and the deeper walkthroughs of docs/GAP_PLAN.md part 4 (four more sections, a ratchet list).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadAllProblems } from '../src/js/problems/index.js';

const problems = await loadAllProblems();
import { pathOrder } from '../src/js/data/learning-path.js';

const SECTIONS = ['Idea', 'Why it works', 'Complexity', 'Pitfall'];
// Optional, after the four above and in this order; a problem on the ratchet list has all four.
const DEEP = ['Brute force first', 'Trace', 'Follow-ups', 'What interviewers look for'];

const textOf = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const words = (html) => textOf(html).split(' ').filter(Boolean).length;
/** Visible test values the way a trace writes them: JSON with no spaces. */
const compact = (v) => JSON.stringify(v);

/** Each `<h4>` section's html, by heading. */
function sectionsOf(html) {
  const out = new Map();
  const parts = html.split(/<h4>([^<]+)<\/h4>/);
  for (let i = 1; i < parts.length; i += 2) out.set(parts[i], parts[i + 1]);
  return out;
}

/**
 * What is wrong with one explanation, as messages.
 * @param {string} id
 * @param {string} html
 * @param {{ visibleTests?: { args: unknown[], expected: unknown }[], deep?: boolean }} [opts]
 */
export function explanationProblems(id, html, { visibleTests = [], deep = false } = {}) {
  const errs = [];
  const heads = [...html.matchAll(/<h4>([^<]+)<\/h4>/g)].map((m) => m[1]);
  const base = heads.slice(0, SECTIONS.length);
  const extra = heads.slice(SECTIONS.length);
  if (base.join('|') !== SECTIONS.join('|')) errs.push(`${id}: sections must start ${SECTIONS.join(', ')} in order, got ${heads.join(', ')}`);
  let at = 0;
  for (const head of extra) {
    const i = DEEP.indexOf(head, at);
    if (i < 0) errs.push(`${id}: "${head}" is not a deeper section, or out of order (${DEEP.join(', ')})`);
    else at = i + 1;
  }
  if (deep && extra.join('|') !== DEEP.join('|')) errs.push(`${id}: on the deep list, so it needs all of ${DEEP.join(', ')}`);
  if (/[–—]/.test(html)) errs.push(`${id}: en or em dash (use a hyphen)`);
  const text = textOf(html);
  if (/leetcode/i.test(text)) errs.push(`${id}: mentions LeetCode (explain our problem, in our words)`);
  if (/<script|on\w+=/i.test(html)) errs.push(`${id}: script or inline handler`);
  const firstDeep = extra.length ? html.indexOf(`<h4>${extra[0]}</h4>`) : html.length;
  const baseWords = words(html.slice(0, firstDeep));
  if (baseWords < 60 || baseWords > 260) errs.push(`${id}: ${baseWords} words in the first four sections (keep it 60 to 260)`);
  const deepWords = words(html.slice(firstDeep));
  if (deepWords > 650) errs.push(`${id}: ${deepWords} words in the deeper sections (keep it under 650)`);
  if (!/O\(/.test(text)) errs.push(`${id}: the Complexity section needs a big-O`);

  const sections = sectionsOf(html);
  const brute = sections.get('Brute force first');
  if (brute !== undefined && !/O\(/.test(textOf(brute))) errs.push(`${id}: Brute force first needs its big-O`);
  const trace = sections.get('Trace');
  if (trace !== undefined) {
    // The trace walks one visible test, named by data-case (1-based), so it cannot drift from the data.
    const m = trace.match(/<table class="trace" data-case="(\d+)">/);
    const c = m ? visibleTests[Number(m[1]) - 1] : null;
    if (!m) errs.push(`${id}: Trace needs <table class="trace" data-case="N">`);
    else if (!c) errs.push(`${id}: Trace names visible test ${m[1]}, which does not exist`);
    else {
      const t = textOf(trace).replace(/\s/g, '');
      const shows = (v) => t.includes(compact(v).replace(/\s/g, ''));
      if (c.expected?.rows) {
        // SQL (ADR 0003): the tables are rows, not prose. Every input row is a row of the trace
        // table (its cells, in order), and the result rows appear as JSON.
        const cellRows = [...trace.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((d) => textOf(d[1])));
        const hasRow = (row) => cellRows.some((cells) => row.every((v, i) => cells[i] === String(v ?? 'null')));
        for (const table of c.args) for (const row of table) if (!hasRow(row)) errs.push(`${id}: Trace table has no row ${compact(row)} from visible test ${m[1]}`);
        if (!shows(c.expected.rows)) errs.push(`${id}: Trace does not show the result rows ${compact(c.expected.rows)} from visible test ${m[1]}`);
      } else {
        // Both sides without whitespace: a table cell may wrap a value, and "too hot" holds a space.
        for (const v of [...c.args, c.expected]) if (!shows(v)) errs.push(`${id}: Trace does not show ${compact(v)} from visible test ${m[1]}`);
      }
      if (!/<th[ >]/.test(trace)) errs.push(`${id}: the trace table needs a header row`);
    }
  }
  const follow = sections.get('Follow-ups');
  if (follow !== undefined && !/<li>/.test(follow)) errs.push(`${id}: Follow-ups is a list (<ul><li>)`);
  return errs;
}

const deepList = JSON.parse(readFileSync(new URL('../content/explanations-deep.json', import.meta.url))).problems;

test('every explanation follows the format', () => {
  const deep = new Set(deepList);
  const errs = problems.filter((p) => p.explanationHtml).flatMap((p) => explanationProblems(p.id, p.explanationHtml, { visibleTests: p.visibleTests, deep: deep.has(p.id) }));
  assert.deepEqual(errs, []);
});

test('the deep list names shipped problems with an explanation, once each', () => {
  const byId = new Map(problems.map((p) => [p.id, p]));
  assert.equal(new Set(deepList).size, deepList.length, 'a problem is listed twice');
  for (const id of deepList) assert.ok(byId.get(id)?.explanationHtml, `${id}: on the deep list without an explanation`);
});

test('the deeper sections: optional, in order, all four on the deep list; the trace is tied to a visible test', () => {
  const base = '<h4>Idea</h4><p>' + 'word '.repeat(40) + '</p><h4>Why it works</h4><p>x</p><h4>Complexity</h4><p>O(n) time.</p><h4>Pitfall</h4><p>' + 'word '.repeat(30) + '</p>';
  const tests = [{ args: [[1, 2], 3], expected: [0, 1] }];
  const trace = (n, body) => `<h4>Trace</h4><p>On [1,2] and 3.</p><table class="trace" data-case="${n}"><tr><th>i</th></tr>${body}</table>`;
  assert.deepEqual(explanationProblems('a', base), []);
  assert.deepEqual(explanationProblems('a', base + trace(1, '<tr><td>[0, 1]</td></tr>'), { visibleTests: tests }), [], 'spaces inside a value do not matter');
  assert.match(explanationProblems('a', base + trace(1, '<tr><td>[1,0]</td></tr>'), { visibleTests: tests }).join(), /does not show \[0,1\]/);
  assert.match(explanationProblems('a', base + trace(2, ''), { visibleTests: tests }).join(), /does not exist/);
  const spaced = [{ args: ['too hot'], expected: 18 }];
  assert.deepEqual(explanationProblems('a', base + '<h4>Trace</h4><p>On "too hot".</p><table class="trace" data-case="1"><tr><th>i</th></tr><tr><td>18</td></tr></table>', { visibleTests: spaced }), [], 'a value with a space');
  assert.match(explanationProblems('a', base + '<h4>Trace</h4><p>no table</p>').join(), /needs <table/);
  const sql = [{ args: [[[1, 'Y'], [2, null]]], expected: { columns: ['id'], rows: [[1]] } }];
  const sqlTrace = (rows) => `<h4>Trace</h4><table class="trace" data-case="1"><tr><th>id</th><th>ok</th><th>kept?</th></tr>${rows}</table><p>Result: [[1]]</p>`;
  assert.deepEqual(explanationProblems('a', base + sqlTrace('<tr><td>1</td><td>Y</td><td>yes</td></tr><tr><td>2</td><td>null</td><td>no</td></tr>'), { visibleTests: sql }), [], 'SQL: input rows as table rows, extra columns allowed');
  assert.match(explanationProblems('a', base + sqlTrace('<tr><td>1</td><td>Y</td></tr>'), { visibleTests: sql }).join(), /no row \[2,null\]/);
  assert.match(explanationProblems('a', base + '<h4>Follow-ups</h4><ul><li>x</li></ul><h4>Brute force first</h4><p>O(n^2)</p>').join(), /out of order/);
  assert.match(explanationProblems('a', base + '<h4>Brute force first</h4><p>slow</p>').join(), /needs its big-O/);
  assert.match(explanationProblems('a', base, { deep: true }).join(), /needs all of/);
  const all = base + '<h4>Brute force first</h4><p>O(n^2)</p>' + trace(1, '<tr><td>[0,1]</td></tr>') + '<h4>Follow-ups</h4><ul><li>x</li></ul><h4>What interviewers look for</h4><p>y</p>';
  assert.deepEqual(explanationProblems('a', all, { visibleTests: tests, deep: true }), []);
});

test('every essential-path problem has an explanation', () => {
  const path = JSON.parse(readFileSync(new URL('../src/js/data/essential-path.json', import.meta.url)));
  const byId = new Map(problems.map((p) => [p.id, p]));
  const missing = pathOrder(path).map((p) => p.id).filter((id) => !byId.get(id)?.explanationHtml);
  // Ratchet: the number may only go down until it reaches zero.
  assert.ok(missing.length <= Number(process.env.EXPLANATIONS_MISSING_MAX ?? 0), `${missing.length} essential problems still need explanationHtml: ${missing.join(', ')}`);
});
