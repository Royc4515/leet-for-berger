// Quiz mode: session rules (modes/quiz.js), progress reducers (state/quiz-progress.js), the
// bilingual source bank (content/quiz) and the files built from it (scripts/content/build-quiz.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { QUIZ_TOPICS, QUIZ_LANGS } from '../src/js/data/quiz-topics.js';
import { QUIZ_INDEX } from '../src/js/data/quiz-index.js';
import { readBank, buildOutputs, forLang, readPool, extendPool, poolText, joinDay, POOL, EXITS, readExits, exitsText, nextDay, previousExits, validateExits, parseAllowExitRewrite } from '../scripts/content/build-quiz.mjs';
import { QUIZ_ROWS } from '../deploy/supabase/functions/daily-quiz/bank.js';
import { readClasses, validateClasses } from '../scripts/content/quiz-audit.mjs';
import { shareText } from '../src/js/data/quiz-share.js';
import { createQuizBoard } from '../src/js/auth/quiz-board.js';
import {
  QUIZ_MODES,
  SURVIVAL_CAP,
  DAILY_QUIZ_SIZE,
  DAILY_QUIZ_EPOCH,
  DAILY_LANG_CAP_SINCE,
  DAILY_LANG_CAP,
  DAILY_CAPPED_TOPICS,
  DAILY_NO_REPEAT_SINCE,
  DAILY_REPEAT_GAP,
  dailyQuizNumber,
  shuffleOptions,
  pickIds,
  buildQuiz,
  authoredChoices,
  startQuiz,
  startDailyQuiz,
  dailyQuizIds,
  topicsFor,
  currentQuestion,
  answerQuestion,
  showNext,
  endQuiz,
  isOver,
  timeLeft,
  quizSummary,
  validateBank,
  dailyQuizAccess,
  boardView,
  GHOST_PODIUM,
} from '../src/js/modes/quiz.js';
import { emptyQuizProgress, normalizeQuizProgress, recordSession, masteredIds, topicProgress, dailyQuizStreak } from '../src/js/state/quiz-progress.js';
import { mulberry32 } from '../src/js/engine/rng.js';

const SOURCE = readBank();
const REGEN = 'run: node scripts/content/build-quiz.mjs';

const TOPICS = [
  { id: 'a', title: { en: 'Alpha', he: 'אלפא' }, blurb: { en: 'A.', he: 'א.' } },
  { id: 'b', title: { en: 'Beta', he: 'בטא' }, blurb: { en: 'B.', he: 'ב.' } },
];
const wrongFor = (answer, n = 4) => Array.from({ length: n }, (_, i) => (i === answer ? null : `Not ${i}.`));
const q = (id, topic, answer = 0) => ({
  id, topic, subtopic: 's', level: 'easy', q: `Question ${id}?`, options: ['w', 'x', 'y', 'z'], answer, why: 'Because.', wrong: wrongFor(answer),
  he: { q: `שאלה ${id}?`, options: ['א', 'ב', 'ג', 'ד'], why: 'כי.', wrong: wrongFor(answer).map((w) => (w ? 'לא.' : null)) },
});
const BANK = [...Array.from({ length: 8 }, (_, i) => q(`a-${i}`, 'a', i % 4)), ...Array.from({ length: 8 }, (_, i) => q(`b-${i}`, 'b', (i + 1) % 4))];

/** Answer every question of a session, right when `right(i)` says so. */
function playAll(s, right, t0 = 0) {
  let t = t0;
  while (!isOver(s, t)) {
    const cur = currentQuestion(s);
    const pick = right(s.answers.length) ? cur.answer : (cur.answer + 1) % cur.options.length;
    t += 1000;
    s = answerQuestion(s, pick, t);
    s = showNext(s, t);
  }
  return s;
}

/* ---------- the shipped bank ---------- */

test('the shipped bank passes validation in both languages', () => {
  assert.deepEqual(validateBank({ topics: QUIZ_TOPICS, questions: SOURCE }), []);
});

test('every topic has its own source file and enough questions for a full round', () => {
  const meta = new Set(['daily-pool.json', 'daily-exits.json', 'classes.json']);
  const files = readdirSync('content/quiz').filter((f) => f.endsWith('.json') && !meta.has(f)).map((f) => f.replace(/\.json$/, '')).sort();
  assert.deepEqual(files, QUIZ_TOPICS.map((t) => t.id).sort(), 'one file per topic, plus the daily pool, exits and classes, nothing else');
  for (const t of QUIZ_TOPICS) {
    const n = SOURCE.filter((x) => x.topic === t.id).length;
    assert.ok(n >= 10, `${t.id} has ${n} questions, at least 10 so a single-topic practice is a full round`);
  }
});

test('every question in the bank has a valid classification in content/quiz/classes.json', () => {
  assert.deepEqual(validateClasses(SOURCE, readClasses()), []);
  const sample = [{ id: 'a-1' }, { id: 'a-2', code: 'x = 1' }, { id: 'a-3' }, { id: 'a-4' }];
  const bad = validateClasses(sample, {
    'a-2': { class: 'concept', action: 'retire' },
    'a-1': { class: 'concept-with-code' },
    'a-3': { class: 'bogus' },
    'a-4': { class: 'syntax' },
    'extra-1': { class: 'syntax', action: 'retire' },
  }).join('\n');
  for (const want of ['sorted alphabetically', 'has a code block', 'must not have an action', 'has no code block', 'unknown class bogus', 'requires action rescue or retire', 'not found in bank']) {
    assert.match(bad, new RegExp(want));
  }
  assert.match(validateClasses(sample, { 'a-1': { class: 'concept' }, 'a-2': { class: 'concept-with-code' } }).join('\n'), /a-3: missing class entry/);
});

test('correct answers are spread over positions as authored', () => {
  // Sessions shuffle anyway; this keeps the authored file honest for review.
  const counts = [0, 0, 0, 0];
  for (const x of SOURCE) if (x.options.length === 4) counts[x.answer]++;
  const total = counts.reduce((a, b) => a + b, 0);
  for (const c of counts) assert.ok(c >= total * 0.2, `answer positions ${counts}`);
});

test('the built index and per-language files match content/quiz', () => {
  assert.deepEqual(QUIZ_INDEX.map((e) => e.id), SOURCE.map((x) => x.id), `index is stale; ${REGEN}`);
  const { since } = extendPool(readPool(), SOURCE, '9999-12-31');
  const { until } = validateExits({ exits: readExits(), bank: SOURCE, since });
  for (const [path, text] of buildOutputs(SOURCE, since, until)) {
    if (path.endsWith('quiz-index.js')) continue; // the index is compared above, as data
    assert.equal(readFileSync(path, 'utf8'), text, `${path} is stale; ${REGEN}`);
  }
  assert.deepEqual(
    QUIZ_INDEX.map((e) => [e.id, e.since, e.until]),
    SOURCE.map((x) => [x.id, since.get(x.id), until.get(x.id) ?? null]),
    `index days are stale; ${REGEN}`,
  );
});

test('the daily pool holds exactly the bank: a new question needs a build, a deleted one is refused', () => {
  const pool = readPool();
  const { added, missing } = extendPool(pool, SOURCE, '9999-12-31');
  assert.deepEqual(added, [], `questions not in the daily pool yet; ${REGEN}`);
  assert.deepEqual(missing, [], 'questions in the daily pool were deleted from the bank; deleting one changes past daily quizzes');
  assert.equal(readFileSync(POOL, 'utf8'), poolText(pool), `the pool file is not in build order; ${REGEN}`);
  for (const day of Object.keys(pool)) assert.ok(day >= DAILY_QUIZ_EPOCH, `${day} is before the first daily quiz`);
});

test('the daily exits file is valid, canonical and matches the committed bank', () => {
  const { since } = extendPool(readPool(), SOURCE, '9999-12-31');
  const exits = readExits();
  const prev = previousExits(QUIZ_ROWS);
  // Existing exits already committed in bank.js pass even with a far-future minNewDay.
  const { until, problems } = validateExits({ exits, bank: SOURCE, since, prevExits: prev, minNewDay: '9999-12-31' });
  assert.deepEqual(problems, []);
  assert.deepEqual(until, prev);
  assert.equal(readFileSync(EXITS, 'utf8'), exitsText(exits), `the exits file is not in build order; ${REGEN}`);
});

test('validateExits enforces append-only exits and the tomorrow-UTC guard', () => {
  const bank = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const since = new Map([['a', '2026-11-23'], ['b', '2026-11-25'], ['c', '2026-11-23']]);
  const prevExits = new Map([['a', '2026-11-27']]);
  // Unchanged past exit plus a new exit on minNewDay is allowed.
  assert.deepEqual(
    validateExits({ exits: { '2026-11-27': ['a'], '2026-12-01': ['b'] }, bank, since, prevExits, minNewDay: '2026-12-01' }).problems,
    [],
  );
  // Removing an existing exit is refused.
  assert.match(
    validateExits({ exits: {}, bank, since, prevExits, minNewDay: '2026-12-01' }).problems.join('\n'),
    /a: exited on 2026-11-27 and cannot be removed/,
  );
  // Moving an existing exit earlier or later is refused.
  assert.match(
    validateExits({ exits: { '2026-11-26': ['a'] }, bank, since, prevExits, minNewDay: '2026-12-01' }).problems.join('\n'),
    /a: exit day changed from 2026-11-27 to 2026-11-26/,
  );
  assert.match(
    validateExits({ exits: { '2026-12-02': ['a'] }, bank, since, prevExits, minNewDay: '2026-12-01' }).problems.join('\n'),
    /a: exit day changed from 2026-11-27 to 2026-12-02/,
  );
  // Adding a new exit earlier than tomorrow UTC is refused.
  assert.match(
    validateExits({ exits: { '2026-11-27': ['a'], '2026-11-30': ['b'] }, bank, since, prevExits, minNewDay: '2026-12-01' }).problems.join('\n'),
    /b: new exit day 2026-11-30 is earlier than tomorrow UTC \(2026-12-01\)/,
  );
  // Unknown id, duplicate id, invalid day and exit before join day are refused.
  const bad = validateExits({
    exits: { '2026-11-27': ['a', 'missing'], '2026-11-24': ['b'], '2026-02-30': ['a'] },
    bank,
    since,
    prevExits: new Map(),
    minNewDay: null,
  }).problems.join('\n');
  for (const want of ['missing: not in bank', 'b: exit day 2026-11-24 is before join day 2026-11-25', '2026-02-30: invalid exit day', 'a: listed more than once']) {
    assert.match(bad, new RegExp(want));
  }
  assert.equal(nextDay(Date.parse('2026-11-26T23:59:00Z')), '2026-11-27');
  assert.equal(nextDay(Date.parse('2026-11-26T00:00:00Z')), '2026-11-27');
  assert.deepEqual(
    previousExits([['a', 'oop', 0, 4, '2026-11-23', '2026-11-27'], ['b', 'oop', 1, 4, '2026-11-23', null], ['c', 'oop', 2, 4, '2026-11-23']]),
    new Map([['a', '2026-11-27']]),
  );
  // Explicit one-off override permits moving existing exits to that exact day only, and nothing else.
  assert.deepEqual(
    validateExits({ exits: { '2026-11-26': ['a'] }, bank, since, prevExits, minNewDay: '2026-11-27', allowRewriteDay: '2026-11-26' }).problems,
    [],
  );
  // With allowRewriteDay, removing an exit is still refused.
  assert.match(
    validateExits({ exits: {}, bank, since, prevExits, minNewDay: '2026-11-27', allowRewriteDay: '2026-11-26' }).problems.join('\n'),
    /a: exited on 2026-11-27 and cannot be removed/,
  );
  // With allowRewriteDay, moving an exit to any day other than allowRewriteDay is still refused.
  assert.match(
    validateExits({ exits: { '2026-11-25': ['a'] }, bank, since, prevExits, minNewDay: '2026-11-27', allowRewriteDay: '2026-11-26' }).problems.join('\n'),
    /a: exit day changed from 2026-11-27 to 2026-11-25/,
  );
  // With allowRewriteDay, adding a brand-new exit earlier than tomorrow UTC is still refused.
  assert.match(
    validateExits({ exits: { '2026-11-26': ['a', 'b'] }, bank, since, prevExits, minNewDay: '2026-11-27', allowRewriteDay: '2026-11-26' }).problems.join('\n'),
    /b: new exit day 2026-11-26 is earlier than tomorrow UTC \(2026-11-27\)/,
  );
  // CLI flag parser accepts valid YYYY-MM-DD and rejects malformed values.
  assert.deepEqual(parseAllowExitRewrite([]), { allowRewriteDay: null, error: null });
  assert.deepEqual(parseAllowExitRewrite(['--allow-exit-rewrite=2026-11-26']), { allowRewriteDay: '2026-11-26', error: null });
  assert.match(parseAllowExitRewrite(['--allow-exit-rewrite=2026-02-30']).error, /expected YYYY-MM-DD/);
  assert.match(parseAllowExitRewrite(['--allow-exit-rewrite=']).error, /expected YYYY-MM-DD/);
});

test('extendPool: a new question joins on the given day; existing days keep theirs', () => {
  const { pool, added, since } = extendPool({ '2026-11-23': ['a', 'b'] }, [{ id: 'b' }, { id: 'c' }, { id: 'a' }], '2026-12-01');
  assert.deepEqual(added, ['c']);
  assert.deepEqual(pool, { '2026-11-23': ['a', 'b'], '2026-12-01': ['c'] });
  assert.equal(since.get('a'), '2026-11-23');
  assert.deepEqual(extendPool({ '2026-11-23': ['a', 'gone'] }, [{ id: 'a' }], 'x').missing, ['gone']);
  // Past tomorrow everywhere: at 23:59 UTC it is already the next day in UTC+14, so two days ahead.
  assert.equal(joinDay(Date.parse('2026-11-24T23:59:00Z')), '2026-11-26');
  assert.equal(joinDay(Date.parse('2026-11-24T00:00:00Z')), '2026-11-26');
});

test('Hebrew keeps the code, the answer and the shape of every English question', () => {
  for (const x of SOURCE) {
    const en = forLang(x, 'en');
    const he = forLang(x, 'he');
    assert.equal(he.answer, en.answer, x.id);
    assert.equal(he.code, en.code, x.id);
    assert.equal(he.options.length, en.options.length, x.id);
    assert.notEqual(he.q, en.q, `${x.id} has an untranslated question`);
  }
});

test('validateBank catches malformed questions in either language', () => {
  const bad = [
    { ...q('a-1', 'a'), answer: 4 },
    { ...q('a-1', 'a') },
    { ...q('c-1', 'c') },
    { ...q('a-2', 'a'), options: ['x', 'x', 'y', 'z'] },
    { ...q('a-3', 'a'), q: 'Really!' },
    { ...q('a-4', 'a'), why: 'A — B' },
    { ...q('a-5', 'a'), options: ['one', 'two', 'three', 'All of the above'] },
    { ...q('b-1', 'a') },
    { ...q('a-6', 'a'), wrong: ['x', 'y', 'z', 'w'] },
    { ...q('a-7', 'a'), he: { ...q('a-7', 'a').he, options: ['א', 'ב'] } },
    { ...q('a-8', 'a'), he: { ...q('a-8', 'a').he, q: 'English only?' } },
    { ...q('a-9', 'a'), subtopic: undefined },
    { ...q('a-10', 'a'), he: undefined },
  ];
  const problems = validateBank({ topics: TOPICS, questions: bad }).join('\n');
  for (const want of ['answer must index', 'duplicate id', 'unknown topic', 'distinct', 'exclamation', 'long dash', 'above', 'start with its topic', 'null at the answer', 'he has 2 options', 'no Hebrew', 'subtopic is required', 'missing he text']) assert.match(problems, new RegExp(want));
});

/* ---------- picking and shuffling ---------- */

test('shuffleOptions keeps the answer and the wrong-option explanations with their text', () => {
  const rand = mulberry32(7);
  for (const x of SOURCE.map((s) => forLang(s, 'en'))) {
    const played = shuffleOptions(x, rand);
    assert.equal(played.options[played.answer], x.options[x.answer], x.id);
    assert.equal(played.wrong[played.answer], null, x.id);
    for (let i = 0; i < played.options.length; i++) {
      const from = x.options.indexOf(played.options[i]);
      assert.equal(played.wrong[i], x.wrong[from], `${x.id}: explanation moved with its option`);
    }
  }
});

test('pickIds is deterministic per seed, respects topics, count and no repeats', () => {
  const a = pickIds({ index: BANK, topics: ['b'], count: 5, seed: 42 });
  assert.deepEqual(a, pickIds({ index: BANK, topics: ['b'], count: 5, seed: 42 }));
  assert.equal(a.length, 5);
  assert.ok(a.every((id) => id.startsWith('b-')));
  assert.equal(new Set(a).size, 5);
  assert.equal(pickIds({ index: BANK, topics: [], count: null, seed: 1 }).length, BANK.length, 'no topics means all');
  assert.notDeepEqual(pickIds({ index: BANK, count: 8, seed: 1 }), pickIds({ index: BANK, count: 8, seed: 2 }));
  assert.deepEqual(pickIds({ index: [...BANK].reverse(), count: 8, seed: 3 }), pickIds({ index: BANK, count: 8, seed: 3 }), 'independent of index order');
});

test('pickIds plays questions not yet mastered first', () => {
  const mastered = new Set(BANK.filter((x) => x.topic === 'a').map((x) => x.id).slice(0, 6));
  assert.deepEqual(pickIds({ index: BANK, topics: ['a'], count: 2, seed: 3, mastered }).sort(), ['a-6', 'a-7']);
});

test('pickIds with only replays exactly those ids', () => {
  assert.deepEqual(pickIds({ index: BANK, only: ['b-2', 'a-5'], seed: 9 }).sort(), ['a-5', 'b-2']);
});

test('the shipped index plans sessions and names the topics to load', () => {
  const ids = pickIds({ index: QUIZ_INDEX, topics: ['oop', 'git'], count: 10, seed: 11 });
  assert.equal(ids.length, 10);
  const topics = topicsFor(QUIZ_INDEX, ids);
  assert.ok(topics.every((t) => ['oop', 'git'].includes(t)));
  const mixed = pickIds({ index: QUIZ_INDEX, count: 10, seed: 11 });
  assert.ok(topicsFor(QUIZ_INDEX, mixed).length <= 10, 'a mixed round loads at most one file per question');
});

test('buildQuiz skips ids whose question did not load', () => {
  const s = buildQuiz({ questions: BANK.slice(0, 3), ids: ['a-0', 'zz-missing', 'a-2'], mode: 'practice', seed: 1, now: 0 });
  assert.deepEqual(s.questions.map((x) => x.id), ['a-0', 'a-2']);
});

/* ---------- modes ---------- */

test('practice: 10 questions, every answer recorded, ends after the last', () => {
  let s = startQuiz({ bank: BANK, mode: 'practice', seed: 5, now: 0 });
  assert.equal(s.questions.length, 10);
  assert.equal(timeLeft(s, 0), null);
  s = playAll(s, (i) => i % 2 === 0);
  assert.equal(s.answers.length, 10);
  assert.ok(s.endedAt != null);
  assert.equal(currentQuestion(s), null);
  const sum = quizSummary(s, (t) => TOPICS.find((x) => x.id === t).title.en);
  assert.equal(sum.correct, 5);
  assert.equal(sum.total, 10);
  assert.equal(sum.accuracy, 50);
  assert.equal(sum.missed.length, 5);
  assert.equal(sum.ms, 10000);
  assert.equal(sum.byTopic.reduce((n, t) => n + t.answered, 0), 10);
});

test('answers after the end, out of range or non-integer are ignored', () => {
  let s = startQuiz({ bank: BANK, mode: 'practice', seed: 5, now: 0 });
  assert.equal(answerQuestion(s, 9, 1), s);
  assert.equal(answerQuestion(s, 1.5, 1), s);
  s = playAll(s, () => true);
  assert.equal(answerQuestion(s, 0, 99999), s);
});

test('each answer records its own time from when the question was shown', () => {
  let s = startQuiz({ bank: BANK, mode: 'practice', seed: 5, now: 1000 });
  s = answerQuestion(s, 0, 4000);
  s = showNext(s, 9000);
  s = answerQuestion(s, 0, 10000);
  assert.deepEqual(s.answers.map((a) => a.ms), [3000, 1000]);
});

test('sprint: the clock ends the session and caps its duration', () => {
  const sprint = QUIZ_MODES.find((m) => m.id === 'sprint');
  let s = startQuiz({ bank: BANK, mode: 'sprint', seed: 5, now: 0 });
  assert.equal(timeLeft(s, 0), sprint.seconds * 1000);
  s = answerQuestion(s, currentQuestion(s).answer, 1000);
  assert.ok(!isOver(s, 1000));
  const late = sprint.seconds * 1000 + 5000;
  assert.ok(isOver(s, late));
  const answeredLate = answerQuestion(s, 0, late);
  assert.equal(answeredLate.answers.length, 1, 'no answer counts after the clock');
  assert.equal(answeredLate.endedAt, sprint.seconds * 1000);
  s = endQuiz(s, late);
  assert.equal(timeLeft(s, late), 0);
  assert.equal(quizSummary(s).ms, sprint.seconds * 1000);
});

test('survival: three misses end it, the score is what was reached', () => {
  let s = startQuiz({ bank: BANK, mode: 'survival', seed: 5, now: 0 });
  assert.equal(s.questions.length, Math.min(BANK.length, SURVIVAL_CAP), 'survival plays the pool up to the cap');
  assert.equal(QUIZ_MODES.find((m) => m.id === 'survival').count, SURVIVAL_CAP);
  assert.equal(s.lives, 3);
  s = playAll(s, (i) => i < 4); // 4 right, then misses
  assert.equal(s.lives, 0);
  assert.equal(s.answers.length, 7);
  const sum = quizSummary(s);
  assert.equal(sum.correct, 4);
  assert.equal(sum.total, 7);
});

test('a session with no matching questions starts over', () => {
  const s = startQuiz({ bank: BANK, mode: 'practice', topics: ['none'], seed: 1, now: 5 });
  assert.equal(s.questions.length, 0);
  assert.ok(isOver(s, 5));
});

/* ---------- daily quiz ---------- */

test('daily quiz: same questions for a day, different topics, changes by day, same in both languages', () => {
  const day = '2026-11-23';
  const ids = dailyQuizIds(QUIZ_INDEX, day);
  assert.equal(ids.length, DAILY_QUIZ_SIZE);
  assert.deepEqual(dailyQuizIds([...QUIZ_INDEX].reverse(), day), ids, 'independent of file order');
  const topics = ids.map((id) => QUIZ_INDEX.find((x) => x.id === id).topic);
  assert.equal(new Set(topics).size, DAILY_QUIZ_SIZE, 'one question per topic');
  assert.notDeepEqual(dailyQuizIds(QUIZ_INDEX, '2026-11-24'), ids);
  // A question added later never changes a day before it joins, whatever its id or topic.
  const later = [...QUIZ_INDEX, { id: 'aaa-new', topic: 'oop', level: 'easy', since: '2026-12-10' }, { id: 'zz-new', topic: 'brand-new-topic', level: 'easy', since: '2026-12-10' }];
  for (let i = 0; i < 17; i++) {
    const d = new Date(Date.parse('2026-11-23T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
    assert.deepEqual(dailyQuizIds(later, d), dailyQuizIds(QUIZ_INDEX, d), d);
  }
  const load = (lang) => SOURCE.filter((x) => topicsFor(QUIZ_INDEX, ids).includes(x.topic)).map((x) => forLang(x, lang));
  const en = startDailyQuiz({ index: QUIZ_INDEX, questions: load('en'), day, now: 0 });
  const he = startDailyQuiz({ index: QUIZ_INDEX, questions: load('he'), day, now: 999 });
  assert.deepEqual(en.questions.map((x) => x.id), ids);
  assert.deepEqual(he.questions.map((x) => [x.id, x.answer, x.code]), en.questions.map((x) => [x.id, x.answer, x.code]), 'same questions and option order in Hebrew');
  assert.deepEqual(startDailyQuiz({ index: QUIZ_INDEX, questions: load('en'), day, now: 5 }).questions, en.questions, 'the same for everyone');
  assert.equal(en.daily, day);
  assert.equal(en.deadline, null);
  assert.equal(en.lives, null);
});

test('daily quiz falls back to repeats of a topic when there are fewer topics than slots', () => {
  const ids = dailyQuizIds(BANK, '2026-11-23');
  assert.equal(ids.length, DAILY_QUIZ_SIZE);
  assert.equal(new Set(ids).size, DAILY_QUIZ_SIZE);
});

test('exited questions leave the daily quiz on their exit day and stay in practice, sprint and survival', () => {
  const index = [
    { id: 't1-1', topic: 't1', since: '2026-11-23', until: '2026-11-26' },
    { id: 't2-1', topic: 't2', since: '2026-11-23', until: null },
    { id: 't3-1', topic: 't3', since: '2026-11-23', until: null },
    { id: 't4-1', topic: 't4', since: '2026-11-23', until: null },
    { id: 't5-1', topic: 't5', since: '2026-11-23', until: null },
    { id: 't6-1', topic: 't6', since: '2026-11-23', until: null },
  ];
  // Before exit day, t1-1 is still eligible; on and after exit day, it is excluded.
  let seenBefore = false;
  for (let i = 0; i < 3; i++) {
    const d = new Date(Date.parse('2026-11-23T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
    if (dailyQuizIds(index, d).includes('t1-1')) seenBefore = true;
  }
  assert.ok(seenBefore, 'exited question is eligible before its exit day');
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.parse('2026-11-26T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
    assert.ok(!dailyQuizIds(index, d).includes('t1-1'), `exited question picked on ${d}`);
  }
  // Exited questions remain playable in practice, sprint and survival.
  assert.ok(pickIds({ index, topics: ['t1'], seed: 1 }).includes('t1-1'));
  const exitedShipped = QUIZ_INDEX.filter((e) => e.until).map((e) => e.id);
  assert.ok(exitedShipped.length > 0);
  const allFreePlay = new Set(pickIds({ index: QUIZ_INDEX, seed: 1 }));
  for (const id of exitedShipped) assert.ok(allFreePlay.has(id), `${id} missing from free play`);
});

test('from DAILY_LANG_CAP_SINCE on, 365 days pick at most one capped language topic, 5 distinct topics and no exited id', () => {
  assert.equal(DAILY_LANG_CAP_SINCE, '2026-11-26');
  assert.ok(DAILY_CAPPED_TOPICS instanceof Set);
  assert.deepEqual([...DAILY_CAPPED_TOPICS].sort(), ['c-cpp', 'java', 'javascript', 'python']);
  assert.ok(!DAILY_CAPPED_TOPICS.has('bits'), 'bits stays exempt from the programming-language cap');
  const byId = new Map(QUIZ_INDEX.map((e) => [e.id, e]));
  let bitsWithCapped = 0;
  for (let i = 0; i < 365; i++) {
    const day = new Date(Date.parse(`${DAILY_LANG_CAP_SINCE}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10);
    const ids = dailyQuizIds(QUIZ_INDEX, day);
    assert.equal(ids.length, DAILY_QUIZ_SIZE, day);
    const topics = ids.map((id) => byId.get(id).topic);
    assert.equal(new Set(topics).size, DAILY_QUIZ_SIZE, `${day}: fill-in loop should never be needed`);
    const cappedCount = topics.filter((t) => DAILY_CAPPED_TOPICS.has(t)).length;
    assert.ok(cappedCount <= DAILY_LANG_CAP, `${day}: picked ${cappedCount} capped topics (${topics})`);
    if (cappedCount === 1 && topics.includes('bits')) bitsWithCapped++;
    for (const id of ids) {
      const entry = byId.get(id);
      assert.ok(!entry.until || day < entry.until, `${day}: picked exited question ${id} (until ${entry.until})`);
    }
  }
  assert.ok(bitsWithCapped > 0, 'bits can appear alongside a capped programming-language topic');
});

// Picks as played, captured before the rotation existed: they must never change.
const PLAYED_BEFORE_ROTATION = {
  '2026-12-02': ['networking-http-status-429-rate-limit', 'javascript-this-borrowed-method', 'operating-systems-context-switch-hidden-cost', 'security-client-sent-total', 'design-patterns-observer-many-reactions'],
  '2026-12-03': ['algorithms-subarray-sum-negatives', 'security-client-sent-total', 'java-constructor-param-shadows-field', 'oop-static-vs-instance-field', 'testing-shared-state-between-tests'],
  '2026-12-04': ['javascript-busy-loop-delays-timer', 'operating-systems-user-mode-no-hardware', 'testing-fake-repository', 'design-patterns-adapter-third-party-api', 'security-least-privilege-db'],
};

test('daily quiz: days before DAILY_NO_REPEAT_SINCE keep the picks they were played with', () => {
  assert.equal(DAILY_NO_REPEAT_SINCE, '2026-12-07');
  for (const [day, ids] of Object.entries(PLAYED_BEFORE_ROTATION)) assert.deepEqual(dailyQuizIds(QUIZ_INDEX, day), ids, day);
});

test('daily quiz: from DAILY_NO_REPEAT_SINCE on, no question comes back within two weeks, for two years', () => {
  const start = Date.parse(`${DAILY_NO_REPEAT_SINCE}T00:00:00Z`);
  const last = new Map();
  let longGaps = 0;
  let repeats = 0;
  for (let i = 0; i < 730; i++) {
    const day = new Date(start + i * 86400000).toISOString().slice(0, 10);
    const ids = dailyQuizIds(QUIZ_INDEX, day);
    assert.equal(new Set(ids).size, DAILY_QUIZ_SIZE, day);
    for (const id of ids) {
      if (last.has(id)) {
        const gap = i - last.get(id);
        assert.ok(gap > 14, `${day}: ${id} again after ${gap} days`);
        repeats++;
        if (gap > DAILY_REPEAT_GAP) longGaps++;
      }
      last.set(id, i);
    }
  }
  // Only the smallest topics ever come back inside DAILY_REPEAT_GAP days.
  assert.ok(longGaps / repeats > 0.9, `${longGaps} of ${repeats} repeats after more than ${DAILY_REPEAT_GAP} days`);
});

test('daily quiz: the rotation does not depend on which day is asked for first', () => {
  const day = '2027-03-01';
  const later = dailyQuizIds([...QUIZ_INDEX], day);
  const fresh = [...QUIZ_INDEX];
  for (let i = 0; i < 100; i++) dailyQuizIds(fresh, new Date(Date.parse('2026-11-23T00:00:00Z') + i * 86400000).toISOString().slice(0, 10));
  assert.deepEqual(dailyQuizIds(fresh, day), later);
  assert.deepEqual(dailyQuizIds([...QUIZ_INDEX].reverse(), day), later, 'independent of file order');
  // A day that is not a real calendar day still gets five questions instead of looping forever.
  assert.equal(dailyQuizIds(QUIZ_INDEX, '2027-02-31').length, DAILY_QUIZ_SIZE);
  assert.equal(dailyQuizIds(QUIZ_INDEX, 'not-a-day').length, DAILY_QUIZ_SIZE);
});

test('daily quiz numbers start at 1', () => {
  assert.equal(dailyQuizNumber('2026-11-23'), 1);
  assert.equal(dailyQuizNumber('2026-12-01'), 9);
});

/* ---------- progress ---------- */

test('recordSession counts answers, keeps the first daily result and the best per mode', () => {
  const ans = (id, correct) => ({ id, correct });
  let p = emptyQuizProgress();
  p = recordSession(p, { mode: 'practice', daily: null, answers: [ans('a-1', true), ans('a-2', false)] });
  p = recordSession(p, { mode: 'practice', daily: null, answers: [ans('a-1', false), ans('a-2', true), ans('a-3', true)] });
  assert.deepEqual(p.questions['a-1'], { seen: 2, correct: 1, last: false });
  assert.deepEqual(p.questions['a-2'], { seen: 2, correct: 1, last: true });
  assert.equal(p.best.practice, 2);
  assert.deepEqual([...masteredIds(p)].sort(), ['a-2', 'a-3']);

  p = recordSession(p, { mode: 'practice', daily: '2026-11-23', answers: [ans('b-1', true)] });
  p = recordSession(p, { mode: 'practice', daily: '2026-11-23', answers: [ans('b-1', true), ans('b-2', true)] });
  assert.deepEqual(p.daily['2026-11-23'], { correct: 1, total: 1, results: [true] }, 'a replay does not overwrite the day');
  assert.equal(p.best.practice, 2, 'the daily does not set a best');
});

test('topicProgress and dailyQuizStreak', () => {
  let p = emptyQuizProgress();
  p = recordSession(p, { mode: 'sprint', daily: null, answers: [{ id: 'a-1', correct: true }, { id: 'a-2', correct: false }] });
  const tp = topicProgress(p, BANK);
  assert.deepEqual(tp.get('a'), { total: 8, known: 1, seen: 2 });
  assert.deepEqual(tp.get('b'), { total: 8, known: 0, seen: 0 });
  p.daily = { '2026-11-21': { correct: 1, total: 5 }, '2026-11-22': { correct: 1, total: 5 } };
  assert.equal(dailyQuizStreak(p, new Date(2026, 10, 23, 9)), 2, 'today still open');
  p.daily['2026-11-23'] = { correct: 5, total: 5 };
  assert.equal(dailyQuizStreak(p, new Date(2026, 10, 23, 9)), 3);
  assert.equal(dailyQuizStreak(p, new Date(2026, 10, 25, 9)), 0);
});

test('normalizeQuizProgress survives junk', () => {
  assert.deepEqual(normalizeQuizProgress(null), emptyQuizProgress());
  assert.deepEqual(normalizeQuizProgress('x'), emptyQuizProgress());
  const p = normalizeQuizProgress({ questions: { ok: { seen: 1, correct: 1, last: 1 }, bad: { seen: 'x' } }, daily: { '2026-11-23': { correct: 3, total: 5 }, nope: { correct: 1, total: 1 } }, best: { sprint: 7, survival: 'x' } });
  assert.deepEqual(p, { questions: { ok: { seen: 1, correct: 1, last: true } }, daily: { '2026-11-23': { correct: 3, total: 5 } }, best: { sprint: 7 } });
});

/* ---------- daily quiz: sharing, server choices, board client ---------- */

test('a played question maps shown choices back to the authored order for the server', () => {
  const s = startQuiz({ bank: BANK, mode: 'practice', seed: 21, now: 0 });
  let cur = s;
  cur = answerQuestion(cur, 2, 1);
  cur = showNext(cur, 1);
  cur = answerQuestion(cur, cur.questions[1].answer, 2);
  const choices = authoredChoices(cur);
  for (const [i, c] of choices.entries()) {
    const played = cur.questions[i];
    const authored = BANK.find((q) => q.id === c.id);
    assert.equal(authored.options[c.choice], played.options[cur.answers[i].choice], 'same option text');
  }
  assert.equal(choices[1].choice, BANK.find((q) => q.id === choices[1].id).answer, 'a right answer maps to the authored key');
});

test('share text: squares in order, no spoilers, streak and rank when known, both languages', () => {
  const en = shareText({ number: 2, results: [true, false, true, true, true], streak: 3, rank: 4, players: 27, lang: 'en', url: 'https://site/#/quiz/daily' });
  assert.equal(en, 'Daily quiz #2 · 4/5\n🟩🟥🟩🟩🟩\n🔥 3-day streak · 🏆 #4 of 27\nCan you beat it? https://site/#/quiz/daily');
  const plain = shareText({ number: 1, results: [true, true], streak: 1, lang: 'en', url: 'u' });
  assert.equal(plain, 'Daily quiz #1 · 2/2\n🟩🟩\nCan you beat it? u', 'a 1-day streak and an unknown rank stay out');
  const he = shareText({ number: 2, results: [false], streak: 5, lang: 'he', url: 'u' });
  assert.match(he, /^חידון יומי #2 · 0\/1\n🟥\n🔥 רצף של 5 ימים\nאפשר לנסות בעצמך: u$/);
  assert.ok(!/[!–—]/.test(en + he));
});

test('the daily result keeps its squares, and old records without them still load', () => {
  const p = recordSession(emptyQuizProgress(), { mode: 'practice', daily: '2026-11-24', answers: [{ id: 'a', correct: true }, { id: 'b', correct: false }] });
  assert.deepEqual(p.daily['2026-11-24'], { correct: 1, total: 2, results: [true, false] });
  assert.deepEqual(normalizeQuizProgress({ daily: { '2026-11-23': { correct: 3, total: 5 } } }).daily['2026-11-23'], { correct: 3, total: 5 });
  assert.equal(normalizeQuizProgress({ daily: { '2026-11-23': { correct: 3, total: 5, results: ['x'] } } }).daily['2026-11-23'].results, undefined);
});

test('the first daily play is kept for the leaderboard, and a replay never replaces it', () => {
  const day = '2026-11-24';
  const play = { answers: [{ id: 'a', choice: 2 }, { id: 'b', choice: 0 }], ms: 61000 };
  const first = recordSession(emptyQuizProgress(), { mode: 'practice', daily: day, answers: [{ id: 'a', correct: true }, { id: 'b', correct: false }] }, play);
  assert.deepEqual(first.daily[day].play, play);
  const replay = recordSession(first, { mode: 'practice', daily: day, answers: [{ id: 'a', correct: true }, { id: 'b', correct: true }] }, { answers: [{ id: 'a', choice: 2 }, { id: 'b', choice: 1 }], ms: 5000 });
  assert.deepEqual(replay.daily[day].play, play, 'the server must get the first play, not a replay');
  assert.deepEqual(normalizeQuizProgress(JSON.parse(JSON.stringify(replay))).daily[day].play, play, 'survives storage');
  const bad = normalizeQuizProgress({ daily: { [day]: { correct: 1, total: 2, play: { answers: [{ id: 'a', choice: 'x' }], ms: 5 } } } });
  assert.equal(bad.daily[day].play, undefined);
});

test('board client: reads the board signed out, submits choices with the session, surfaces errors', async () => {
  const calls = [];
  let token = null;
  const account = { config: { supabaseUrl: 'https://p.supabase.co', supabaseAnonKey: 'anon', enabled: true }, accessToken: async () => token };
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (url.includes('/fail')) return new Response(JSON.stringify({ error: 'nope' }), { status: 500 });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  const board = createQuizBoard({ account, fetchImpl });
  assert.equal(board.available, true);
  await board.board('2026-11-24');
  assert.equal(calls[0].url, 'https://p.supabase.co/functions/v1/daily-quiz/board?day=2026-11-24');
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.headers.Authorization, undefined);
  token = 'jwt';
  await board.submit({ day: '2026-11-24', answers: [{ id: 'x', choice: 1 }], ms: 5 });
  assert.equal(calls[1].init.method, 'POST');
  assert.equal(calls[1].init.headers.Authorization, 'Bearer jwt');
  assert.deepEqual(JSON.parse(calls[1].init.body), { day: '2026-11-24', answers: [{ id: 'x', choice: 1 }], ms: 5 });
  await board.setName('Roy');
  assert.equal(calls[2].url, 'https://p.supabase.co/functions/v1/daily-quiz/name');
  assert.deepEqual(JSON.parse(calls[2].init.body), { name: 'Roy' });
  assert.equal(createQuizBoard({ account: { ...account, config: { ...account.config, enabled: false } }, fetchImpl }).available, false);
  const failing = createQuizBoard({ account: { ...account, config: { ...account.config, supabaseUrl: 'https://p/fail' } }, fetchImpl });
  await assert.rejects(failing.board('2026-11-24'), /nope/);
});

test('board client: sends the player\'s rest day for their own streak, and nothing when there is none', async () => {
  const calls = [];
  const account = { config: { supabaseUrl: 'https://p.supabase.co', supabaseAnonKey: 'anon', enabled: true }, accessToken: async () => 'jwt' };
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return new Response('{}', { status: 200 });
  };
  const board = createQuizBoard({ account, fetchImpl });
  await board.board('2026-11-24', { restDay: 6 });
  await board.board('2026-11-24', { restDay: null });
  await board.submit({ day: '2026-11-24', answers: [], ms: 1 }, { restDay: 0 });
  await board.submit({ day: '2026-11-24', answers: [], ms: 1 }, { restDay: null });
  assert.equal(calls[0].url, 'https://p.supabase.co/functions/v1/daily-quiz/board?day=2026-11-24&rest=6');
  assert.equal(calls[1].url, 'https://p.supabase.co/functions/v1/daily-quiz/board?day=2026-11-24');
  assert.deepEqual(JSON.parse(calls[2].init.body), { day: '2026-11-24', answers: [], ms: 1, restDay: 0 });
  assert.deepEqual(JSON.parse(calls[3].init.body), { day: '2026-11-24', answers: [], ms: 1 });
});

test('dailyQuizAccess: signed in to play where the site has accounts, open where it has none', () => {
  assert.equal(dailyQuizAccess({ accounts: true, status: 'signed-in' }), 'play');
  assert.equal(dailyQuizAccess({ accounts: true, status: 'signed-out' }), 'sign-in');
  assert.equal(dailyQuizAccess({ accounts: true, status: 'loading' }), 'wait', 'a stored session is still being checked');
  assert.equal(dailyQuizAccess({ accounts: true }), 'sign-in', 'no account service yet: ask, never play unchecked');
  assert.equal(dailyQuizAccess({ accounts: false, status: 'off' }), 'play', 'no way to sign in, so no gate');
});

test('dailyQuizAccess: Livia Ghost plays without signing in, since nothing reaches the board', () => {
  assert.equal(dailyQuizAccess({ accounts: true, status: 'signed-out', ghost: true }), 'play');
  assert.equal(dailyQuizAccess({ accounts: true, status: 'loading', ghost: true }), 'play');
  assert.equal(dailyQuizAccess({ accounts: true, status: 'signed-out', ghost: false }), 'sign-in');
});

test('recordSession in Livia Ghost: the daily result is kept, marked ghost, with no play to send', () => {
  const session = { mode: 'practice', daily: '2026-12-01', answers: [{ id: 'a-0', correct: true }, { id: 'a-1', correct: false }] };
  const play = { answers: [{ id: 'a-0', choice: 0 }, { id: 'a-1', choice: 2 }], ms: 9000 };
  const p = recordSession(emptyQuizProgress(), session, play, { ghost: true });
  assert.deepEqual(p.daily['2026-12-01'], { correct: 1, total: 2, results: [true, false], ghost: true });
  assert.equal(p.questions['a-0'].correct, 1, 'answers still count toward what the player knows');
  // A replay with the ghost off does not turn the day into a board play.
  const again = recordSession(p, session, play);
  assert.deepEqual(again.daily['2026-12-01'], p.daily['2026-12-01']);
  // Off by default: the play is stored as before.
  assert.deepEqual(recordSession(emptyQuizProgress(), session, play).daily['2026-12-01'].play, play);
});

test('normalizeQuizProgress keeps the ghost mark and drops any play stored beside it', () => {
  const raw = { daily: { '2026-12-01': { correct: 3, total: 5, ghost: true, play: { answers: [{ id: 'x', choice: 1 }], ms: 5 } }, '2026-11-30': { correct: 2, total: 5, ghost: 'yes' } } };
  const p = normalizeQuizProgress(raw);
  assert.deepEqual(p.daily['2026-12-01'], { correct: 3, total: 5, ghost: true });
  assert.equal(p.daily['2026-11-30'].ghost, undefined, 'only a real true counts');
});

test('boardView: everyone sees the whole board; a Livia Ghost player sees the podium and how many are hidden', () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({ rank: i + 1, name: `P${i + 1}` }));
  assert.deepEqual(boardView(rows, { ghost: false }), { shown: rows, hidden: 0 });
  const ghost = boardView(rows, { ghost: true });
  assert.equal(GHOST_PODIUM, 3);
  assert.deepEqual(ghost.shown.map((r) => r.name), ['P1', 'P2', 'P3']);
  assert.equal(ghost.hidden, 4);
  assert.ok(!ghost.shown.some((r) => r.name === 'P4'), 'hidden rows never reach the page');
  assert.deepEqual(boardView(rows.slice(0, 2), { ghost: true }), { shown: rows.slice(0, 2), hidden: 0 }, 'a small board has nothing to hide');
  assert.deepEqual(boardView([], { ghost: true }), { shown: [], hidden: 0 });
});
