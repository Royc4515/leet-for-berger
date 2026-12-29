/**
 * Topic guides as static pages for search engines (docs/GAP_PLAN.md part 3). The app draws a guide
 * behind a hash (#/learn/<topic>), which a crawler sees as the home page; these files carry the same
 * text as real documents, one per topic and language, and send readers into the app to practise.
 * Written on deploy by build-share-pages.mjs, listed in the sitemap, never committed.
 *
 *   learn/<topic>.html     English (lang="en")
 *   learn/<topic>.he.html  Hebrew (lang="he", dir="rtl"), the two linked by hreflang
 *
 * Pure apart from writeGuidePages: the HTML is built from the guide file, the essential path and
 * the catalog, so the static page and the app page cannot drift.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { GUIDED_TOPICS, GUIDE_SECTIONS, guideTopic, guideProblems, patternSnippets, proseRuns } from '../../src/js/data/guides.js';
import { conceptLabel, TIER_TITLES_HE } from '../../src/js/data/learning-path.js';

const LANGS = ['en', 'he'];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fileOf = (topic, lang) => `learn/${topic}${lang === 'he' ? '.he' : ''}.html`;
const DIFFICULTY_HE = { Easy: 'קלה', Medium: 'בינונית', Hard: 'קשה' };

/**
 * The guide pages' paths under the site, for the sitemap: both languages of every guided topic.
 * @param {ReadonlyArray<string>} [topics]
 * @returns {string[]}
 */
export function guidePagePaths(topics = GUIDED_TOPICS) {
  return topics.flatMap((t) => LANGS.map((l) => fileOf(t, l)));
}

/** A line of prose as HTML: code in <code>, Hebrew bidi runs in <bdi dir="ltr">. */
function proseHtml(text, lang) {
  return proseRuns(text, lang)
    .map((run) => {
      const inner = run.parts.map((p) => (p.code ? `<code>${esc(p.text)}</code>` : esc(p.text))).join('');
      return run.ltr ? `<bdi dir="ltr">${inner}</bdi>` : inner;
    })
    .join('');
}

/** Prose without its backticks: the meta description. */
const plain = (text) => text.replace(/`/g, '');

/**
 * One guide page.
 * @param {{ guide: any, topic: string, path: any[], titleOf: (id: string) => string, lang: 'en'|'he', siteUrl: string }} opts
 * @returns {string} the HTML document
 */
export function guidePageHtml({ guide, topic, path, titleOf, lang, siteUrl }) {
  const t = guideTopic(topic);
  if (!t) throw new Error(`guide page: ${topic} is not a taxonomy topic`);
  const he = lang === 'he';
  const L = (en, hebrew) => (he ? hebrew : en);
  const text = guide[lang];
  const p = (s) => proseHtml(s, lang);
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  const abs = (l) => new URL(fileOf(topic, l), base).href;
  const heading = (id) => {
    const s = GUIDE_SECTIONS.find((x) => x.id === id);
    return esc(he ? s.he : s.en);
  };
  const tierTitle = he ? TIER_TITLES_HE[t.tier] : path.find((x) => x.tier === t.tier)?.title;
  const problems = guideProblems(path, topic);
  const title = L(`${t.title} guide`, `מדריך ${t.title}`);
  const app = `../#/learn/${topic}`;

  const patterns = t.concepts
    .map((c, i) => {
      const pat = text.patterns[c];
      const code = patternSnippets(guide, c)
        .map((s) => `<p class="guide-code-label">${esc(s.label)}</p>\n<pre class="guide-code" translate="no" tabindex="0" role="region" aria-label="${esc(pat.title)}: ${esc(s.label)}"><code>${esc(s.code)}</code></pre>`)
        .join('\n');
      return `<section class="guide-pattern" aria-labelledby="p-${c}">
<h3 id="p-${c}"><span class="guide-num" aria-hidden="true">${i + 1}</span>${esc(pat.title)}</h3>
${pat.body.map((b) => `<p>${p(b)}</p>`).join('\n')}
${code}
</section>`;
    })
    .join('\n');

  const problemList = problems
    .map(
      (pr) =>
        `<li><a class="guide-static-row" href="../#/problem/${esc(pr.id)}"><span class="path-row-title">${esc(titleOf(pr.id))}</span><span class="path-concept">${esc(conceptLabel(pr.concept))}</span><span class="difficulty diff-${pr.difficulty.toLowerCase()}">${esc(he ? DIFFICULTY_HE[pr.difficulty] ?? pr.difficulty : pr.difficulty)}</span></a></li>`,
    )
    .join('\n');

  const builtOn = t.prereqs.length
    ? `<p class="hint-text guide-prereqs">${L('Builds on ', 'נשען על ')}${t.prereqs
        .map((id) => (GUIDED_TOPICS.includes(id) ? `<a href="${esc(fileOf(id, lang).replace('learn/', ''))}">${esc(guideTopic(id).title)}</a>` : esc(guideTopic(id)?.title ?? id)))
        .join(', ')}</p>`
    : '';

  return `<!doctype html>
<html lang="${lang}" dir="${he ? 'rtl' : 'ltr'}" data-lang-fixed>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="dark light" />
    <meta name="description" content="${esc(plain(text.summary))}" />
    <title>${esc(title)} - Leet-For-Berger</title>
    <link rel="canonical" href="${abs(lang)}" />
    <link rel="alternate" hreflang="en" href="${abs('en')}" />
    <link rel="alternate" hreflang="he" href="${abs('he')}" />
    <link rel="alternate" hreflang="x-default" href="${abs('en')}" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(plain(text.summary))}" />
    <meta property="og:url" content="${abs(lang)}" />
    <link rel="icon" href="../src/brand/favicon.svg" type="image/svg+xml" />
    <meta name="theme-color" content="#100f0d" />
    <!-- Before the stylesheet: the saved theme before the first paint. The language is fixed (data-lang-fixed). -->
    <script src="../src/js/lang-boot.js"></script>
    <script src="../src/js/theme-boot.js"></script>
    <link rel="stylesheet" href="../src/css/app.css" />
  </head>
  <body>
    <a class="skip-link" href="#view">${L('Skip to content', 'דילוג לתוכן')}</a>
    <header class="app-header">
      <a class="brand" href="../#/" aria-label="${L('Leet-For-Berger home', 'Leet-For-Berger, דף הבית')}">
        <svg class="brand-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 21.1 6.75v10.5L12 22.5 2.9 17.25V6.75Z" fill="#f3a93c"/><path d="M12 6.2 16.5 8.8v5.2L12 16.6 7.5 14V8.8Z" fill="#100f0d"/><path d="M12 9.3 13.8 10.35v2.1L12 13.5l-1.8-1.05v-2.1Z" fill="#f3a93c"/></svg>
        <span class="brand-name">Leet<span>-For-</span>Berger</span>
      </a>
      <div class="header-right">
        <a class="btn btn-ghost btn-sm" href="${esc(fileOf(topic, he ? 'en' : 'he').replace('learn/', ''))}" hreflang="${he ? 'en' : 'he'}" lang="${he ? 'en' : 'he'}">${he ? 'English' : 'עברית'}</a>
        <a class="btn btn-ghost btn-sm" href="../#/">${L('Open the app', 'לאתר')}</a>
      </div>
    </header>
    <main id="view" class="view" tabindex="-1">
      <article class="page page-narrow guide-page">
        <header class="page-head page-head-display">
          <div class="page-head-text">
            <p class="eyebrow">${esc(L(`Guide · Tier ${t.tier + 1}: ${tierTitle ?? ''}`, `מדריך · שלב ${t.tier + 1}: ${tierTitle ?? ''}`))}</p>
            <h1>${esc(t.title)}</h1>
            <p class="page-sub">${p(text.summary)}</p>
          </div>
          <div class="page-head-actions"><a class="btn btn-primary" href="${app}">${L('Practise it in the app', 'לתרגל באתר')}</a></div>
        </header>
        ${builtOn}
        <section class="guide-section guide-why" aria-labelledby="why"><h2 id="why">${heading('why')}</h2>
${text.why.map((x) => `<p>${p(x)}</p>`).join('\n')}
        </section>
        <section class="guide-section guide-idea" aria-labelledby="idea"><h2 id="idea">${heading('idea')}</h2>
${text.idea.map((x) => `<p>${p(x)}</p>`).join('\n')}
        </section>
        <section class="guide-section guide-patterns" aria-labelledby="patterns"><h2 id="patterns">${heading('patterns')}</h2>
${patterns}
        </section>
        <section class="guide-section guide-recognise" aria-labelledby="recognise"><h2 id="recognise">${heading('recognise')}</h2>
<ul class="guide-list">${text.recognise.map((x) => `<li>${p(x)}</li>`).join('')}</ul>
        </section>
        <section class="guide-section guide-mistakes" aria-labelledby="mistakes"><h2 id="mistakes">${heading('mistakes')}</h2>
<ul class="guide-list">${text.mistakes.map((x) => `<li>${p(x)}</li>`).join('')}</ul>
        </section>
        <section class="guide-section guide-problems-section" aria-labelledby="problems"><h2 id="problems">${heading('problems')}</h2>
<p class="hint-text">${esc(L(`${problems.length} problems from the learning path, easiest first. Each opens in the editor with 15 tests.`, `${problems.length} בעיות ממסלול הלמידה, מהקלה לקשה. כל אחת נפתחת בעורך עם 15 בדיקות.`))}</p>
<ol class="guide-static-problems">
${problemList}
</ol>
        </section>
      </article>
    </main>
  </body>
</html>
`;
}

/**
 * Writes every guide page into the site being published.
 * @param {{ root: string, out: string, siteUrl: string, catalog: Array<{ id: string, title: string }> }} opts
 *   root: the repository root; out: the output directory (_site); catalog: src/js/problems/catalog.js
 * @returns {string[]} the written paths, relative to out
 */
export function writeGuidePages({ root, out, siteUrl, catalog }) {
  const read = (rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));
  const path = read('src/js/data/essential-path.json');
  const titles = new Map(catalog.map((e) => [e.id, e.title]));
  const titleOf = (id) => titles.get(id) ?? id;
  mkdirSync(join(out, 'learn'), { recursive: true });
  const written = [];
  for (const topic of GUIDED_TOPICS) {
    const guide = read(`src/js/data/guides/${topic}.json`);
    for (const lang of LANGS) {
      writeFileSync(join(out, fileOf(topic, lang)), guidePageHtml({ guide, topic, path, titleOf, lang, siteUrl }));
      written.push(fileOf(topic, lang));
    }
  }
  return written;
}
