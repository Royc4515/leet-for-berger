/**
 * Topic guides (docs/GAP_PLAN.md part 3): one page per taxonomy topic that teaches it from zero to
 * the first problem. Pure: no DOM, no fetch (guide-loader.js fetches), unit-tested in
 * tests/guides.test.js.
 *
 * A guide is one file, src/js/data/guides/<topic>.json, holding both languages:
 *
 *   {
 *     "topic": "arrays-hashing",
 *     "code": { "<concept>": { "js": "...", "py": "..." } },   // SQL topics: { "sql": "..." }
 *     "schema": "CREATE TABLE ...",                             // SQL topics only: what the snippets run on
 *     "en": { "summary", "why": [p], "idea": [p], "patterns": { "<concept>": { "title", "body": [p] } },
 *             "recognise": [li], "mistakes": [li] },
 *     "he": { same shape, in Hebrew with the terms in English (content/quiz/STYLE-HE.md) }
 *   }
 *
 * The code is written once, so the two languages can never show different code. One pattern per
 * concept of the topic, in the taxonomy's order (the order the ladder teaches them). The problem
 * list is never typed: it comes from the essential path (essential-path.json), in ladder order.
 * Prose may hold `inline code` in backticks, drawn as <code> text nodes (never innerHTML).
 */
import { TOPICS } from './taxonomy.js';
import { bidiSegments } from './bidi.js';

/**
 * Topics that have a guide, in the order they shipped. A topic joins when its file lands; the
 * test holds that every listed topic has a valid file and that the list never shrinks.
 */
export const GUIDED_TOPICS = Object.freeze(['arrays-hashing', 'math-basics', 'sql', 'two-pointers', 'matrix', 'stack', 'prefix-sum', 'sorting-intervals', 'bit-manipulation', 'recursion', 'sliding-window', 'binary-search', 'linked-list', 'greedy', 'trees', 'backtracking', 'dp-1d', 'design', 'strings-advanced', 'heap', 'tries', 'graphs', 'dp-2d', 'union-find', 'advanced-graphs', 'range-queries']);

/** The guide's sections in page order, with their headings. `problems` is generated. */
export const GUIDE_SECTIONS = Object.freeze([
  { id: 'why', en: 'Why it exists', he: 'למה זה קיים' },
  { id: 'idea', en: 'The core idea', he: 'הרעיון המרכזי' },
  { id: 'patterns', en: 'Patterns', he: 'דפוסים' },
  { id: 'recognise', en: 'How to recognise it', he: 'איך מזהים את זה' },
  { id: 'mistakes', en: 'Common mistakes', he: 'טעויות נפוצות' },
  { id: 'problems', en: 'Practice in order', he: 'תרגול לפי הסדר' },
]);

/** Code languages a snippet may carry, with their tab labels. */
export const SNIPPET_LANGS = Object.freeze([
  { id: 'js', label: 'JavaScript' },
  { id: 'py', label: 'Python' },
  { id: 'sql', label: 'SQL' },
]);

const PROSE_LANGS = ['en', 'he'];
const HEBREW = /[֐-׿]/;
// Typography the site never uses (CLAUDE.md, STYLE-HE.md): em and en dashes, invisible direction marks.
const FORBIDDEN = /[–—‎‏‪-‮⁦-⁩]/;

/**
 * Whether a topic has a guide.
 * @param {string} topic
 * @returns {boolean}
 */
export function hasGuide(topic) {
  return GUIDED_TOPICS.includes(topic);
}

/**
 * The guide's address in the app.
 * @param {string} topic
 * @returns {string}
 */
export function guideHash(topic) {
  return `#/learn/${topic}`;
}

/**
 * The topic of the taxonomy a guide teaches.
 * @param {string} topic
 * @returns {import('./taxonomy.js').Topic|null}
 */
export function guideTopic(topic) {
  return TOPICS.find((t) => t.id === topic) ?? null;
}

/**
 * Splits prose on its backticks: code spans and plain text, for text nodes.
 * @param {string} text
 * @returns {{ text: string, code: boolean }[]} empty pieces dropped
 * @throws {Error} when a backtick has no partner
 */
export function inlineCode(text) {
  if (typeof text !== 'string') throw new TypeError(`inlineCode needs a string, got ${typeof text}`);
  const parts = text.split('`');
  if (parts.length % 2 === 0) throw new Error(`inlineCode: unbalanced backtick in "${text}"`);
  return parts.map((part, i) => ({ text: part, code: i % 2 === 1 })).filter((s) => s.text !== '');
}

/**
 * A line of prose as runs to draw: each run is plain or left to right (an isolate, <bdi dir="ltr">),
 * and holds text and code pieces. In Hebrew the whole line is cut into bidi runs first, so a code
 * span is part of the run around it and brackets land on the right side (docs/I18N.md "Voice");
 * in English the line is one plain run.
 * @param {string} text
 * @param {'en'|'he'} lang
 * @returns {{ ltr: boolean, parts: { text: string, code: boolean }[] }[]}
 * @throws {Error} on a lone backtick
 */
export function proseRuns(text, lang) {
  inlineCode(text);
  const segments = lang === 'he' ? bidiSegments(text) : [{ text, ltr: false }];
  let inCode = false;
  const runs = segments.map((seg) => ({
    ltr: seg.ltr,
    parts: seg.text
      .split('`')
      .map((t, i) => {
        if (i > 0) inCode = !inCode;
        return { text: t, code: inCode };
      })
      .filter((p) => p.text !== ''),
  }));
  if (lang !== 'he') return runs;
  // Code with no letters (`>>>`, `<=`) is not a left-to-right run to bidiSegments, but drawn inside
  // a right-to-left run its brackets and arrows are mirrored: give it its own isolate.
  return runs.flatMap((run) =>
    run.ltr || !run.parts.some((p) => p.code)
      ? [run]
      : run.parts.reduce((out, p) => {
          const last = out[out.length - 1];
          if (p.code) out.push({ ltr: true, parts: [p] });
          else if (last && !last.ltr) last.parts.push(p);
          else out.push({ ltr: false, parts: [p] });
          return out;
        }, []),
  );
}

/**
 * The topic's problems from the essential path, in ladder order.
 * @param {Array<{ topics: Array<{ id: string, problems: Array<{ id: string, concept: string, difficulty: string }> }> }>|null} path
 * @param {string} topic
 * @returns {Array<{ id: string, concept: string, difficulty: string }>}
 */
export function guideProblems(path, topic) {
  for (const tier of path ?? []) {
    const found = tier.topics.find((t) => t.id === topic);
    if (found) return found.problems;
  }
  return [];
}

/**
 * The snippets of one pattern, in tab order.
 * @param {object} guide
 * @param {string} concept
 * @returns {{ lang: string, label: string, code: string }[]}
 */
export function patternSnippets(guide, concept) {
  const code = guide.code?.[concept] ?? {};
  return SNIPPET_LANGS.filter((l) => typeof code[l.id] === 'string').map((l) => ({ lang: l.id, label: l.label, code: code[l.id] }));
}

/**
 * Every problem with a guide, as messages (empty = valid). Checks the shape, that both
 * languages carry every section and every pattern, that each concept of the topic has exactly one
 * pattern with code, Hebrew prose is Hebrew, and no text holds a forbidden character or a lone
 * backtick. Parsing the code itself is the test's job (it needs a JavaScript, Python and SQL engine).
 * @param {any} guide
 * @param {string} topic
 * @returns {string[]}
 */
export function validateGuide(guide, topic) {
  const errors = [];
  const t = guideTopic(topic);
  if (!t) return [`${topic}: not a taxonomy topic`];
  if (!guide || typeof guide !== 'object') return [`${topic}: not an object`];
  if (guide.topic !== topic) errors.push(`${topic}: "topic" is ${JSON.stringify(guide.topic)}`);
  const sqlTopic = topic === 'sql';
  const codeLangs = sqlTopic ? ['sql'] : ['js', 'py'];
  if (sqlTopic && (typeof guide.schema !== 'string' || !guide.schema.trim())) errors.push(`${topic}: an SQL guide needs a "schema" its snippets run on`);

  const codeKeys = Object.keys(guide.code ?? {});
  if (codeKeys.join() !== t.concepts.join()) errors.push(`${topic}: code concepts ${JSON.stringify(codeKeys)} are not the topic's, in order ${JSON.stringify(t.concepts)}`);
  for (const concept of t.concepts) {
    const code = guide.code?.[concept] ?? {};
    for (const l of codeLangs) if (typeof code[l] !== 'string' || !code[l].trim()) errors.push(`${topic}/${concept}: no ${l} snippet`);
    for (const l of Object.keys(code)) if (!codeLangs.includes(l)) errors.push(`${topic}/${concept}: unexpected ${l} snippet`);
    for (const l of codeLangs) if (FORBIDDEN.test(code[l] ?? '')) errors.push(`${topic}/${concept}: forbidden character in the ${l} snippet`);
  }

  const text = (where, s, lang) => {
    if (typeof s !== 'string' || !s.trim()) return errors.push(`${where}: empty`);
    if (FORBIDDEN.test(s)) errors.push(`${where}: an em or en dash, or a direction mark`);
    try {
      inlineCode(s);
    } catch {
      errors.push(`${where}: unbalanced backtick`);
    }
    if (lang === 'he' && !HEBREW.test(s.replace(/`[^`]*`/g, ''))) errors.push(`${where}: no Hebrew`);
  };
  const list = (where, arr, lang, min) => {
    if (!Array.isArray(arr) || arr.length < min) return errors.push(`${where}: needs at least ${min}`);
    arr.forEach((s, i) => text(`${where}[${i}]`, s, lang));
  };
  for (const lang of PROSE_LANGS) {
    const p = guide[lang];
    const at = `${topic}/${lang}`;
    if (!p || typeof p !== 'object') {
      errors.push(`${at}: missing`);
      continue;
    }
    text(`${at}.summary`, p.summary, lang);
    list(`${at}.why`, p.why, lang, 1);
    list(`${at}.idea`, p.idea, lang, 1);
    list(`${at}.recognise`, p.recognise, lang, 2);
    list(`${at}.mistakes`, p.mistakes, lang, 2);
    const keys = Object.keys(p.patterns ?? {});
    if (keys.join() !== t.concepts.join()) errors.push(`${at}: patterns ${JSON.stringify(keys)} are not the topic's concepts in order`);
    for (const concept of t.concepts) {
      const pat = p.patterns?.[concept];
      if (!pat) continue;
      // A title names the pattern; in Hebrew it may be the English term alone (terms stay English).
      if (typeof pat.title !== 'string' || !pat.title.trim() || FORBIDDEN.test(pat.title)) errors.push(`${at}/${concept}.title: empty or a forbidden character`);
      list(`${at}/${concept}.body`, pat.body, lang, 1);
    }
  }
  return errors;
}
