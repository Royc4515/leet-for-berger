/**
 * Topic guide (#/learn/<topic>, docs/GAP_PLAN.md part 3): teaches one taxonomy topic from zero to
 * its first problem, then lists the topic's problems from the essential path with your progress.
 * Drawn in the site language; the code is the same in both. Content: src/js/data/guides/<topic>.json
 * (data/guides.js describes and validates it).
 */
import { h, mount, difficulty, stateBlock, loadingState, hexMark, segmented, tp, pageLang } from '../dom.js';
import { pageHead } from '../page-head.js';
import { siteFooter } from '../footer.js';
import { catalogEntry } from '../../problems/index.js';
import { conceptLabel, TIER_TITLES_HE } from '../../data/learning-path.js';
import { loadPath } from '../../data/path-loader.js';
import { loadGuide } from '../../data/guide-loader.js';
import { GUIDE_SECTIONS, guideTopic, hasGuide, guideHash, guideProblems, proseRuns, patternSnippets } from '../../data/guides.js';
import { TOPICS } from '../../data/taxonomy.js';

const STATUS_LABEL = { solved: 'Solved', assisted: 'Assisted', attempted: 'Attempted' };
const STATUS_LABEL_HE = { solved: 'נפתרה', assisted: 'נפתרה עם עזרה', attempted: 'ניסית' };
// The code tab the reader chose last (per device, a convenience only: the page works without it).
const LANG_KEY = 'lfb:guide-code';

/** Prose with its `inline code` as <code> text nodes, and its bidi runs isolated in Hebrew (guides.js proseRuns). */
const prose = (text) =>
  proseRuns(text, pageLang()).map((run) => {
    const parts = run.parts.map((p) => (p.code ? h('code', {}, p.text) : p.text));
    return run.ltr ? h('bdi', { dir: 'ltr' }, parts) : parts;
  });
const heading = (id) => {
  const s = GUIDE_SECTIONS.find((x) => x.id === id);
  return tp(s.en, s.he);
};
const topicTitle = (id) => TOPICS.find((t) => t.id === id)?.title ?? id;

function readLang() {
  try {
    return localStorage.getItem(LANG_KEY) === 'py' ? 'py' : 'js';
  } catch {
    return 'js';
  }
}
function saveLang(lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Storage blocked (private mode): the choice lasts for this page only.
  }
}

/** A problem's status as on the path page: solved, assisted (solution revealed), attempted or new. */
function problemStatus(state, id) {
  const s = state.problems[id];
  return s?.status === 'solved' ? (s.revealed ? 'assisted' : 'solved') : s ? 'attempted' : 'todo';
}

function statusPill(status) {
  const word = tp(STATUS_LABEL, STATUS_LABEL_HE)[status];
  return h(`span.status-pill.s-${status}`, {}, hexMark(status), word ? h('span.status-word', {}, word) : h('span.sr-only', {}, tp('Not started', 'עוד לא התחלת')));
}

/**
 * @param {HTMLElement} root
 * @param {{ store: any, topic: string }} opts
 * @returns {() => void} cleanup
 */
export function renderGuide(root, { store, topic }) {
  let disposed = false;
  let guide = null;
  let problems = [];
  let codeLang = readLang();
  const t = guideTopic(topic);

  if (!t || !hasGuide(topic)) {
    mount(
      root,
      h(
        'div.page.page-narrow',
        {},
        stateBlock({
          title: t ? tp(`No guide for ${t.title} yet`, `עדיין אין מדריך ל-${t.title}`) : tp('Not found', 'לא נמצא'),
          body: t
            ? tp('Guides arrive topic by topic, in the order of the learning path. The topic and its problems are on the map.', 'המדריכים נוספים נושא אחרי נושא, לפי סדר מסלול הלמידה. הנושא והבעיות שלו נמצאים במפה.')
            : tp('There is no topic by that name.', 'אין נושא בשם הזה.'),
          headingTag: 'h1',
          action: { label: tp('Open the map', 'פתיחת המפה'), href: t ? `#/map/${t.id}` : '#/map' },
        }),
        siteFooter(),
      ),
    );
    return () => {};
  }

  mount(root, h('div.page.page-narrow', {}, loadingState({ label: tp('Loading the guide...', 'טוען את המדריך…') })));

  // Kept between renders so a progress change redraws only the problem list.
  const problemList = h('ol.path-problems.guide-problems');
  function drawProblems() {
    const state = store.get();
    const next = problems.find((p) => problemStatus(state, p.id) !== 'solved' && problemStatus(state, p.id) !== 'assisted');
    mount(
      problemList,
      problems.map((p) =>
        h(
          `li${p === next ? '.is-next' : ''}`,
          {},
          h(
            'a.path-row',
            { href: `#/problem/${p.id}` },
            h('span.path-row-status', {}, statusPill(problemStatus(state, p.id))),
            h('span.path-row-title', {}, catalogEntry(p.id)?.title ?? p.id, p === next ? h('span.tag.path-next-tag', {}, tp('Next up', 'הבאה בתור')) : null),
            h('span.path-concept', {}, conceptLabel(p.concept)),
            h('span.path-row-diff', {}, difficulty(p.difficulty)),
          ),
        ),
      ),
    );
    return next;
  }

  /** The JavaScript / Python switch: one choice for every pattern on the page. */
  function codeSwitch() {
    const langs = patternSnippets(guide, t.concepts[0]);
    if (langs.length < 2) return null;
    return segmented({ label: tp('Code language', 'שפת הקוד'), options: langs.map((l) => ({ value: l.lang, label: l.label })), value: codeLang, onChange: setLang });
  }

  function setLang(lang) {
    codeLang = lang;
    saveLang(lang);
    for (const pre of root.querySelectorAll('.guide-code')) pre.hidden = pre.dataset.lang !== lang;
  }

  function pattern(concept, i, text) {
    const p = text.patterns[concept];
    const snippets = patternSnippets(guide, concept);
    const single = snippets.length === 1;
    return h(
      'section.guide-pattern',
      { 'aria-labelledby': `guide-p-${concept}` },
      h('h3', { id: `guide-p-${concept}` }, h('span.guide-num', { 'aria-hidden': 'true' }, `${i + 1}`), p.title),
      p.body.map((para) => h('p', {}, prose(para))),
      snippets.map((s) =>
        h(
          'pre.guide-code',
          { 'data-lang': s.lang, hidden: !single && s.lang !== codeLang, translate: 'no', tabindex: '0', role: 'region', 'aria-label': `${p.title}: ${s.label}` },
          h('code', {}, s.code),
        ),
      ),
    );
  }

  function render(path) {
    const text = guide[pageLang()];
    const next = drawProblems();
    const builtOn = t.prereqs.map((id, i) => [i ? ', ' : '', h('a', { href: hasGuide(id) ? guideHash(id) : `#/map/${id}` }, topicTitle(id))]);
    const list = (items) => h('ul.guide-list', {}, items.map((li) => h('li', {}, prose(li))));
    const section = (id, ...body) => h(`section.guide-section.guide-${id}`, { 'aria-labelledby': `guide-${id}` }, h('h2', { id: `guide-${id}` }, heading(id)), ...body);
    mount(
      root,
      h(
        'div.page.page-narrow.guide-page',
        {},
        pageHead({
          eyebrow: tp(`Guide · Tier ${t.tier + 1}: ${path.find((x) => x.tier === t.tier)?.title ?? ''}`, `מדריך · שלב ${t.tier + 1}: ${TIER_TITLES_HE[t.tier] ?? ''}`),
          title: t.title,
          sub: h('p', {}, prose(text.summary)),
          actions: [
            next ? h('a.btn.btn-primary', { href: `#/problem/${next.id}` }, tp('Start practising', 'להתחיל לתרגל')) : null,
            h('a.btn.btn-ghost.btn-sm', { href: `#/map/${t.id}` }, tp('See it on the map', 'לראות במפה')),
          ],
        }),
        t.prereqs.length ? h('p.hint-text.guide-prereqs', {}, tp('Builds on ', 'נשען על '), builtOn) : null,
        section('why', text.why.map((para) => h('p', {}, prose(para)))),
        section('idea', text.idea.map((para) => h('p', {}, prose(para)))),
        section('patterns', codeSwitch(), t.concepts.map((c, i) => pattern(c, i, text))),
        section('recognise', list(text.recognise)),
        section('mistakes', list(text.mistakes)),
        section(
          'problems',
          h('p.hint-text', {}, tp(`${problems.length} problems from the learning path, easiest first.`, `${problems.length} בעיות ממסלול הלמידה, מהקלה לקשה.`), ' ', h('a', { href: '#/path' }, tp('The whole path', 'המסלול המלא'))),
          problemList,
        ),
        siteFooter(),
      ),
    );
  }

  Promise.all([loadGuide(topic).catch(() => null), loadPath()]).then(([g, path]) => {
    if (disposed) return;
    if (!g || !path) {
      mount(
        root,
        h(
          'div.page.page-narrow',
          {},
          stateBlock({
            title: tp('Could not load the guide', 'לא הצלחנו לטעון את המדריך'),
            body: tp('Check your connection and reload.', 'כדאי לבדוק את החיבור ולטעון מחדש.'),
            kind: 'error',
            headingTag: 'h1',
            action: { label: tp('Reload', 'לטעון מחדש'), onClick: () => location.reload() },
          }),
          siteFooter(),
        ),
      );
      return;
    }
    guide = g;
    problems = guideProblems(path, topic);
    render(path);
  });
  const unsub = store.subscribe(() => guide && drawProblems());
  return () => {
    disposed = true;
    unsub();
  };
}
