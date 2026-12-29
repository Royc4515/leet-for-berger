#!/usr/bin/env node
/**
 * End-to-end smoke test (Playwright, Chromium).
 * Exercises the real browser paths unit tests cannot: Monaco, Web Workers, Pyodide,
 * resizers, routing, lockdown. Fails on ANY console error or uncaught page error.
 *
 * Usage: node e2e/smoke.mjs [--no-python] [--shots=dir]
 */
import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { startServer } from '../scripts/serve.mjs';
import { startFakeRunner } from './fake-runner.mjs';
import { loadProblem } from '../src/js/problems/index.js';
import { TOURS } from '../src/js/data/tours.js';
import { THEME_QUIPS } from '../src/js/data/theme-quips.js';
import { ABOUT_SECTIONS, aboutContent, aboutStatusCopy, heroProgressLine } from '../src/js/data/about.js';

const args = new Set(process.argv.slice(2));
const skipPython = args.has('--no-python');
const shotsDir = [...args].find((a) => a.startsWith('--shots='))?.split('=')[1];
const PORT = 5199;
const BASE = `http://localhost:${PORT}/`;

const server = await startServer(PORT);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined, executablePath: process.env.PW_EXECUTABLE || undefined });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
// src/js/config.js points at the live runner; the smoke test must not depend on it or spend its
// free quota, so the main page runs with the runner unset (editor-only), as a fork without one would.
// Same for accounts: the main page runs without the live Supabase project; a stubbed step covers sign-in.
await page.addInitScript(() => {
  window.LFB_REMOTE_RUNNER_URL = '';
  window.LFB_SUPABASE_URL = '';
  window.LFB_SUPABASE_ANON_KEY = '';
  // Longest main-thread task, read after the dashboard renders (ADR 0008: it used to be one 12 s task).
  window.__lfbLongestTask = 0;
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__lfbLongestTask = Math.max(window.__lfbLongestTask, e.duration);
    }).observe({ type: 'longtask', buffered: true });
  } catch {
    // longtask is Chromium-only; the number is informational.
  }
});
// Guided tours (data/tours.js) open on a first visit. Every context except the fresh-visit step and
// the tour steps starts with them seen, so a tour never covers what a step is testing.
const ALL_TOURS_SEEN = JSON.stringify(Object.fromEntries(Object.keys(TOURS).map((id) => [id, '2026-01-01'])));
const SEEN_TOURS = (seen) => localStorage.setItem('lfb:tours:v1', seen);
// Sign-in and reminders offers (ui/nudges.js) come after an Accepted solve; contexts that test
// something else with accounts on start with every offer already spent, so no dialog covers them.
const NUDGES_SPENT = () => localStorage.setItem('lfb:nudges:v1', JSON.stringify({ signin: { count: 9, at: 1 }, push: { count: 9, at: 1 }, welcome: { count: 1, at: 9e15 }, problem: { count: 1, at: 9e15 }, bannerHiddenUntil: { signin: 9e15, push: 9e15 } }));
// Share buttons (ui/share.js): headless Chromium has no share sheet, so they copy; the copy is
// caught here instead of touching the real clipboard.
const stubShare = () =>
  page.evaluate(() => {
    window.__shared = null;
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    navigator.clipboard.writeText = async (t) => {
      window.__shared = t;
    };
  });
await page.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
// Problem modules load one at a time, when a problem opens (ADR 0008); count what the page fetched.
const PROBLEM_MODULE = /\/problems\/[^/]+\/problem\.js(\?|$)/;
const problemModules = [];
page.on('request', (r) => PROBLEM_MODULE.test(r.url()) && problemModules.push(r.url()));
const DASHBOARD_BUDGET_MS = 4000;
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(`console (during step ${step}): ${m.text()}`));
page.on('pageerror', (e) => errors.push(`pageerror (during step ${step}): ${e.message}${process.env.E2E_STACKS ? '\n' + e.stack : ''}`));
if (shotsDir) await mkdir(shotsDir, { recursive: true });
const shot = async (name) => {
  if (!shotsDir) return;
  await page.waitForTimeout(400); // let the entry animation finish so shots are not half-faded
  await page.screenshot({ path: `${shotsDir}/${name}.png` });
};

let step = 0;
async function check(name, fn) {
  step++;
  try {
    await fn();
    console.log(`ok ${step} - ${name}`);
  } catch (err) {
    console.log(`not ok ${step} - ${name}\n  ${err.message.split('\n')[0]}`);
    await shot(`FAIL-${step}`);
    throw err;
  }
}
const expectText = async (sel, re, timeout = 15000) => {
  await page.waitForFunction(([s, src]) => new RegExp(src).test(document.querySelector(s)?.textContent ?? ''), [sel, re.source], { timeout });
};
// A route change cross-fades (View Transitions); hit-testing by coordinates waits for the live page.
const settled = (p = page) => p.waitForFunction(() => !document.documentElement.dataset.transition, null, { timeout: 5000 });
/** The map's camera has come to rest (no flight, drag or zoom in progress); then reads `fn` in the page. */
const mapAt = async (p, fn, arg) => {
  await p.waitForFunction(
    () => {
      const c = document.querySelector('.map-canvas[data-lod]');
      // The view has taken the address (hashchange lands a task after the hash changes) and rests.
      return c && c.dataset.at === (location.hash.startsWith('#/map') ? location.hash : c.dataset.at) && !c.classList.contains('is-moving');
    },
    null,
    { timeout: 8000 },
  );
  // Names fade in on the next frame.
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return p.evaluate(fn, arg);
};
/** Whether an element's box sits inside the map canvas (1 px of rounding allowed). */
const inCanvas = (p, sel) =>
  p.evaluate((s) => {
    const c = document.querySelector('.map-canvas').getBoundingClientRect();
    const r = document.querySelector(s).getBoundingClientRect();
    return r.left >= c.left - 1 && r.top >= c.top - 1 && r.right <= c.right + 1 && r.bottom <= c.bottom + 1;
  }, sel);
const expectDialog = (p, re) =>
  p.waitForFunction((src) => new RegExp(src).test(document.querySelector('dialog.modal')?.textContent ?? ''), re.source, { timeout: 5000 });
const setCode = (code) => page.evaluate((c) => window.monaco.editor.getModels()[0].setValue(c), code);
const revealSolution = async (p = page) => {
  const before = await p.evaluate(() => window.monaco.editor.getModels().map((m) => m.getValue()).join('\n'));
  await p.click('button[data-action="reveal"]');
  await p.click('dialog.modal button:has-text("Reveal")');
  await p.waitForFunction(
    (prev) => window.monaco.editor.getModels().map((m) => m.getValue()).join('\n') !== prev,
    before,
    { timeout: 15000 },
  );
};

try {
  await check('a fresh visit to #/ loads no workspace, runner program builder or supabase-js, and the dashboard renders', async () => {
    // Shipped auth config (live Supabase project) on purpose: that is the visitor who used to pay for supabase-js.
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const fresh = await ctx.newPage();
    const urls = [];
    fresh.on('request', (r) => urls.push(r.url()));
    fresh.on('console', (m) => m.type() === 'error' && errors.push(`console (fresh page): ${m.text()}`));
    fresh.on('pageerror', (e) => errors.push(`pageerror (fresh page): ${e.message}`));
    await fresh.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
    });
    await fresh.goto(`${BASE}#/`);
    await fresh.waitForSelector('.problem-table tbody tr a.problem-link');
    const ms = await fresh.evaluate(() => performance.now());
    await fresh.waitForTimeout(800);
    const bad = urls.filter((u) => /ui\/views\/workspace\.js|engine\/programs\/build\.js|supabase-js/.test(u));
    if (bad.length) throw new Error(`loaded on a fresh #/: ${bad.join(', ')}`);
    const fontFamilies = await fresh.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/['"]/g, ''));
    });
    if (!fontFamilies.includes('Inter') || !fontFamilies.includes('JetBrains Mono')) {
      throw new Error(`expected Inter and JetBrains Mono to be loaded, got: ${[...new Set(fontFamilies)].join(', ')}`);
    }
    const externalFonts = urls.filter((u) => /\.woff2(\?|$)/.test(u) && !u.startsWith(BASE));
    if (externalFonts.length) throw new Error(`external woff2 requests: ${externalFonts.join(', ')}`);
    const modules = urls.filter((u) => u.startsWith(BASE) && u.endsWith('.js')).length;
    console.log(`  # fresh #/: ${modules} local modules, ${urls.length} requests, dashboard ready in ${Math.round(ms)} ms`);
    await ctx.close();
  });

  await check('dashboard renders start block, filters, Clear filters empty state and problem bank, without loading any problem module', async () => {
    await page.goto(BASE);
    await page.waitForSelector('.problem-table tbody tr a.problem-link');
    await page.waitForSelector('.today-card .today-cta');
    const { ready, longest } = await page.evaluate(() => ({ ready: performance.now(), longest: window.__lfbLongestTask }));
    if (problemModules.length) throw new Error(`the dashboard fetched ${problemModules.length} problem modules, e.g. ${problemModules[0]}`);
    console.log(`  # dashboard ready in ${Math.round(ready)} ms (budget ${DASHBOARD_BUDGET_MS}), longest task ${Math.round(longest)} ms`);
    if (ready > DASHBOARD_BUDGET_MS) throw new Error(`dashboard took ${Math.round(ready)} ms, budget ${DASHBOARD_BUDGET_MS} ms`);
    // Guest home (docs/archive/SITEWIDE_LOOK_PLAN.md D7): the headline, the 15-case preview, the learning
    // path as the one primary step, and Solve today stepped down to secondary.
    await expectText('.stats-row.stats-empty .guest-title', /Practice coding interviews/);
    const guest = await page.evaluate(() => ({
      cells: document.querySelectorAll('.judge-cell').length,
      visible: document.querySelectorAll('.judge-cell.is-visible').length,
      label: document.querySelector('.judge-cells')?.getAttribute('aria-label'),
      primary: [...document.querySelectorAll('#view .btn-primary')].map((b) => b.getAttribute('href')),
      solve: document.querySelector('.today-cta')?.classList.contains('btn-secondary'),
    }));
    if (guest.cells !== 15 || guest.visible !== 5 || !/15 tests/.test(guest.label ?? '')) throw new Error(`guest judge preview: ${JSON.stringify(guest)}`);
    if (guest.primary.length !== 1 || guest.primary[0] !== '#/path') throw new Error(`expected the learning path as the one primary button, got ${JSON.stringify(guest.primary)}`);
    if (!guest.solve) throw new Error('Solve today is still primary on the guest home');
    await shot('01-dashboard');

    // Topic disclosure, result count, empty state with Clear filters restoring the full list.
    // The list streams in after the first screenful (aria-busy while it fills).
    const filled = () => page.waitForSelector('.dashboard-table tbody:not([aria-busy])');
    await filled();
    const totalRows = await page.locator('.dashboard-table tbody tr').count();
    await page.click('.topic-toggle');
    await page.waitForSelector('#dashboard-topics:not([hidden])');
    if (await page.evaluate(() => document.querySelector('.topic-toggle').hasAttribute('aria-pressed'))) {
      throw new Error('topic toggle should be a disclosure only (no aria-pressed)');
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('#dashboard-topics', { state: 'hidden' });
    await page.click('.topic-toggle');
    await page.waitForSelector('#dashboard-topics:not([hidden])');
    await page.click('#dashboard-topics .chip:has-text("Graphs")');
    await expectText('.topic-toggle', /Topic: Graphs/);
    if (!(await page.evaluate(() => document.querySelector('.topic-toggle').classList.contains('is-active')))) {
      throw new Error('topic toggle missing .is-active when a topic is chosen');
    }
    await filled();
    const graphRows = await page.locator('.dashboard-table tbody tr').count();
    if (!(graphRows > 0 && graphRows < totalRows)) throw new Error(`Graphs filter did not narrow rows (${graphRows} vs ${totalRows})`);
    await page.focus('#dashboard-topics .chip:has-text("Graphs")');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#dashboard-topics', { state: 'hidden' });
    if ((await page.evaluate(() => document.activeElement?.classList.contains('topic-toggle'))) !== true) {
      throw new Error('Escape in topic panel did not return focus to topic toggle');
    }
    await page.fill('input.dashboard-search', 'zzzz-no-such-problem');
    await page.waitForSelector('.dashboard-empty:not([hidden]) .state');
    await expectText('.filter-count', /^0 of \d+ problems$/);
    await page.click('.dashboard-empty button:has-text("Clear filters")');
    await page.waitForSelector('.dashboard-table-wrap:not([hidden])');
    if (await page.evaluate(() => document.querySelector('.topic-toggle').classList.contains('is-active'))) {
      throw new Error('Clear filters did not remove .is-active from topic toggle');
    }
    await filled();
    const restoredRows = await page.locator('.dashboard-table tbody tr').count();
    if (restoredRows !== totalRows) throw new Error(`Clear filters restored ${restoredRows} rows, expected ${totalRows}`);
    if ((await page.evaluate(() => document.activeElement?.matches('input.dashboard-search'))) !== true) {
      throw new Error('Clear filters did not return focus to search input');
    }

    // Collection (GAP_PLAN part 5): Blind 75 in its classic order, the classic name under ours,
    // the summary line and the classic problems not here yet by name. Its data loads on the pick.
    await page.click('.collection-toggle');
    await page.waitForSelector('#dashboard-collections:not([hidden])');
    await page.click('#dashboard-collections .chip:has-text("Blind 75")');
    await expectText('.collection-toggle', /Collection: Blind 75/);
    await expectText('.collection-summary', /^Blind 75: \d+ of 75 here, \d+ more as a close version$/);
    await filled();
    const blind = await page.evaluate(() => ({
      first: document.querySelector('.dashboard-table tbody tr .problem-link')?.getAttribute('href'),
      classic: document.querySelector('.dashboard-table tbody tr .classic-name')?.textContent,
      rows: document.querySelectorAll('.dashboard-table tbody tr').length,
      missing: document.querySelector('.collection-missing summary')?.textContent,
      missingLinks: document.querySelectorAll('.collection-missing-list a[target="_blank"][rel~="noopener"]').length,
    }));
    // Blind 75 is complete (65 here, 10 as a close version), so it shows no "not here yet" list.
    if (blind.first !== '#/problem/pair-sum-target' || blind.classic !== '1. Two Sum' || !(blind.rows > 40 && blind.rows <= 75) || blind.missing !== undefined || blind.missingLinks) {
      throw new Error(`Blind 75 collection: ${JSON.stringify(blind)}`);
    }
    await shot('01-dashboard-blind75');
    // Blind 75 and NeetCode 150 are complete. Top Interview 150 still has classic problems not
    // here yet: they are listed by name, linked out.
    await page.click('#dashboard-collections .chip:has-text("Top Interview 150")');
    await expectText('.collection-toggle', /Collection: Top Interview 150/);
    await expectText('.collection-summary', /^Top Interview 150: \d+ of 150 here, \d+ more as a close version$/);
    await filled();
    const top = await page.evaluate(() => ({
      missing: document.querySelector('.collection-missing summary')?.textContent,
      missingLinks: document.querySelectorAll('.collection-missing-list a[target="_blank"][rel~="noopener"]').length,
    }));
    if (!/^\d+ not here yet$/.test(top.missing ?? '') || !top.missingLinks) throw new Error(`Top Interview 150 collection: ${JSON.stringify(top)}`);
    await page.click('.collection-missing summary');
    await shot('01-dashboard-top-interview150');
    await page.click('.filter-clear');
    await page.waitForSelector('.collection-info', { state: 'hidden' });
    if (await page.evaluate(() => document.querySelector('.collection-toggle').classList.contains('is-active'))) throw new Error('Clear filters kept the collection');
    await filled();
    if ((await page.locator('.dashboard-table tbody tr').count()) !== totalRows) throw new Error('Clear filters did not restore the full list after a collection');
  });

  await check('problem opens via full-row link with Monaco (vs-dark) and starter code, loading exactly its own module', async () => {
    // Click the Topics cell coordinates on the far right of the row to verify the stretched full-row link.
    const cellBox = await page.locator('tr.row-link:has(a.problem-link[href="#/problem/smallest-base-segment"]) td.cell-topics').boundingBox();
    await page.mouse.click(cellBox.x + cellBox.width / 2, cellBox.y + cellBox.height / 2);
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    if (problemModules.length !== 1 || !problemModules[0].includes('/smallest-base-segment/')) throw new Error(`expected one problem module, fetched: ${problemModules.join(', ')}`);
    const theme = await page.evaluate(() => document.querySelector('.monaco-editor').classList.contains('vs-dark'));
    if (!theme) throw new Error('editor is not vs-dark');
    const code = await page.evaluate(() => window.monaco.editor.getModels()[0].getValue());
    if (!code.includes('function smallestBaseSegment')) throw new Error('starter code missing');
  });

  await check('Run on starter code: 15 cases, 5 detailed + 10 hidden, Wrong Answer', async () => {
    await page.click('button[data-action="run"]');
    await page.waitForSelector('.result-head');
    await expectText('.result-head', /Wrong Answer/);
    const tabs = await page.locator('.case-tab').count();
    const hidden = await page.locator('.hidden-pill').count();
    if (tabs !== 5 || hidden !== 10) throw new Error(`expected 5+10, got ${tabs}+${hidden}`);
    // Case tabs follow the ARIA tabs pattern, and each tab says its status in words, not colour alone.
    const caseTabs = await page.evaluate(() => {
      const list = document.querySelector('.case-tabs');
      const items = [...list.querySelectorAll('.case-tab')];
      const selected = items.find((t) => t.getAttribute('aria-selected') === 'true');
      const panel = document.getElementById(selected?.getAttribute('aria-controls'));
      return {
        role: list.getAttribute('role'),
        roles: items.every((t) => t.getAttribute('role') === 'tab'),
        tabbable: items.filter((t) => t.tabIndex === 0).length,
        words: items.every((t) => /, \S/.test(t.querySelector('.sr-only')?.textContent ?? '')),
        panel: panel?.getAttribute('role'),
        labelled: panel?.getAttribute('aria-labelledby') === selected?.id,
      };
    });
    if (caseTabs.role !== 'tablist' || !caseTabs.roles || caseTabs.tabbable !== 1 || !caseTabs.words || caseTabs.panel !== 'tabpanel' || !caseTabs.labelled) {
      throw new Error(`case tabs break the ARIA tabs pattern: ${JSON.stringify(caseTabs)}`);
    }
    await page.focus('.case-tab[aria-selected="true"]');
    const firstCase = await page.evaluate(() => document.activeElement.id);
    await page.keyboard.press('ArrowRight');
    const moved = await page.evaluate(() => ({ id: document.activeElement.id, selected: document.activeElement.getAttribute('aria-selected') }));
    if (moved.id === firstCase || moved.selected !== 'true') throw new Error(`ArrowRight did not move to the next case: ${JSON.stringify(moved)}`);
    await shot('02-wrong-answer');
  });

  await check('Reveal Solution (confirm dialog) then Submit is Accepted 15/15', async () => {
    await revealSolution();
    await page.click('button:has-text("Submit")');
    await expectText('.result-head', /Accepted/);
    await expectText('.result-head', /15 \/ 15/);
    // The Accepted burst: hexes fly from the verdict, then clean themselves up.
    await page.waitForSelector('.burst .burst-hex', { state: 'attached', timeout: 3000 });
    await page.waitForSelector('.burst', { state: 'detached', timeout: 5000 });
    await shot('03-accepted');
    // Share the solve (owner's request): the problem and the language, never the code.
    await stubShare();
    await page.click('.result-head .share-btn');
    await page.waitForFunction(() => window.__shared);
    const solve = await page.evaluate(() => window.__shared);
    if (!/^(Just solved|Solved) .+ \((Easy|Medium|Hard)\) in (JavaScript|Python 3|TypeScript): 15 of 15 tests passed\. Your turn\.\nhttps:\/\/.+\/s\/problem\/[\w-]+\.html$/.test(solve) || /function|return/.test(solve)) throw new Error(`solve share: ${JSON.stringify(solve)}`);
  });

  await check('walkthrough unlocks after the solve; submission history lists the submit with its code', async () => {
    await page.click('details.walkthrough summary');
    await expectText('.walkthrough-body', /Reasoning, step by step/);
    await page.click('.walkthrough-body button:has-text("Show the verified solution")');
    await page.waitForSelector('.walkthrough-body pre.solution-code code');
    await page.click('details.history summary');
    await expectText('details.history summary', /Submissions \(\d+\)/);
    await expectText('.history-list li:first-child .history-verdict', /^Accepted$/);
    // A long solution line must scroll inside its box, never widen the description pane.
    const overflow = await page.evaluate(() => {
      const pane = document.querySelector('.pane-left');
      return pane.scrollWidth - pane.clientWidth;
    });
    if (overflow > 1) throw new Error(`description pane overflows sideways by ${overflow}px`);
    await shot('18-walkthrough-history');
    await setCode('// replaced');
    await page.click('.history-list li:first-child button:has-text("Load code")');
    await page.click('dialog.modal button:has-text("Load code")');
    await page.waitForFunction(() => !window.monaco.editor.getModels()[0].getValue().includes('// replaced'));
  });

  await check('custom input runs as Case 1 with reference expected value', async () => {
    await page.fill('#custom-input', 'xyzxyz');
    await page.click('button[data-action="run"]');
    await page.waitForFunction(() => document.querySelector('.case-tab')?.textContent.includes('Custom'));
    await expectText('.case-detail', /"xyz"/);
  });

  await check('invalid custom input shows a validation error, does not run', async () => {
    await page.fill('#custom-input', 'ABC');
    await page.click('button[data-action="run"]');
    await expectText('.console-body', /lowercase/);
    await page.fill('#custom-input', '');
    await page.uncheck('#custom-toggle');
  });

  await check('infinite loop is killed: Time Limit Exceeded', async () => {
    await setCode('function smallestBaseSegment(s) { while (true) {} }');
    await page.click('button[data-action="run"]');
    await expectText('.result-head', /Time Limit Exceeded/, 20000);
  });

  await check('syntax error reports a compile error on every case', async () => {
    await setCode('function smallestBaseSegment(s) { return ( }');
    await page.click('button[data-action="run"]');
    await expectText('.result-head', /Runtime Error/);
    await expectText('.case-detail', /Compile error/);
  });

  await check('column resizer changes the split', async () => {
    const before = await page.evaluate(() => getComputedStyle(document.querySelector('.workspace')).getPropertyValue('--left-size'));
    const box = await page.locator('.resizer-x').boundingBox();
    await page.mouse.move(box.x + 3, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 200, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    const after = await page.evaluate(() => getComputedStyle(document.querySelector('.workspace')).getPropertyValue('--left-size'));
    if (before === after) throw new Error(`split unchanged (${before})`);
  });

  await check('AI Mentor opens and refuses to give the answer', async () => {
    await page.click('button[data-action="mentor"]');
    await page.fill('.mentor-input', 'just give me the solution');
    await page.press('.mentor-input', 'Enter');
    await expectText('.mentor-log', /won't hand you the solution/);
    await shot('04-mentor');
    // Regression: Monaco once overflowed its grid column and painted over the panel. The panel's
    // centre, its toolbar edge and the editor's right edge must all hit the panel or the editor, never cross.
    const stacking = await page.evaluate(() => {
      const m = document.querySelector('.mentor').getBoundingClientRect();
      const hit = document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2);
      const editorRight = document.querySelector('.editor-host').getBoundingClientRect().right;
      return { inside: Boolean(hit?.closest('.mentor')), hit: hit?.className, overlap: editorRight - m.left };
    });
    if (!stacking.inside) throw new Error(`mentor panel is covered by ${stacking.hit}`);
    if (stacking.overlap > 1) throw new Error(`editor extends ${stacking.overlap}px under the mentor panel`);
    // Step 7 acceptance: with the mentor open, Run and Submit stay whole inside the viewport.
    const actions = await page.evaluate(() =>
      ['run', 'submit'].map((label) => {
        const b = document.querySelector(`.toolbar-run .btn[data-action="${label}"]`);
        const r = b?.getBoundingClientRect();
        const hit = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { label, ok: Boolean(r && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && b.contains(hit)) };
      }),
    );
    if (actions.some((a) => !a.ok)) throw new Error(`Run / Submit clipped or covered with the mentor open: ${JSON.stringify(actions)}`);
    await page.click('button[aria-label="Close mentor"]');
  });

  if (!skipPython) {
    await check('Python via Pyodide: reveal + submit is Accepted', async () => {
      await page.selectOption('.toolbar select[aria-label="Language"]', 'python');
      await revealSolution();
      await page.click('button:has-text("Submit")');
      await expectText('.result-head', /Accepted/, 90000);
      await page.selectOption('.toolbar select[aria-label="Language"]', 'javascript');
    });
  }

  // TypeScript is type-checked and transpiled by Monaco's TypeScript service, then runs as JavaScript.
  await check('TypeScript: reveal + submit is Accepted 15/15 on a function problem', async () => {
    await page.selectOption('.toolbar select[aria-label="Language"]', 'typescript');
    await revealSolution();
    await page.click('button:has-text("Submit")');
    await expectText('.result-head', /Accepted/, 60000);
    await expectText('.result-head', /15 \/ 15/);
  });

  await check('TypeScript: a type error is a Compile Error with LeetCode-style diagnostics', async () => {
    await setCode('function smallestBaseSegment(s: string): string {\n  const n: number = s;\n  return s;\n}\n');
    await page.click('button[data-action="run"]');
    await expectText('.result-head', /Compile Error/, 30000);
    await expectText('.case-detail', /Line 2: Char 9: error TS2322: Type 'string' is not assignable to type 'number'/);
    await expectText('.case-detail', /type error is a Compile Error/);
    await shot('13-ts-compile-error');
    await page.selectOption('.toolbar select[aria-label="Language"]', 'javascript');
  });

  await check('Java is editor-only with an honest verdict', async () => {
    await page.selectOption('.toolbar select[aria-label="Language"]', 'java');
    await page.click('button[data-action="run"]');
    await expectText('.result-head', /Language Not Supported Yet/);
    await page.selectOption('.toolbar select[aria-label="Language"]', 'javascript');
  });

  await check('dashboard reflects the solve', async () => {
    await page.goto(`${BASE}#/`);
    await page.waitForSelector('.stat-value');
    if (await page.locator('.stats-row.stats-empty').count()) throw new Error('stats strip still in empty state after a solve');
    if (await page.locator('.guest-home').count()) throw new Error('a returning user still sees the guest home');
    if (!(await page.locator('.today-cta.btn-primary').count())) throw new Error('Solve today did not return to primary for a returning user');
    // The number counts up once per session (ui/count-once.js, under 700 ms): wait for where it lands.
    await page.waitForFunction(() => !document.querySelector('[data-counting]'), null, { timeout: 3000 });
    const solved = await page.locator('.stat-value').first().textContent();
    if (solved.trim() !== '1') throw new Error(`solved = ${solved}`);
    await expectText('tr:has(a.problem-link[href="#/problem/smallest-base-segment"]) .status-pill', /Assisted|Solved/);
  });

  // Remote runner (ADR 0005): with a runner URL configured, Java compiles on the server and is judged
  // in the page. A local fake stands in for the Worker (real javac when a JDK is installed).
  await check('remote runner: Java reveal + submit is Accepted through a runner endpoint', async () => {
    const problem = await loadProblem('pair-sum-target');
    const fake = await startFakeRunner(PORT + 100, { origin: `http://localhost:${PORT}`, reference: (a) => problem.solveReference(a) });
    // Its own context: the runner URL is read when the page loads, and progress stays separate.
    const remote = await browser.newPage({ viewport: { width: 1440, height: 900 } }).catch((err) => {
      fake.close();
      throw err;
    });
    remote.on('console', (m) => m.type() === 'error' && errors.push(`console (remote page, step ${step}): ${m.text()}`));
    remote.on('pageerror', (e) => errors.push(`pageerror (remote page, step ${step}): ${e.message}`));
    try {
      await remote.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
      await remote.addInitScript((url) => {
        window.LFB_REMOTE_RUNNER_URL = url;
        window.LFB_SUPABASE_URL = '';
        window.LFB_SUPABASE_ANON_KEY = '';
      }, `http://localhost:${PORT + 100}`);
      await remote.goto(`${BASE}#/problem/pair-sum-target`);
      await remote.waitForSelector('.monaco-editor', { timeout: 30000 });
      const label = await remote.locator('.toolbar select[aria-label="Language"] option[value="java"]').textContent();
      if (/editor only/.test(label)) throw new Error(`Java still editor-only: ${label}`);
      await remote.selectOption('.toolbar select[aria-label="Language"]', 'java');
      if (!(await remote.locator('.runner-note').isVisible())) throw new Error('no "Runs on the server" note');
      await revealSolution(remote);
      await remote.click('button:has-text("Submit")');
      await remote.waitForFunction(() => /Accepted/.test(document.querySelector('.result-head')?.textContent ?? ''), null, { timeout: 60000 });
      await remote.waitForFunction(() => /15 \/ 15/.test(document.querySelector('.result-head')?.textContent ?? ''));
      const req = fake.requests[0];
      if (req.path !== '/v1/execute/java') throw new Error(`request path ${req.path}`);
      if (!req.body.files.some((f) => f.name === 'Harness.java')) throw new Error('Harness.java not sent');
      if (/expected/.test(JSON.stringify(req.body))) throw new Error('an expected value was sent');
      console.log(`  # ${fake.real ? 'compiled and ran with the local JDK' : 'no JDK here: answered with the reference solution'}; request ${req.encoding ?? 'identity'}`);
      if (fake.real) {
        await remote.evaluate(() => window.monaco.editor.getModels()[0].setValue('class Solution { int pairSum(int[] a) { return } }'));
        await remote.click('button[data-action="run"]');
        await remote.waitForFunction(() => /Compile error/.test(document.querySelector('.case-detail')?.textContent ?? ''), null, { timeout: 60000 });
      }
      if (shotsDir) await remote.screenshot({ path: `${shotsDir}/13-remote-java.png` });
    } finally {
      await remote.close();
      fake.close();
    }
  });

  // Linked lists, trees and design classes run through engine/adapters.js in the browser workers.
  await check('design problem (Min Stack): JS reveal + submit is Accepted through the adapter', async () => {
    await page.goto(`${BASE}#/problem/min-stack`);
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    await page.waitForFunction(() => window.monaco.editor.getModels().some((m) => m.getValue().includes('class MinStack')));
    await revealSolution();
    await page.click('button:has-text("Submit")');
    await expectText('.result-head', /Accepted/, 30000);
    await expectText('.result-head', /15 \/ 15/);
  });

  await check('design problem (Min Stack): TypeScript reveal + submit is Accepted through the JavaScript adapter', async () => {
    await page.selectOption('.toolbar select[aria-label="Language"]', 'typescript');
    await page.waitForFunction(() => window.monaco.editor.getModels().some((m) => m.getValue().includes('class MinStack') && m.getValue().includes(': number')));
    await revealSolution();
    await page.click('button:has-text("Submit")');
    await expectText('.result-head', /Accepted/, 60000);
    await expectText('.result-head', /15 \/ 15/);
    await page.selectOption('.toolbar select[aria-label="Language"]', 'javascript');
  });

  // RandomListNode (copy checked by node identity) and the randomized-set judge mode, in the browser.
  await check('random pointer copy (Random Link Copy): JS reveal + submit is Accepted', async () => {
    await page.goto(`${BASE}#/problem/random-link-copy`);
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    await page.waitForFunction(() => window.monaco.editor.getModels().some((m) => m.getValue().includes('function copyRandomList')));
    await revealSolution();
    await page.click('button:has-text("Submit")');
    await expectText('.result-head', /Accepted/, 30000);
    await expectText('.result-head', /15 \/ 15/);
  });

  if (!skipPython) {
    // The special input types go through the Python adapter too; check each once in Pyodide.
    for (const id of ['list-loop', 'random-link-copy', 'nested-flatten']) {
      await check(`Python via Pyodide: ${id} (special input type) reveal + submit is Accepted`, async () => {
        await page.goto(`${BASE}#/problem/${id}`);
        await page.waitForSelector('.monaco-editor', { timeout: 30000 });
        await page.selectOption('.toolbar select[aria-label="Language"]', 'python');
        await revealSolution();
        await page.click('button:has-text("Submit")');
        await expectText('.result-head', /Accepted/, 90000);
        await page.selectOption('.toolbar select[aria-label="Language"]', 'javascript');
      });
    }
  }

  await check('random answers (Random Pool): JS reveal + submit is Accepted by the randomized-set judge', async () => {
    await page.goto(`${BASE}#/problem/random-pool`);
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    await page.waitForFunction(() => window.monaco.editor.getModels().some((m) => m.getValue().includes('class RandomizedSet')));
    await revealSolution();
    await page.click('button:has-text("Submit")');
    await expectText('.result-head', /Accepted/, 30000);
    await expectText('.result-head', /15 \/ 15/);
  });

  // Growth estimate (ADR 0004): after an Accepted JS submit, the console adds one estimate line.
  await check('problem context: companies, complexity behind a toggle, family versions with links', async () => {
    await page.goto(`${BASE}#/problem/course-check`);
    // Collapsed under the tags by default so the statement comes first; the open state persists.
    await page.waitForSelector('details.about-problem .company-tag', { state: 'attached', timeout: 15000 });
    if (await page.locator('details.about-problem').evaluate((d) => d.open)) throw new Error('About this problem should start collapsed');
    await page.click('details.about-problem > summary');
    await page.waitForSelector('.problem-context .company-tag', { timeout: 15000 });
    await expectText('.problem-context .context-label', /Asked at \d+ compan/);
    // A company with a logo shows it in front of its name, and a chip opens the company's page.
    if (!(await page.locator('.problem-context .company-tag .mini-logo img').count())) throw new Error('no company chip shows a logo');
    const chipHref = await page.locator('.problem-context a.company-tag').first().getAttribute('href');
    if (!/^#\/companies\/[\w-]+$/.test(chipHref ?? '')) throw new Error(`company chip link: ${chipHref}`);
    if (!(await page.locator('.complexity-body').isHidden())) throw new Error('complexity should be hidden before a solve');
    await page.click('.problem-context button:has-text("Show")');
    await expectText('.complexity-body', /Best known for LeetCode \d+: O\(/);
    await expectText('.family-version.is-self', /This version/);
    await page.click('.family-list a.problem-link[href="#/problem/course-order"]');
    await page.waitForSelector('.family-version.is-self', { timeout: 15000 });
    await expectText('.problem-title', /Course Order/);
    await shot('14-problem-context');
  });

  await check('practice by company: search, Israeli filter, company page with practice links', async () => {
    await page.click('nav a[data-nav="companies"]');
    await page.waitForSelector('.company-card', { timeout: 15000 });
    await page.waitForSelector('.segmented[aria-label="Show companies"]');
    // Default is "Hiring in Israel": the first card is a major company. Cards are option cards:
    // a logo tile (or the monogram on the same tile), name, "x of y solved" and a progress bar.
    await expectText('.segmented-btn[aria-pressed="true"]', /Hiring in Israel/);
    const firstCard = await page.evaluate(() => {
      const c = document.querySelector('.company-card');
      return { israel: c.dataset.israel, tile: Boolean(c.querySelector('.company-mark.is-tile')), logo: c.querySelector('.company-mark img')?.getAttribute('src') ?? '', letters: c.querySelector('.company-mark-letters')?.textContent ?? '', fact: c.querySelector('.company-card-sub')?.textContent, bar: Boolean(c.querySelector('.progress-bar')) };
    });
    if (firstCard.israel !== 'major' || !firstCard.tile || !(/\/brand\/companies\/[\w-]+\.webp$/.test(firstCard.logo) || /^\S{1,2}$/.test(firstCard.letters)) || !/of \d+ solved|Nothing to practice/.test(firstCard.fact ?? '') || !firstCard.bar) {
      throw new Error(`unexpected first company card: ${JSON.stringify(firstCard)}`);
    }
    const hiringCount = await page.locator('.company-card').count();
    await shot('15a-companies-hiring');
    await page.click('.segmented-btn:has-text("Top in Israel")');
    const topCount = await page.locator('.company-card').count();
    if (!(topCount > 0 && topCount < hiringCount)) throw new Error(`"Top in Israel" should narrow the list (${topCount} vs ${hiringCount})`);
    await page.click('.segmented-btn:has-text("All")');
    const allCount = await page.locator('.company-card').count();
    if (!(allCount > hiringCount)) throw new Error(`"All" should show more cards than "Hiring in Israel" (${allCount} vs ${hiringCount})`);
    // Only under "All" does the Israel level tell cards apart, so only there is it a line on the card.
    await expectText('.company-card[data-israel="major"] .company-card-level', /Major in Israel/);
    // "Jobs in Israel" (owner's request): the companies whose page links to their job search in
    // Israel, with a line saying what the list is; the other views hide that line.
    await page.click('.segmented-btn:has-text("Jobs in Israel")');
    const jobs = await page.evaluate(async () => {
      const sets = await (await fetch('/src/js/data/company-sets.json')).json();
      return { cards: document.querySelectorAll('.company-card').length, want: sets.companies.filter((c) => c.careersIL).length, note: !document.querySelector('.company-jobs-note')?.hidden };
    });
    if (!jobs.want || jobs.cards !== jobs.want || !jobs.note) throw new Error(`Jobs in Israel view: ${JSON.stringify(jobs)}`);
    await page.click('.segmented-btn:has-text("All")');
    if (await page.locator('.company-jobs-note').isVisible()) throw new Error('the Jobs in Israel line shows outside its view');
    // Logos (owner's request): the first screenful decodes, decorative (alt ""), and a company
    // without a logo keeps its monogram on the same light tile.
    await page.waitForFunction(() => [...document.querySelectorAll('.company-card .company-mark img')].slice(0, 12).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 });
    const tiles = await page.evaluate(() => ({
      cards: document.querySelectorAll('.company-card').length,
      tiles: document.querySelectorAll('.company-card .company-mark.is-tile').length,
      logos: document.querySelectorAll('.company-card .company-mark img').length,
      lettered: document.querySelectorAll('.company-card .company-mark.is-tile .company-mark-letters').length,
      decorative: [...document.querySelectorAll('.company-card .company-mark img')].every((i) => i.getAttribute('alt') === '' && i.closest('[aria-hidden="true"]')),
      broken: [...document.querySelectorAll('.company-card .company-mark img')].filter((i) => i.complete && !i.naturalWidth).length,
    }));
    if (tiles.tiles !== tiles.cards || tiles.logos < tiles.cards * 0.9 || !tiles.lettered || !tiles.decorative || tiles.broken) throw new Error(`company logo tiles: ${JSON.stringify(tiles)}`);
    await page.fill('input[aria-label="Search companies"]', 'wix');
    await page.waitForFunction(() => document.querySelectorAll('.company-card').length === 1);
    await shot('15-companies');
    await page.click('.company-card');
    await expectText('.page-head h1', /Wix/);
    // The company page: its logo, large, and a faint glow in the brand's colour when it has one.
    if (!(await page.locator('.company-head .company-mark.is-tile.lg img').count())) throw new Error('the company page has no logo tile');
    // Its jobs in Israel, or else its careers site (owner's request): an outside link, in a new
    // tab, that says so.
    const careers = await page.evaluate(async () => {
      const a = document.querySelector('.company-head a.company-careers');
      const wix = (await (await fetch('/src/js/data/company-sets.json')).json()).companies.find((c) => c.slug === 'wix');
      return a && { href: a.getAttribute('href'), target: a.target, rel: a.rel, label: a.getAttribute('aria-label'), want: wix.careersIL ?? wix.careers, israel: Boolean(wix.careersIL) };
    });
    const label = careers?.israel ? /Wix jobs in Israel \(opens in a new tab\)/ : /Wix careers site \(opens in a new tab\)/;
    if (!careers || careers.href !== careers.want || !careers.href.startsWith('https://') || careers.target !== '_blank' || !/noopener/.test(careers.rel) || !label.test(careers.label)) throw new Error(`careers link: ${JSON.stringify(careers)}`);
    await expectText('.page-head .page-sub', /can be practiced here/);
    // Filters are chips; "On the site only" is a toggle chip (off by default on a desktop).
    if ((await page.getAttribute('#on-site-only', 'aria-pressed')) !== 'false') throw new Error('on-site filter should start off at 1440px');
    await page.click('#on-site-only');
    if ((await page.getAttribute('#on-site-only', 'aria-pressed')) !== 'true') throw new Error('on-site chip did not toggle');
    const missing = await page.locator('.company-table tbody .tag-muted:has-text("Not on the site yet")').count();
    if (missing) throw new Error('on-site filter still shows problems that are not on the site');
    await page.click('.company-filters .chip:has-text("Easy")');
    const nonEasy = await page.locator('.company-table tbody tr:not(:has(.diff-easy))').count();
    if (nonEasy) throw new Error(`Easy filter left ${nonEasy} other rows`);
    await page.click('.company-filters .chip:has-text("All difficulties")');
    // Practice is a real link whose accessible name says which problem it opens.
    const practice = await page.evaluate(() =>
      [...document.querySelectorAll('.company-table tbody tr')].map((tr) => {
        const a = tr.querySelector('.practice-link');
        return { tag: a?.tagName, label: a?.getAttribute('aria-label') ?? '', title: tr.querySelector('.company-problem')?.textContent ?? '' };
      }),
    );
    const badPractice = practice.filter((p) => p.tag !== 'A' || !p.label.includes(p.title));
    if (!practice.length || badPractice.length) throw new Error(`Practice links without the problem in their name: ${JSON.stringify(badPractice.slice(0, 3))}`);
    await shot('16-company-wix');
    await page.click('.company-table tbody a.practice-link >> nth=0');
    await page.waitForSelector('.problem-context .company-tag', { state: 'attached', timeout: 15000 });
    await expectText('.problem-context', /Wix/);
    // From a company's list the topic starts hidden, as it will be in that interview (data/hints.js).
    if (!/#\/problem\/[\w-]+\/company$/.test(page.url())) throw new Error(`practice link without /company: ${page.url()}`);
    await page.waitForSelector('.problem-hints:not([hidden])', { state: 'attached' });
    // A problem solved earlier in this run is a review: its topic shows.
    const solvedHere = await page.evaluate(() => {
      const id = location.hash.split('/')[2];
      return JSON.parse(localStorage.getItem('lfb:progress:v1') ?? '{}').problems?.[id]?.status === 'solved';
    });
    if (!solvedHere) {
      if (await page.locator('.problem-tags .tag').count()) throw new Error('topic tags shown in company practice');
      await expectText('[data-action="next-hint"]', /^Show the topic$/);
    }
  });

  const growthHeadline = async () => {
    await page.waitForFunction(() => document.querySelector('.growth-head')?.textContent.startsWith('Growth estimate:'), null, { timeout: 30000 });
    return page.locator('.growth-head').textContent();
  };
  await check('growth estimate: a linear Pair Sum Target gets a growth line and is not called slower', async () => {
    await page.goto(`${BASE}#/problem/pair-sum-target`);
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    await page.waitForFunction(() => window.monaco.editor.getModels().some((m) => m.getValue().includes('function pairSum')));
    await revealSolution();
    await page.click('button:has-text("Submit")');
    await expectText('.result-head', /Accepted/, 30000);
    const text = await growthHeadline();
    console.log(`  # ${text}`);
    // Timing noise may make it inconclusive; an honest linear solution must never be flagged.
    if (!/target n\b/.test(text) || /slower than target/.test(text)) throw new Error(text);
    await shot('11-growth-linear');
  });

  await check('growth estimate: TypeScript Pair Sum Target is timed as its transpiled JavaScript', async () => {
    await page.selectOption('.toolbar select[aria-label="Language"]', 'typescript');
    await revealSolution();
    await page.click('button:has-text("Submit")');
    await expectText('.result-head', /Accepted/, 60000);
    const text = await growthHeadline();
    console.log(`  # ${text}`);
    if (/unavailable|slower than target/.test(text)) throw new Error(text);
    await page.selectOption('.toolbar select[aria-label="Language"]', 'javascript');
  });

  // A timing estimate is statistical: a JIT tier change can leave one size uniformly slow and the
  // estimator then (honestly) says "too close to call". Same policy as the CI verifier
  // (tests/growth-solutions.test.js): up to 3 submits, at least one must say "slower than target",
  // and none may ever say "matches". The insert shifts elements in JavaScript (a native splice is a
  // memmove so fast that the quadratic term barely shows), and the solution is still Accepted.
  await check('growth estimate: an Accepted quadratic Median Stream (sorted array, shifting inserts) is slower than target', async () => {
    await page.goto(`${BASE}#/problem/median-stream`);
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    await page.waitForFunction(() => window.monaco.editor.getModels().some((m) => m.getValue().includes('class MedianFinder')));
    await setCode(`class MedianFinder {
  constructor() { this.a = []; }
  addNum(num) {
    let lo = 0, hi = this.a.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.a[mid] < num) lo = mid + 1; else hi = mid; }
    const a = this.a;
    a.push(num);
    for (let i = a.length - 1; i > lo; i--) a[i] = a[i - 1];
    a[lo] = num;
  }
  findMedian() { const a = this.a, m = a.length >> 1; return a.length % 2 ? 2 * a[m] : a[m - 1] + a[m]; }
}`);
    const seen = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.click('button:has-text("Submit")');
      // The previous attempt's verdict and estimate are still on screen until the console re-renders.
      await page.waitForSelector('.growth-head', { state: 'detached', timeout: 30000 });
      await expectText('.result-head', /Accepted/, 30000);
      const text = await growthHeadline();
      console.log(`  # ${text}`);
      seen.push(text);
      if (/: matches\./.test(text)) throw new Error(`a quadratic solution was called a match: ${text}`);
      if (/slower than target/.test(text)) break;
    }
    if (!seen.some((t) => /slower than target/.test(t))) throw new Error(seen.join(' | '));
    await shot('12-growth-quadratic');
  });

  if (!skipPython) {
    await check('growth estimate: Python Pair Sum Target gets an estimate through Pyodide', async () => {
      await page.goto(`${BASE}#/problem/pair-sum-target`);
      await page.waitForSelector('.monaco-editor', { timeout: 30000 });
      await page.selectOption('.toolbar select[aria-label="Language"]', 'python');
      await revealSolution();
      await page.click('button:has-text("Submit")');
      await expectText('.result-head', /Accepted/, 90000);
      const text = await growthHeadline();
      console.log(`  # ${text}`);
      if (/unavailable|slower than target/.test(text)) throw new Error(text);
      await page.selectOption('.toolbar select[aria-label="Language"]', 'javascript');
    });
  }

  if (!skipPython) {
    await check('linked list problem (Reverse List): Python reveal + submit is Accepted', async () => {
      await page.goto(`${BASE}#/problem/reverse-list`);
      await page.waitForSelector('.monaco-editor', { timeout: 30000 });
      await page.selectOption('.toolbar select[aria-label="Language"]', 'python');
      await revealSolution();
      await page.click('button:has-text("Submit")');
      await expectText('.result-head', /Accepted/, 90000);
      await page.selectOption('.toolbar select[aria-label="Language"]', 'javascript');
    });
  }

  // SQL problems run in sql.js (SQLite wasm) in a worker; SQL is the only language offered.
  await check('SQL problem: only SQL offered, write is rejected, reveal + submit is Accepted', async () => {
    await page.goto(`${BASE}#/problem/address-lookup`);
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    await page.waitForFunction(() => window.monaco.editor.getModels().some((m) => m.getValue().includes('-- Write your query here')));
    const options = await page.locator('.toolbar select[aria-label="Language"] option').evaluateAll((os) => os.map((o) => o.value));
    if (options.join() !== 'sql') throw new Error(`language options: ${options}`);
    await setCode('DELETE FROM Person RETURNING firstName, lastName, firstName AS city, lastName AS state');
    await page.click('button[data-action="run"]');
    await expectText('.result-head', /Runtime Error/, 60000);
    await expectText('.case-detail', /readonly/);
    // A runaway recursive CTE must cost one worker; the next run boots a fresh one.
    await setCode('WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r) SELECT n, n, n, n FROM r WHERE n < 0');
    await page.click('button[data-action="run"]');
    await expectText('.result-head', /Time Limit Exceeded/, 30000);
    await revealSolution();
    await page.click('button:has-text("Submit")');
    await expectText('.result-head', /Accepted/, 60000);
    await expectText('.result-head', /15 \/ 15/);
    await shot('05-sql-accepted');
  });

  await check('learning path: 6 tiers, 131 problems, solved count and a Next up link', async () => {
    await page.click('a[data-nav="path"]');
    await page.waitForSelector('.path-tier');
    const tiers = await page.locator('.path-tier').count();
    if (tiers !== 6) throw new Error(`got ${tiers} tiers`);
    const problems = await page.locator('.path-problems li').count();
    if (problems !== 131) throw new Error(`got ${problems} path problems`);
    // Earlier steps solved problems on the path, so progress must be above zero.
    await expectText('.path-summary', /[1-9]\d* \/ 131 solved/);
    const next = await page.locator('.path-summary a.btn').getAttribute('href');
    // Step 9: a tier summary line each, topic disclosures with aria-expanded, a mini bar on every
    // topic header (visible while collapsed), full-row links, and the Next up row is in an open topic.
    const shape = await page.evaluate(() => {
      const toggles = [...document.querySelectorAll('.path-topic-toggle')];
      const collapsed = toggles.filter((t) => t.getAttribute('aria-expanded') === 'false');
      return {
        descs: document.querySelectorAll('.path-tier-desc').length,
        toggles: toggles.length,
        badToggle: toggles.filter((t) => !['true', 'false'].includes(t.getAttribute('aria-expanded')) || !document.getElementById(t.getAttribute('aria-controls'))).length,
        collapsed: collapsed.length,
        collapsedMini: collapsed.filter((t) => t.querySelector('.path-mini-bar')?.getBoundingClientRect().width > 0).length,
        hiddenMismatch: toggles.filter((t) => document.getElementById(t.getAttribute('aria-controls')).hidden === (t.getAttribute('aria-expanded') === 'true')).length,
        rowLinks: [...document.querySelectorAll('.path-problems li')].filter((li) => li.firstElementChild?.matches('a.path-row[href^="#/problem/"]')).length,
        nextVisible: Boolean(document.querySelector('.path-problems li.is-next .path-next-tag')?.getClientRects().length),
      };
    });
    if (shape.descs !== 6 || !shape.toggles || shape.badToggle || shape.hiddenMismatch || shape.rowLinks !== 131 || !shape.nextVisible) {
      throw new Error(`learning path structure: ${JSON.stringify(shape)}`);
    }
    if (!shape.collapsed || shape.collapsedMini !== shape.collapsed) throw new Error(`collapsed topics need a visible mini bar: ${JSON.stringify(shape)}`);
    // The disclosure opens and closes its own panel.
    const firstClosed = page.locator('.path-topic-toggle[aria-expanded="false"]').first();
    const panelId = await firstClosed.getAttribute('aria-controls');
    await firstClosed.click();
    if ((await page.getAttribute(`[aria-controls="${panelId}"]`, 'aria-expanded')) !== 'true' || (await page.locator(`#${panelId}`).isHidden())) throw new Error('topic toggle did not open its panel');
    await page.click(`[aria-controls="${panelId}"]`);
    if (!(await page.locator(`#${panelId}`).isHidden())) throw new Error('topic toggle did not close its panel');
    await shot('05-path');
    await page.click('.path-summary a.btn');
    await page.waitForFunction((h) => location.hash === h, next);
    await page.waitForSelector('.problem-title');
  });

  await check('modes hub lists 3 mode cards with 1 primary button and an AI Mentor note', async () => {
    await page.click('a[data-nav="modes"]');
    await page.waitForSelector('.mode-card');
    const hub = await page.evaluate(() => ({
      cards: document.querySelectorAll('.mode-card').length,
      primaries: document.querySelectorAll('#view .btn-primary').length,
      mentorHref: document.querySelector('.mentor-note a[href^="#/problem/"]')?.getAttribute('href') ?? '',
      text: document.querySelector('#view')?.textContent ?? '',
    }));
    if (hub.cards !== 3) throw new Error(`expected 3 mode cards, got ${hub.cards}`);
    if (hub.primaries !== 1) throw new Error(`expected 1 primary button on modes hub, got ${hub.primaries}`);
    if (!hub.mentorHref) throw new Error('expected AI Mentor note with a link to a problem');
    if (/roadmap|phase \d/i.test(hub.text)) throw new Error('modes hub copy should not mention internal roadmap phases');
    await shot('06-modes');
  });

  await check('mock OA: hard format from one company, 3 problems, lockdown, report', async () => {
    await page.goto(`${BASE}#/interview`);
    await page.waitForSelector('.format-grid .format-card');
    await page.waitForSelector('.company-option[data-slug="google"]', { timeout: 15000 });
    // Start button must be visible in the 1440x900 viewport immediately on render.
    const startBox = await page.locator('button:has-text("Start interview")').boundingBox();
    if (!startBox || startBox.y < 0 || startBox.y + startBox.height > 900) {
      throw new Error(`Start interview button is outside 1440x900 viewport on load: ${JSON.stringify(startBox)}`);
    }
    const primaries = await page.locator('#view .btn-primary').count();
    if (primaries !== 1) throw new Error(`expected 1 primary button on interview setup, got ${primaries}`);
    const rulesCount = await page.locator('.setup-rules li').count();
    if (rulesCount !== 3) throw new Error(`expected 3 short rules on interview setup, got ${rulesCount}`);
    await expectText('.format-card[data-format="hard-oa"]', /90 min/);
    await expectText('.format-card[data-format="hard-oa"]', /2 Medium \+ 1 Hard/);
    await page.click('.format-grid button:has-text("Hard OA")');
    if ((await page.getAttribute('.format-card[data-format="hard-oa"]', 'aria-pressed')) !== 'true') {
      throw new Error('Hard OA format card is not pressed');
    }
    // Keyboard inside the shared company picker: arrows move focus, Enter selects, Tab leaves it.
    await page.focus('.picker-options .company-option[tabindex="0"]');
    await page.keyboard.press('ArrowRight');
    const focusedSlug = await page.evaluate(() => document.activeElement?.dataset?.slug ?? '');
    if (!focusedSlug) throw new Error('ArrowRight in company picker did not move focus to a company option');
    await page.keyboard.press('Enter');
    if ((await page.getAttribute(`.company-option[data-slug="${focusedSlug}"]`, 'aria-pressed')) !== 'true') {
      throw new Error(`Enter did not select company option "${focusedSlug}"`);
    }
    await page.keyboard.press('Tab');
    const stillInside = await page.evaluate(() => Boolean(document.activeElement?.closest('.picker-options')));
    if (stillInside) throw new Error('Tab did not leave the company picker options');

    // Search narrows the picker; the selected card has aria-pressed="true".
    await page.fill('input[aria-label="Search companies"]', 'goog');
    await page.waitForFunction(() => document.querySelectorAll('.company-option').length === 2);
    await page.click('.company-option[data-slug="google"]');
    if ((await page.getAttribute('.company-option[data-slug="google"]', 'aria-pressed')) !== 'true') throw new Error('selected company option is not pressed');
    await expectText('.picker-selected', /Google/);
    await page.fill('input[aria-label="Search companies"]', '');
    await page.click('.segmented-btn:has-text("All")');
    if ((await page.locator('.company-option').count()) <= 2) throw new Error('"All" should list more companies');
    await shot('06-oa-setup-picker');
    await expectText('.setup-bar', /90 min/);
    await expectText('.setup-bar', /2 Medium \+ 1 Hard/);
    await expectText('.setup-bar', /asked at Google/);
    await shot('06-oa-setup');
    await page.click('button:has-text("Start interview")');
    await page.waitForSelector('.session-banner.interview');
    await expectText('.session-banner .clock', /^(90:00|89:5\d)$/);
    const tabs = await page.locator('.problem-switcher button').count();
    if (tabs !== 3) throw new Error(`expected 3 problems, got ${tabs}`);
    if (await page.locator('.complexity-body').count()) throw new Error('complexity shown during a timed session');
    await page.click('button:has-text("End interview")');
    await page.click('dialog.modal button:has-text("End interview")');
    await page.waitForSelector('.score-ring');
    await page.click('button:has-text("New interview")');
    await page.waitForSelector('.format-grid');
  });

  await check('interview: lockdown hides nav, reveal disabled, switcher tracks status, end produces banded report with Review links', async () => {
    await page.goto(`${BASE}#/interview`);
    await page.click('button:has-text("Start interview")');
    await page.waitForSelector('.session-banner.interview');
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    if (await page.locator('.app-header').isVisible()) throw new Error('nav visible during lockdown');
    if (await page.locator('.site-links-credit').count()) throw new Error('author credit shown inside an interview session');
    if (!(await page.locator('button[data-action="reveal"]').isDisabled())) throw new Error('reveal enabled during interview');
    if ((await page.getAttribute('.problem-switcher button:first-child', 'data-status')) !== 'todo') {
      throw new Error('problem 1 should start as todo in problem switcher');
    }
    // The topic gives the approach away: hidden, and opening it is the first hint, which the report counts.
    if (await page.locator('.problem-tags .tag').count()) throw new Error('topic tags shown in an interview');
    await page.click('.problem-hints > summary');
    await expectText('[data-action="next-hint"]', /^Show the topic$/);
    await expectText('.problem-hints .hint-text', /costs 3 points/);
    await page.click('[data-action="next-hint"]');
    await page.waitForSelector('.problem-tags .tag');
    await expectText('.hint-steps li', /^Topic: /);
    await expectText('.problem-hints > summary', /1 of \d+ open/);
    await page.click('button[data-action="run"]');
    await page.waitForSelector('.result-head', { timeout: 30000 });
    if ((await page.getAttribute('.problem-switcher button:first-child', 'data-status')) !== 'tried') {
      throw new Error('problem 1 should update to tried after a run');
    }
    await expectText('.problem-switcher button:first-child', /Tried/);
    await shot('07-interview');
    await page.click('button:has-text("End interview")');
    await page.click('dialog.modal button:has-text("End interview")');
    await page.waitForSelector('.score-ring[data-band]');
    await page.waitForSelector('.score-band');
    await expectText('.report-stats', /1\s*Hints/);
    if (!(await page.locator('.app-header').isVisible())) throw new Error('nav not restored after interview');
    const reportRows = await page.evaluate(() =>
      [...document.querySelectorAll('.report-problem')].map((row) => ({
        title: row.querySelector('.report-problem-title')?.textContent ?? '',
        hasDiff: Boolean(row.querySelector('.difficulty')),
        href: row.querySelector('a.report-review')?.getAttribute('href') ?? '',
        label: row.querySelector('a.report-review')?.getAttribute('aria-label') ?? '',
      })),
    );
    if (reportRows.length !== 2 || reportRows.some((r) => !r.hasDiff || !r.href.startsWith('#/problem/') || !r.label.includes(r.title))) {
      throw new Error(`report rows missing difficulty or named Review link: ${JSON.stringify(reportRows)}`);
    }
    await shot('08-report');
    // The score can be shared: the score, its band and how many were solved, no problem content.
    await stubShare();
    await page.click('.report-actions .share-btn');
    await page.waitForFunction(() => window.__shared);
    const scoreShare = await page.evaluate(() => window.__shared);
    if (!/^Mock interview: \d+\/100 \(.+\), \d of 2 solved against the clock\. Think you can beat it\?\nhttps:\/\/.+\/s\/interview\.html$/.test(scoreShare)) throw new Error(`interview share: ${JSON.stringify(scoreShare)}`);
    // Reset to setup so subsequent 390px route checks capture and measure the setup screen.
    await page.click('button:has-text("New interview")');
    await page.waitForSelector('.format-grid');
    // The Modes hub now surfaces the last finished interview summary.
    await page.goto(`${BASE}#/modes`);
    await page.waitForSelector('.mode-card .mode-last');
    await expectText('.mode-card .mode-last', /Last session:.*\/ 100/);
  });

  await check('interview timer: warning colour and single "5 minutes left" announcement in the last five minutes', async () => {
    const clockPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    clockPage.on('console', (m) => m.type() === 'error' && errors.push(`console (clock page): ${m.text()}`));
    clockPage.on('pageerror', (e) => errors.push(`pageerror (clock page): ${e.message}`));
    await clockPage.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await clockPage.addInitScript(() => {
      window.LFB_SUPABASE_URL = '';
      window.LFB_SUPABASE_ANON_KEY = '';
    });
    await clockPage.clock.install();
    await clockPage.goto(`${BASE}#/interview`);
    await clockPage.waitForSelector('.format-grid');
    await clockPage.click('.format-card[data-format="screen"]');
    await clockPage.click('button:has-text("Start interview")');
    await clockPage.waitForSelector('.session-banner.interview .clock');
    const beforeWarn = await clockPage.evaluate(() => {
      const live = document.querySelector('.session-live');
      return {
        hasWarn: document.querySelector('.session-banner .clock').classList.contains('warning'),
        pillHidden: document.querySelector('.session-alert').hidden,
        livePresent: Boolean(live),
        liveHidden: Boolean(live?.hidden) || getComputedStyle(live).display === 'none',
        liveRole: live?.getAttribute('role'),
        liveAttr: live?.getAttribute('aria-live'),
        liveText: live?.textContent ?? '',
      };
    });
    if (
      beforeWarn.hasWarn ||
      !beforeWarn.pillHidden ||
      !beforeWarn.livePresent ||
      beforeWarn.liveHidden ||
      beforeWarn.liveRole !== 'status' ||
      beforeWarn.liveAttr !== 'polite' ||
      beforeWarn.liveText !== ''
    ) {
      throw new Error(`5-minute live region should be mounted, unhidden, and empty before warning: ${JSON.stringify(beforeWarn)}`);
    }
    await clockPage.evaluate(() => {
      window.__warnAnnouncements = 0;
      const el = document.querySelector('.session-live');
      new MutationObserver(() => {
        if (el.textContent.includes('5 minutes left')) window.__warnAnnouncements++;
      }).observe(el, { childList: true, characterData: true, subtree: true });
    });
    // Jump 40m02s into the 45-minute phone screen so ~4:58 remains.
    await clockPage.clock.fastForward('40:02');
    const inWarn = await clockPage.evaluate(() => ({
      hasWarn: document.querySelector('.session-banner .clock').classList.contains('warning'),
      pillHidden: document.querySelector('.session-alert').hidden,
      pillText: document.querySelector('.session-alert').textContent,
      liveText: document.querySelector('.session-live').textContent,
      announcements: window.__warnAnnouncements,
    }));
    if (!inWarn.hasWarn || inWarn.pillHidden || inWarn.pillText !== '5 minutes left' || inWarn.liveText !== '5 minutes left' || inWarn.announcements !== 1) {
      throw new Error(`unexpected 5-minute warning state: ${JSON.stringify(inWarn)}`);
    }
    // Several more ticks inside the last 5 minutes must not repeat the announcement.
    await clockPage.clock.fastForward('00:05');
    const countAfter = await clockPage.evaluate(() => window.__warnAnnouncements);
    if (countAfter !== 1) throw new Error(`"5 minutes left" announced ${countAfter} times, expected 1`);
    await clockPage.close();
  });

  await check('battle setup: opponent cards, difficulty and topic chips (no select), keyboard picker, pinned Start', async () => {
    await page.goto(`${BASE}#/battle`);
    await page.waitForSelector('.pick-row');
    // Start button must be visible in the 1440x900 viewport immediately on render, with no <select>.
    const startBox = await page.locator('button:has-text("Start race")').boundingBox();
    if (!startBox || startBox.y < 0 || startBox.y + startBox.height > 900) {
      throw new Error(`Start race button is outside 1440x900 viewport on load: ${JSON.stringify(startBox)}`);
    }
    if (await page.locator('#view select').count()) throw new Error('battle setup should use chips, not <select>');
    if ((await page.locator('.opponent-card').count()) !== 3) throw new Error('expected 3 opponent cards');
    await expectText('.opponent-card[data-level="grandmaster"]', /Fast pace/);
    await expectText('.pick-row:first-child', /Easy|Medium|Hard/);
    if (!(await page.locator('.pick-row >> nth=0').locator('.tag').count())) throw new Error('problem row shows no topic');

    // Keyboard inside the battle problem picker: ArrowDown moves, Enter selects, Tab leaves.
    await page.focus('.picker-options .pick-row[tabindex="0"]');
    const firstId = await page.evaluate(() => document.activeElement?.dataset?.id ?? '');
    await page.keyboard.press('ArrowDown');
    const secondId = await page.evaluate(() => document.activeElement?.dataset?.id ?? '');
    if (!secondId || secondId === firstId) throw new Error(`ArrowDown did not move focus in battle picker (${firstId} -> ${secondId})`);
    await page.keyboard.press('Enter');
    if ((await page.getAttribute(`.pick-row[data-id="${secondId}"]`, 'aria-pressed')) !== 'true') {
      throw new Error('Enter did not select focused battle problem row');
    }
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => Boolean(document.activeElement?.closest('.picker-options')))) {
      throw new Error('Tab did not leave the battle problem picker');
    }

    const totalText = await page.locator('.picker-count').textContent();
    const totalMatch = Number(totalText.match(/^(\d+) of (\d+)/)?.[1] ?? 0);
    await page.click('.chip-group[aria-label="Difficulty"] button:has-text("Hard")');
    const hardText = await page.locator('.picker-count').textContent();
    const hardMatch = Number(hardText.match(/^(\d+) of (\d+)/)?.[1] ?? 0);
    if (!(hardMatch > 0 && hardMatch < totalMatch)) throw new Error(`difficulty filter should narrow the list (${hardMatch} vs ${totalMatch})`);
    const nonHard = await page.locator('.pick-row:not(:has(.diff-hard))').count();
    if (nonHard) throw new Error('hard filter shows other difficulties');

    // Topic disclosure chip (no aria-pressed) filters by topic and closes on Escape.
    await page.click('.topic-toggle');
    await page.waitForSelector('#battle-topics:not([hidden])');
    if (await page.evaluate(() => document.querySelector('.topic-toggle').hasAttribute('aria-pressed'))) {
      throw new Error('battle topic toggle should be a disclosure only (no aria-pressed)');
    }
    await page.click('#battle-topics .chip:has-text("Graphs")');
    await expectText('.topic-toggle', /Topic: Graphs/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#battle-topics', { state: 'hidden' });

    await page.fill('input[aria-label="Search problems"]', 'zzzz-no-such-problem');
    await page.waitForSelector('.picker-empty:not([hidden]) .state');
    await page.click('.picker-empty button:has-text("Clear filters")');
    await page.waitForSelector('.pick-row');
    await page.click('.chip-group[aria-label="Difficulty"] button:has-text("Hard")');
    await page.click('button:has-text("Random")');
    await page.waitForSelector('.pick-row[aria-pressed="true"]');
    await shot('09a-battle-setup');
    await page.click('.chip-group[aria-label="Difficulty"] button:has-text("All difficulties")');
  });

  await check('battle: lockdown hides nav, two distinct thick race bars, Leave race restores nav', async () => {
    await page.goto(`${BASE}#/battle`);
    await page.click('button:has-text("Start race")');
    await page.waitForSelector('.session-banner.battle .race-row');
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    if (await page.locator('.app-header').isVisible()) throw new Error('nav visible during battle race');
    if (await page.locator('.site-links-credit').count()) throw new Error('author credit shown inside a battle');
    const race = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.race-row')];
      const track = document.querySelector('.race-track');
      const youColor = getComputedStyle(document.querySelector('.race-fill-you')).backgroundColor;
      const botColor = getComputedStyle(document.querySelector('.race-fill-bot')).backgroundColor;
      return { count: rows.length, trackHeight: track?.getBoundingClientRect().height ?? 0, youColor, botColor };
    });
    if (race.count !== 2) throw new Error(`expected 2 race rows, got ${race.count}`);
    if (race.trackHeight < 9.5) throw new Error(`race bar track too thin: ${race.trackHeight}px`);
    if (race.youColor === race.botColor) throw new Error(`race bars should use two distinct colours, both were ${race.youColor}`);
    await shot('09-battle');
    await page.click('button:has-text("Leave race")');
    await page.click('dialog.modal button:has-text("Leave race")');
    await page.waitForSelector('.opponent-grid');
    if (!(await page.locator('.app-header').isVisible())) throw new Error('nav not restored after leaving battle race');
  });

  await check('phone workspace: Description / Code / Results tabs, pinned Run / Submit, verdict in view', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}#/problem/smallest-base-segment`);
    await page.waitForSelector('.monaco-editor', { state: 'attached', timeout: 30000 });
    await shot('10-mobile');
    const wsTabs = await page.evaluate(() => {
      const list = document.querySelector('.ws-tabs');
      return {
        role: list?.getAttribute('role'),
        tabs: [...list.querySelectorAll('[role="tab"]')].map((t) => ({ text: t.textContent, selected: t.getAttribute('aria-selected'), tabindex: t.tabIndex, panel: document.getElementById(t.getAttribute('aria-controls'))?.getAttribute('role') })),
        siteTabBar: getComputedStyle(document.querySelector('.tab-bar')).display,
      };
    });
    const want = ['Description', 'Code', 'Results'];
    if (wsTabs.role !== 'tablist' || wsTabs.tabs.map((t) => t.text).join() !== want.join()) throw new Error(`workspace tabs: ${JSON.stringify(wsTabs)}`);
    if (wsTabs.tabs[0].selected !== 'true' || wsTabs.tabs.filter((t) => t.tabindex === 0).length !== 1 || wsTabs.tabs.some((t) => t.panel !== 'tabpanel')) {
      throw new Error(`workspace tabs break the ARIA tabs pattern: ${JSON.stringify(wsTabs)}`);
    }
    if (wsTabs.siteTabBar !== 'none') throw new Error('site tab bar should give way to the Run / Submit bar');
    // Arrow keys move between tabs (roving tabindex).
    await page.focus('.ws-tab[aria-selected="true"]');
    await page.keyboard.press('ArrowRight');
    if ((await page.evaluate(() => document.activeElement?.textContent)) !== 'Code') throw new Error('ArrowRight did not move to the Code tab');
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    const inView = (sel) =>
      page.evaluate((s) => {
        const el = document.querySelector(s);
        const r = el?.getBoundingClientRect();
        return Boolean(r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth);
      }, sel);
    for (const label of ['Run', 'Submit']) {
      if (!(await inView(`.ws-actions .btn[data-action="${label.toLowerCase()}"]`))) throw new Error(`${label} not visible without scrolling on the Code tab`);
    }
    await shot('10-mobile-code');
    await page.click('.ws-actions .btn[data-action="run"]');
    await page.waitForSelector('.result-head', { timeout: 30000 });
    if ((await page.getAttribute('.ws-tab:has-text("Results")', 'aria-selected')) !== 'true') throw new Error('Run did not switch to the Results tab');
    if (!(await inView('.result-head'))) throw new Error('verdict is not visible without scrolling after Run');
    if ((await page.getAttribute('.console-body', 'role')) !== 'status') throw new Error('verdict region lost role="status"');
    await shot('10-mobile-results');
    await page.click('.ws-tab:has-text("Code")');
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    // The page must never scroll sideways on a phone: anything wider than the viewport is clipped
    // for the reader (company chips, statement). Wide content scrolls inside its own container.
    const mobileRoutes = [
      { name: '390-dashboard', url: '#/', wait: '.problem-table tbody tr a.problem-link', footer: true },
      { name: '390-workspace', url: '#/problem/smallest-base-segment', wait: '.ws-tab[aria-selected="true"]', footer: false },
      { name: '390-path', url: '#/path', wait: '.path-tier', footer: true },
      { name: '390-companies', url: '#/companies', wait: '.company-card', footer: true },
      { name: '390-company-google', url: '#/companies/google', wait: '.problem-table tbody tr', footer: true },
      { name: '390-modes', url: '#/modes', wait: '.mode-card', footer: true },
      { name: '390-interview', url: '#/interview', wait: '.setup-card', footer: true },
      { name: '390-battle', url: '#/battle', wait: '.pick-row', footer: true },
      { name: '390-about', url: '#/about', wait: '#builder', footer: true },
      { name: '390-privacy', url: 'privacy.html', wait: 'article.legal h1', footer: false },
      { name: '390-accessibility', url: 'accessibility.html', wait: 'article.legal h1:visible', footer: false },
    ];
    for (const r of mobileRoutes) {
      await page.goto(`${BASE}${r.url}`);
      await page.waitForSelector(r.wait, { timeout: 30000 });
      await page.waitForTimeout(400);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
      if (scrollWidth > innerWidth) throw new Error(`${r.url} overflows at 390px: scrollWidth ${scrollWidth} > ${innerWidth}`);
      if (r.footer && (await page.locator('footer.site-links a[href="privacy.html"]').count()) !== 1) {
        throw new Error(`${r.url} missing shared privacy footer`);
      }
      // The author credit rides on the footer: on every browse page (and the privacy page), never in
      // the workspace; on a phone its links stay inside the viewport.
      // Only what shows: accessibility.html carries a hidden footer for its other language.
      const credit = await page.evaluate(() => [...document.querySelectorAll('.site-links-credit a')].filter((a) => a.getClientRects().length > 0).map((a) => { const b = a.getBoundingClientRect(); return { left: b.left, right: b.right }; }));
      const wantCredit = r.footer || r.name === '390-privacy' || r.name === '390-accessibility';
      if (credit.length !== (wantCredit ? 3 : 0)) throw new Error(`${r.url}: ${credit.length} author credit links at 390px`);
      if (credit.some((b) => b.left < 0 || b.right > innerWidth)) throw new Error(`${r.url}: author credit links leave the 390px viewport ${JSON.stringify(credit)}`);
      await shot(r.name);
    }

    // Company page on a phone: list rows, titles at most two lines, off-site rows hidden by default,
    // and two company cards per row.
    await page.goto(`${BASE}#/companies/google`);
    await page.waitForSelector('.company-table tbody tr');
    const phoneCompany = await page.evaluate(() => {
      const titles = [...document.querySelectorAll('.company-table .company-problem')].map((el) => {
        const lh = parseFloat(getComputedStyle(el).lineHeight);
        return { text: el.textContent, lines: Math.round(el.getBoundingClientRect().height / lh) };
      });
      const rows = [...document.querySelectorAll('.company-table tbody tr')].map((tr) => tr.getBoundingClientRect().height);
      return { onSite: document.querySelector('#on-site-only')?.getAttribute('aria-pressed'), offsite: document.querySelectorAll('.company-table tr.row-offsite').length, tooTall: titles.filter((t) => t.lines > 2), shortRows: rows.filter((hgt) => hgt < 52).length };
    });
    if (phoneCompany.onSite !== 'true' || phoneCompany.offsite) throw new Error(`phone company page should start with on-site rows only: ${JSON.stringify(phoneCompany)}`);
    if (phoneCompany.tooTall.length) throw new Error(`company titles wrap past two lines at 390px: ${JSON.stringify(phoneCompany.tooTall.slice(0, 3))}`);
    if (phoneCompany.shortRows) throw new Error(`${phoneCompany.shortRows} company list rows under 52px`);
    // Learning path rows on a phone: the subtopic sits on its own line under the title, one line
    // high, never squeezed into a narrow column beside it.
    await page.goto(`${BASE}#/path`);
    await page.waitForSelector('.path-row');
    const pathRows = await page.evaluate(() =>
      [...document.querySelectorAll('.path-row')]
        .filter((r) => r.getClientRects().length)
        .map((r) => {
          const t = r.querySelector('.path-row-title').getBoundingClientRect();
          const c = r.querySelector('.path-concept');
          const cr = c.getBoundingClientRect();
          return { text: c.textContent, below: cr.top >= t.bottom - 1, oneLine: cr.height <= parseFloat(getComputedStyle(c).lineHeight) * 1.5 };
        }),
    );
    const badRows = pathRows.filter((r) => !r.below || !r.oneLine);
    if (!pathRows.length || badRows.length) throw new Error(`path subtopics wrap beside the title at 390px: ${JSON.stringify(badRows.slice(0, 3))}`);
    await page.goto(`${BASE}#/companies`);
    await page.waitForSelector('.company-card');
    const cardTops = await page.evaluate(() => [...document.querySelectorAll('.company-card')].slice(0, 2).map((c) => Math.round(c.getBoundingClientRect().top)));
    if (cardTops[0] !== cardTops[1]) throw new Error(`expected two company cards per row at 390px: ${JSON.stringify(cardTops)}`);

    // Setup screens at 390x844: Start button is in the viewport at or above .tab-bar's top
    // right on render, elementFromPoint at its center lands inside .setup-bar, and pickers do
    // not create nested scroll boxes on phones.
    for (const setup of [
      { url: '#/interview', wait: '.company-option[data-slug="google"]', button: 'Start interview' },
      { url: '#/battle', wait: '.pick-row', button: 'Start race' },
    ]) {
      await page.goto(`${BASE}${setup.url}`);
      await page.waitForSelector(setup.wait, { timeout: 30000 });
      await settled();
      const checkBar = await page.evaluate((label) => {
        const btn = [...document.querySelectorAll('.setup-bar button')].find((b) => b.textContent.trim() === label);
        const tab = document.querySelector('.tab-bar');
        if (!btn || !tab) return { missing: true };
        const br = btn.getBoundingClientRect();
        const tr = tab.getBoundingClientRect();
        const hit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
        return {
          top: br.top,
          bottom: br.bottom,
          tabTop: tr.top,
          hitsBar: Boolean(hit?.closest('.setup-bar')),
          overflowY: getComputedStyle(document.querySelector('.picker-options')).overflowY,
        };
      }, setup.button);
      if (checkBar.missing || checkBar.top < 0 || checkBar.bottom > 844 || checkBar.bottom > checkBar.tabTop + 1 || !checkBar.hitsBar) {
        throw new Error(`${setup.url} "${setup.button}" failed 390x844 Start-in-viewport check: ${JSON.stringify(checkBar)}`);
      }
      if (checkBar.overflowY === 'auto' || checkBar.overflowY === 'scroll') {
        throw new Error(`${setup.url} picker uses an inner scroll box on phones (overflowY=${checkBar.overflowY})`);
      }
    }

    // Tab bar geometry, touch height >= 44px, header title, and single aria-current across all 4 tabs.
    await page.goto(`${BASE}#/`);
    await page.waitForSelector('.problem-table tbody tr a.problem-link');
    const headerState = await page.evaluate(() => ({
      navHidden: getComputedStyle(document.querySelector('.nav')).display === 'none',
      brandNameHidden: getComputedStyle(document.querySelector('.brand-name')).display === 'none',
      titleVisible: getComputedStyle(document.querySelector('#header-title')).display !== 'none',
      // aria-label on a plain span is not exposed (ARIA 1.2), so the name is the .sr-only text.
      streakAriaLabel: document.querySelector('#streak-chip')?.getAttribute('aria-label'),
      streakSr: document.querySelector('#streak-chip .sr-only')?.textContent,
      streakHiddenParts: [...document.querySelectorAll('#streak-chip [aria-hidden="true"]')].length,
    }));
    if (!headerState.navHidden || !headerState.brandNameHidden || !headerState.titleVisible) {
      throw new Error(`unexpected mobile header state: ${JSON.stringify(headerState)}`);
    }
    if (headerState.streakAriaLabel !== null || !/^(\d+-day streak(, solve one today to keep it|, today is your rest day)?|No streak yet)$/.test(headerState.streakSr ?? '') || headerState.streakHiddenParts < 2) {
      throw new Error(`streak chip not accessible: ${JSON.stringify(headerState)}`);
    }

    const tabs = [
      { key: 'problems', title: 'Problems' },
      { key: 'map', title: 'Map' },
      { key: 'path', title: 'Learning Path' },
      { key: 'companies', title: 'Companies' },
      { key: 'modes', title: 'Modes' },
    ];
    for (const t of tabs) {
      await page.click(`.tab-bar a[data-nav="${t.key}"]`);
      await page.waitForFunction((k) => document.querySelector(`.tab-bar a[data-nav="${k}"]`)?.getAttribute('aria-current') === 'page', t.key);
      const navCheck = await page.evaluate(() => {
        const barLinks = [...document.querySelectorAll('.tab-bar a')].map((a) => {
          const r = a.getBoundingClientRect();
          return { nav: a.dataset.nav, current: a.getAttribute('aria-current'), left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height };
        });
        return {
          barLinks,
          barCurrent: document.querySelectorAll('.tab-bar a[aria-current="page"]').length,
          headerCurrent: document.querySelectorAll('.nav a[aria-current="page"]').length,
          title: document.querySelector('#header-title')?.textContent,
        };
      });
      if (navCheck.barLinks.length !== 5) throw new Error(`expected 5 tab-bar links, got ${navCheck.barLinks.length}`);
      for (const l of navCheck.barLinks) {
        if (l.height < 44 || l.left < -0.5 || l.right > 390.5 || l.top < 0 || l.bottom > 844.5) {
          throw new Error(`tab-bar link ${l.nav} out of bounds or under 44px: ${JSON.stringify(l)}`);
        }
      }
      if (navCheck.barCurrent !== 1 || navCheck.headerCurrent !== 1) {
        throw new Error(`expected single aria-current per nav, got bar=${navCheck.barCurrent} header=${navCheck.headerCurrent}`);
      }
      if (navCheck.title !== t.title) throw new Error(`expected header title "${t.title}", got "${navCheck.title}"`);
    }

    // Keyboard tab order: skip-link -> header -> content (#view) -> tab-bar.
    await page.goto(`${BASE}#/modes`);
    await page.waitForSelector('.mode-card');
    const domOrderOk = await page.evaluate(() => {
      const skip = document.querySelector('.skip-link');
      const header = document.querySelector('.app-header');
      const main = document.querySelector('#view');
      const bar = document.querySelector('.tab-bar');
      const before = (a, b) => Boolean(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
      return before(skip, header) && before(header, main) && before(main, bar);
    });
    if (!domOrderOk) throw new Error('DOM order is not skip-link -> header -> #view -> tab-bar');
    await page.focus('.skip-link');
    const regions = ['skip'];
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      const region = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return 'none';
        if (el.classList.contains('skip-link')) return 'skip';
        if (el.closest('.app-header')) return 'header';
        if (el.closest('#view')) return 'view';
        if (el.closest('.tab-bar')) return 'tab-bar';
        return 'other';
      });
      if (regions[regions.length - 1] !== region) regions.push(region);
      if (region === 'tab-bar') break;
    }
    if (regions.join('>') !== 'skip>header>view>tab-bar') {
      throw new Error(`unexpected keyboard Tab order: ${regions.join(' > ')}`);
    }

    // Mobile lockdown hides both header and tab bar; confirm dialog opens as a full-width bottom sheet.
    await page.goto(`${BASE}#/interview`);
    await page.waitForSelector('.setup-card');
    if (await page.locator('button:has-text("New interview")').isVisible()) {
      await page.click('button:has-text("New interview")');
      await page.waitForSelector('button:has-text("Start interview")');
    }
    await page.click('button:has-text("Start interview")');
    await page.waitForSelector('.session-banner.interview');
    if (await page.locator('.app-header').isVisible()) throw new Error('header visible during 390px lockdown');
    if (await page.locator('.tab-bar').isVisible()) throw new Error('tab-bar visible during 390px lockdown');
    await page.click('button:has-text("End interview")');
    await page.waitForSelector('dialog.modal[open]');
    await page.waitForTimeout(300); // let sheet-up animation finish before measuring
    const sheet = await page.evaluate(() => {
      const dlg = document.querySelector('dialog.modal');
      const r = dlg.getBoundingClientRect();
      const btns = [...dlg.querySelectorAll('.modal-actions .btn')].map((b) => b.getBoundingClientRect().height);
      return { x: r.x, width: r.width, bottom: r.bottom, labelledby: dlg.getAttribute('aria-labelledby'), describedby: dlg.getAttribute('aria-describedby'), btns };
    });
    if (sheet.width < 388 || Math.abs(sheet.bottom - 844) > 2) throw new Error(`mobile dialog is not a full-width bottom sheet: ${JSON.stringify(sheet)}`);
    if (!sheet.labelledby || !sheet.describedby) throw new Error(`dialog missing aria references: ${JSON.stringify(sheet)}`);
    if (sheet.btns.some((h) => h < 44)) throw new Error(`mobile dialog buttons under 44px: ${JSON.stringify(sheet.btns)}`);
    // Clicking the backdrop outside .modal-card closes the dialog and returns focus to End interview.
    await page.mouse.click(10, 10);
    await page.waitForSelector('dialog.modal', { state: 'detached' });
    const focusedAfterBackdrop = await page.evaluate(() => document.activeElement?.textContent?.trim());
    if (focusedAfterBackdrop !== 'End interview') throw new Error(`focus did not return to opener after backdrop dismiss: "${focusedAfterBackdrop}"`);
    await page.click('button:has-text("End interview")');
    await page.waitForSelector('dialog.modal[open]');
    await page.click('dialog.modal button:has-text("End interview")');
    await page.waitForSelector('.score-ring');
    if (!(await page.locator('.app-header').isVisible()) || !(await page.locator('.tab-bar').isVisible())) {
      throw new Error('header or tab-bar not restored after 390px interview');
    }
    if ((await page.locator('footer.site-links a[href="privacy.html"]').count()) !== 1) {
      throw new Error('interview report missing shared footer');
    }

    await page.goto(`${BASE}#/`);
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check('quiz on a phone: the tab bar steps aside, the feedback and Next scroll into view after each answer, and each question starts below the sticky HUD', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const qp = await ctx.newPage();
    qp.on('console', (m) => m.type() === 'error' && errors.push(`console (phone quiz): ${m.text()}`));
    qp.on('pageerror', (e) => errors.push(`pageerror (phone quiz): ${e.message}`));
    await qp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await qp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
      localStorage.setItem('lfb:quiz-lang', 'en');
    });
    await qp.goto(`${BASE}#/quiz/daily`);
    for (let i = 0; i < 5; i++) {
      await qp.waitForSelector('.quiz-option:not(:disabled)');
      const fresh = await qp.evaluate(() => ({
        tab: getComputedStyle(document.querySelector('.tab-bar')).display,
        q: document.querySelector('.quiz-q').getBoundingClientRect().top,
        hud: document.querySelector('.quiz-hud').getBoundingClientRect().bottom,
      }));
      if (fresh.tab !== 'none') throw new Error(`question ${i + 1}: tab bar shown during play (${fresh.tab})`);
      if (fresh.q < fresh.hud) throw new Error(`question ${i + 1} starts under the sticky HUD: ${JSON.stringify(fresh)}`);
      await qp.tap('.quiz-option >> nth=0');
      // The reveal scrolls smoothly: wait for it to land, then check nothing covers Next.
      const landed = await qp
        .waitForFunction(() => {
          const n = document.querySelector('.quiz-next')?.getBoundingClientRect();
          const v = document.querySelector('.quiz-verdict')?.getBoundingClientRect();
          const hud = document.querySelector('.quiz-hud').getBoundingClientRect();
          return n && v && n.top >= hud.bottom && n.bottom <= innerHeight && v.top >= hud.bottom - 1;
        }, null, { timeout: 4000 })
        .then(() => true, () => false);
      const at = await qp.evaluate(() => {
        const n = document.querySelector('.quiz-next').getBoundingClientRect();
        const hit = document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2);
        return { next: [Math.round(n.top), Math.round(n.bottom)], verdict: Math.round(document.querySelector('.quiz-verdict').getBoundingClientRect().top), hud: Math.round(document.querySelector('.quiz-hud').getBoundingClientRect().bottom), vh: innerHeight, hitsNext: Boolean(hit?.closest('.quiz-next')) };
      });
      if (!landed || !at.hitsNext) throw new Error(`answer ${i + 1}: feedback or Next not in view on a phone: ${JSON.stringify(at)}`);
      await qp.tap('.quiz-next');
    }
    await qp.waitForSelector('.quiz-results');
    const after = await qp.evaluate(() => ({ tab: getComputedStyle(document.querySelector('.tab-bar')).display, playing: document.body.classList.contains('quiz-playing') }));
    if (after.tab === 'none' || after.playing) throw new Error(`tab bar not back after the quiz: ${JSON.stringify(after)}`);
    if (shotsDir) await qp.screenshot({ path: `${shotsDir}/390-quiz-daily-results.png` });
    await ctx.close();
  });

  await check('touch: every control on the browse and setup screens is at least 44px tall, and chips and tags look different', async () => {
    // hasTouch makes (pointer: coarse) match, which is what promotes the --ctl-* tokens to 44 px.
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const touch = await ctx.newPage();
    touch.on('console', (m) => m.type() === 'error' && errors.push(`console (touch page): ${m.text()}`));
    touch.on('pageerror', (e) => errors.push(`pageerror (touch page): ${e.message}`));
    // Accounts on with a stub client, so the Sign in panel is measured too; no network.
    await touch.route('**/@supabase/supabase-js@*/+esm', (r) =>
      r.fulfill({ contentType: 'text/javascript', body: 'export function createClient() { return { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({}) } }; }' }),
    );
    await touch.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await touch.addInitScript(NUDGES_SPENT);
    await touch.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = 'https://example.supabase.co';
      window.LFB_SUPABASE_ANON_KEY = 'public-anon-key';
    });
    const undersized = () =>
      touch.evaluate(() => {
        const out = [];
        for (const root of ['.app-header', '#view', '.tab-bar'].map((sel) => document.querySelector(sel)).filter(Boolean)) {
          for (const el of root.querySelectorAll('a[href], button, input:not([type="hidden"]), select, summary')) {
            // A checkbox or radio is tapped through its label, so the label is the target.
            const target = el.matches('input[type="checkbox"], input[type="radio"]') ? (el.closest('label') ?? el) : el;
            const r = target.getBoundingClientRect();
            if (!r.width || !r.height || getComputedStyle(target).visibility === 'hidden') continue;
            // Allow-list: links inside running text, which follow the line height by design.
            if (el.closest('p, .hint-text, .page-sub, .statement')) continue;
            // 43.5 absorbs subpixel layout (a 44 px control can measure 43.99).
            if (r.height < 43.5) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 30)}" ${r.height.toFixed(1)}px`);
          }
        }
        return [...new Set(out)];
      });
    const screens = [
      { url: '#/', wait: '.problem-table tbody tr a.problem-link', name: '390-touch-dashboard' },
      { url: '#/path', wait: '.path-row', name: '390-touch-path' },
      { url: '#/companies', wait: '.company-card', name: '390-touch-companies' },
      { url: '#/companies/google', wait: '.problem-table tbody tr', name: '390-touch-company' },
      { url: '#/modes', wait: '.mode-card', name: '390-touch-modes' },
      { url: '#/interview', wait: '.company-option[data-slug="google"]', name: '390-touch-interview', startButton: 'Start interview' },
      { url: '#/battle', wait: '.pick-row', name: '390-touch-battle', startButton: 'Start race' },
      { url: 'privacy.html', wait: 'article.legal h1', name: '390-touch-privacy' },
      { url: 'accessibility.html', wait: 'article.legal h1:visible', name: '390-touch-accessibility' },
      { url: '#/map', wait: '.map-svg .district', name: '390-touch-map' },
      { url: '#/daily', wait: '.cal-day', name: '390-touch-daily' },
      { url: '#/quiz', wait: '.quiz-topic', name: '390-touch-quiz' },
      { url: '#/quiz/daily', wait: '.quiz-option', name: '390-touch-quiz-daily' },
      { url: '#/me', wait: '.profile-page', name: '390-touch-profile' },
    ];
    for (const sc of screens) {
      await touch.goto(`${BASE}${sc.url}`);
      await touch.waitForSelector(sc.wait, { timeout: 30000 });
      await touch.waitForTimeout(300);
      const bad = await undersized();
      if (bad.length) throw new Error(`${sc.url} has touch targets under 44px:\n  ${bad.join('\n  ')}`);
      if (sc.startButton) {
        await settled(touch);
        const startCheck = await touch.evaluate((label) => {
          const btn = [...document.querySelectorAll('.setup-bar button')].find((b) => b.textContent.trim() === label);
          const tab = document.querySelector('.tab-bar');
          if (!btn || !tab) return { missing: true };
          const br = btn.getBoundingClientRect();
          const tr = tab.getBoundingClientRect();
          const hit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
          return { top: br.top, bottom: br.bottom, tabTop: tr.top, hitsBar: Boolean(hit?.closest('.setup-bar')), barHeight: document.querySelector('.setup-bar').getBoundingClientRect().height };
        }, sc.startButton);
        // One slim row on a phone: as a card it covered the pickers' filters on first load.
        if (startCheck.missing || startCheck.top < 0 || startCheck.bottom > 844 || startCheck.bottom > startCheck.tabTop + 1 || !startCheck.hitsBar || startCheck.barHeight > 80) {
          throw new Error(`${sc.url} "${sc.startButton}" failed 390x844 touch Start-in-viewport check: ${JSON.stringify(startCheck)}`);
        }
      }
      if (shotsDir) await touch.screenshot({ path: `${shotsDir}/${sc.name}.png` });
    }
    // The Sign in panel (a phone sheet) follows the same rule.
    await touch.goto(`${BASE}#/`);
    await touch.click('#account .account-toggle');
    await touch.waitForSelector('.account-menu:not([hidden]) button:has-text("Continue with GitHub")');
    const panel = await touch.evaluate(() => [...document.querySelectorAll('.account-menu button')].map((b) => b.getBoundingClientRect().height));
    if (panel.some((hgt) => hgt < 43.5)) throw new Error(`account panel buttons under 44px: ${JSON.stringify(panel)}`);
    // One shape per job: a filter chip is a pill, a static tag is a 4px rectangle, and a selected
    // chip shows a check mark, so selection is not colour alone. On a 390x844 phone the first
    // problem link must be visible without scrolling (within the first 844 px).
    await touch.goto(`${BASE}#/`);
    await touch.waitForSelector('.problem-table tbody tr a.problem-link');
    await touch.waitForSelector('.today-card .today-cta');
    const firstRow = await touch.evaluate(() => {
      const link = document.querySelector('.dashboard-table tbody tr a.problem-link');
      const row = link.closest('tr');
      const lr = link.getBoundingClientRect();
      const rr = row.getBoundingClientRect();
      return { linkTop: lr.top, linkBottom: lr.bottom, rowHeight: rr.height };
    });
    if (firstRow.linkTop < 0 || firstRow.linkBottom > 844 || firstRow.linkTop >= 788) {
      throw new Error(`first problem link is below the fold at 390x844: ${JSON.stringify(firstRow)}`);
    }
    if (firstRow.rowHeight < 52) {
      throw new Error(`mobile dashboard list row under 52px: ${JSON.stringify(firstRow)}`);
    }
    // The phone list comes a page at a time: 30 rows, then Show more adds 30 and focuses the
    // first new problem; a new search starts again from the first page.
    // The Sign in panel opened above is still open (same-hash goto does not reload): close it first.
    await touch.keyboard.press('Escape');
    await touch.waitForSelector('.account-menu', { state: 'hidden' });
    const listState = () => touch.evaluate(() => ({ rows: document.querySelectorAll('.dashboard-table tbody tr').length, more: document.querySelector('.list-more:not([hidden]) .list-more-btn')?.textContent ?? null, focusRow: [...document.querySelectorAll('.dashboard-table tbody tr')].indexOf(document.activeElement?.closest('tr')) }));
    const firstPage = await listState();
    if (firstPage.rows !== 30 || firstPage.more !== 'Show 30 more') throw new Error(`phone list first page: ${JSON.stringify(firstPage)}`);
    await touch.tap('.list-more-btn');
    const secondPage = await listState();
    if (secondPage.rows !== 60 || secondPage.focusRow !== 30) throw new Error(`phone list after Show more: ${JSON.stringify(secondPage)}`);
    await touch.fill('.dashboard-search', 'a');
    await touch.fill('.dashboard-search', '');
    const reset = await listState();
    if (reset.rows !== 30) throw new Error(`phone list after a new search: ${JSON.stringify(reset)}`);
    const shapes = await touch.evaluate(() => {
      const chip = document.querySelector('.chip-group[aria-label="Difficulty"] .chip[aria-pressed="true"]');
      const tag = document.querySelector('.problem-table .tag');
      const diff = document.querySelector('.problem-table .difficulty');
      return {
        chipRadius: parseFloat(getComputedStyle(chip).borderTopLeftRadius),
        chipCheck: getComputedStyle(chip, '::before').content,
        tagRadius: parseFloat(getComputedStyle(tag).borderTopLeftRadius),
        tagBorder: getComputedStyle(tag).borderTopWidth,
        diffDot: getComputedStyle(diff, '::before').width,
        diffText: diff.textContent,
      };
    });
    if (shapes.chipRadius < 15 || shapes.tagRadius > 4 || shapes.tagBorder !== '0px' || !/✓/.test(shapes.chipCheck)) {
      throw new Error(`chip and tag shapes are not distinct: ${JSON.stringify(shapes)}`);
    }
    // Atlas (docs/DESIGN.md): difficulty is three pips (1, 2 or 3 filled) plus the word, so it reads without colour.
    if (parseFloat(shapes.diffDot) < 15 || !/^(Easy|Medium|Hard)$/.test(shapes.diffText)) throw new Error(`difficulty is not pips plus word: ${JSON.stringify(shapes)}`);
    await ctx.close();
  });

  await check('iPhone in Safari: notifications explain the Home Screen in three steps; the manifest and its icons load', async () => {
    // Safari in a tab has no Push API; only a site opened from the Home Screen gets one (ADR 0011).
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    });
    const ip = await ctx.newPage();
    ip.on('console', (m) => m.type() === 'error' && errors.push(`console (iPhone page): ${m.text()}`));
    ip.on('pageerror', (e) => errors.push(`pageerror (iPhone page): ${e.message}`));
    await ip.route('**/@supabase/supabase-js@*/+esm', (r) =>
      r.fulfill({ contentType: 'text/javascript', body: 'export function createClient() { return { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({}) } }; }' }),
    );
    await ip.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await ip.addInitScript(NUDGES_SPENT);
    await ip.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = 'https://example.supabase.co';
      window.LFB_SUPABASE_ANON_KEY = 'public-anon-key';
      delete window.PushManager;
      delete window.Notification;
    });
    await ip.goto(`${BASE}#/me`);
    await ip.waitForSelector('#push-device-status:has-text("Home Screen")');
    if (await ip.locator('.push-switch').count()) throw new Error('an iPhone tab shows a switch it cannot honour');
    const how = ip.locator('.push-how');
    if ((await how.getAttribute('aria-expanded')) !== 'false' || !(await ip.isHidden('#push-guide'))) throw new Error('the guide must start closed');
    await how.click();
    await ip.waitForSelector('#push-guide:not([hidden])');
    const guide = await ip.evaluate(() => ({
      steps: [...document.querySelectorAll('.push-step strong')].map((e) => e.textContent),
      expanded: document.querySelector('.push-how').getAttribute('aria-expanded'),
      label: document.querySelector('.push-how').textContent,
      targets: [...document.querySelectorAll('.push-how, .push-guide button')].map((b) => b.getBoundingClientRect().height),
      appIcon: document.querySelector('.push-step-app')?.naturalWidth ?? 0,
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    if (JSON.stringify(guide.steps) !== '["Tap Share","Tap Add to Home Screen","Open Leet Berger from your Home Screen"]' || guide.expanded !== 'true' || guide.label !== 'Hide the steps' || guide.appIcon !== 180 || guide.overflow > 0) throw new Error(`iPhone guide: ${JSON.stringify(guide)}`);
    if (guide.targets.some((t) => t < 43.5)) throw new Error(`guide buttons under 44px: ${JSON.stringify(guide.targets)}`);
    if (shotsDir) await ip.locator('#profile-reminders').screenshot({ path: `${shotsDir}/390-iphone-guide.png` });
    await ip.click('.push-guide button:has-text("Close")');
    await ip.waitForSelector('#push-guide', { state: 'hidden' });
    if ((await ip.evaluate(() => document.activeElement?.className)) !== 'btn btn-secondary btn-sm push-how') throw new Error('closing the guide must return focus to its button');
    // What Add to Home Screen reads: the manifest (standalone, this site) and the icons it names.
    const shell = await ip.evaluate(async () => {
      const link = document.querySelector('link[rel="manifest"]');
      const res = await fetch(link.href);
      const m = await res.json();
      const icons = await Promise.all([...m.icons.map((i) => new URL(i.src, link.href).href), document.querySelector('link[rel="apple-touch-icon"]').href].map(async (u) => (await fetch(u)).status));
      return { type: res.headers.get('content-type'), display: m.display, icons, worker: (await fetch('sw.js')).status };
    });
    if (!/manifest\+json/.test(shell.type) || shell.display !== 'standalone' || shell.icons.some((s) => s !== 200) || shell.worker !== 200) throw new Error(`web app shell: ${JSON.stringify(shell)}`);
    await ctx.close();
  });

  // Its own page: the blocked CDN request is logged as a failed resource, which is the point here.
  await check('without Monaco, TypeScript reports honestly that it needs the editor and nothing crashes', async () => {
    const offline = await browser.newPage();
    await offline.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await offline.addInitScript(() => {
      window.LFB_SUPABASE_URL = '';
      window.LFB_SUPABASE_ANON_KEY = '';
    });
    const offlineErrors = [];
    offline.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && offlineErrors.push(m.text()));
    offline.on('pageerror', (e) => offlineErrors.push(e.message));
    await offline.route(/monaco-editor@/, (route) => route.abort());
    await offline.goto(`${BASE}#/problem/smallest-base-segment`);
    await offline.waitForSelector('textarea.fallback-editor', { timeout: 30000 });
    await offline.selectOption('.toolbar select[aria-label="Language"]', 'typescript');
    await offline.click('button[data-action="run"]');
    await offline.waitForFunction(() => /Language Not Supported Yet/.test(document.querySelector('.result-head')?.textContent ?? ''), null, { timeout: 15000 });
    await offline.waitForFunction(() => /could not load/.test(document.querySelector('.case-detail')?.textContent ?? ''));
    await offline.selectOption('.toolbar select[aria-label="Language"]', 'javascript');
    await offline.close();
    if (offlineErrors.length) throw new Error(offlineErrors.join(' | '));
  });

  await check('dashboard: problem of the day and weak spots from the session so far', async () => {
    await page.goto(`${BASE}#/`);
    await page.waitForSelector('.today-card .problem-link', { timeout: 15000 });
    // Earlier steps solved problems after revealing the solution, which must surface as weak spots.
    await page.waitForSelector('.weak-list li', { timeout: 15000 });
    await expectText('.weak-list', /solution revealed/);
    await shot('17-today');
    const href = await page.locator('.today-card .problem-link').getAttribute('href');
    await page.click('.today-card .problem-link');
    await page.waitForFunction((h) => location.hash === h, href);
    await page.waitForSelector('.problem-title');
  });

  await check('accounts: hidden without config; Sign in offers Google and GitHub; a session shows the user; GitHub sync pushes an Accepted solve', async () => {
    if (await page.locator('#account button').count()) throw new Error('sign-in shown although accounts are not configured');
    if (await page.locator('.site-links-feedback').count()) throw new Error('feedback link shown although accounts are not configured');
    // A separate page (and storage) so the stubbed account never touches the main page's progress.
    const acct = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    acct.on('pageerror', (e) => errors.push(`account page: ${e.message}`));
    acct.on('console', (m) => m.type() === 'error' && errors.push(`console (account page): ${m.text()}`));
    // A stub stands in for supabase-js: no network, and the test decides whether a session exists.
    const stub = (signedIn) => `export function createClient() {
      const listeners = [];
      const user = ${signedIn ? "{ id: 'u1', email: 'ada@example.com', user_metadata: { full_name: 'Ada' } }" : 'null'};
      // Uploads are kept on the page, so a check can see what reached "the account".
      // The account's record: empty, unless a check puts one in sessionStorage (another device's choices).
      const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: sessionStorage.getItem('e2e-remote') ? { state: JSON.parse(sessionStorage.getItem('e2e-remote')) } : null, error: null }), upsert: async (row) => { (globalThis.__upserts ??= []).push(JSON.parse(JSON.stringify(row))); return { error: null }; } };
      return { auth: { getSession: async () => ({ data: { session: user ? { user, access_token: 'jwt' } : null } }), onAuthStateChange: (cb) => { listeners.push(cb); return {}; }, signInWithOAuth: async (o) => { window.__oauth = o; return {}; }, signOut: async () => { localStorage.removeItem('sb-example-auth-token'); listeners.forEach((l) => l('SIGNED_OUT', null)); return {}; } }, from: () => chain };
    }`;
    const acctRequests = [];
    acct.on('request', (r) => acctRequests.push(r.url()));
    let signedIn = false;
    await acct.route('**/@supabase/supabase-js@*/+esm', (r) => r.fulfill({ contentType: 'text/javascript', body: stub(signedIn) }));
    // A fake github-sync Edge Function: first not linked (the wizard), then linked to one repository; records pushes.
    const pushes = [];
    let linked = false;
    await acct.route('https://example.supabase.co/functions/v1/github-sync/**', async (r) => {
      const path = new URL(r.request().url()).pathname;
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      if (path.endsWith('/push')) {
        pushes.push(JSON.parse(r.request().postData()));
        return r.fulfill({ contentType: 'application/json', headers: cors, body: '{"ok":true,"repo":"ada/practice","url":"https://github.com/ada/practice/commit/x"}' });
      }
      return r.fulfill({ contentType: 'application/json', headers: cors, body: linked ? '{"linked":true,"repo":"ada/practice","autoSync":true}' : '{"linked":false,"githubUser":true}' });
    });
    // A fake feedback Edge Function: records what the form sends.
    const feedbackCalls = [];
    await acct.route('https://example.supabase.co/functions/v1/feedback/**', async (r) => {
      const req = r.request();
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
      if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      feedbackCalls.push({ path: new URL(req.url()).pathname, auth: req.headers().authorization ?? null, body: JSON.parse(req.postData() ?? '{}') });
      return r.fulfill({ headers: cors, contentType: 'application/json', body: '{"ok":true}' });
    });
    // A fake push Edge Function (ADR 0011): remembers the account's hours, kinds off and devices.
    const pushCalls = [];
    const pushServer = { hours: [16, 20], off: [], timeZone: 'UTC', devices: 0 };
    await acct.route('https://example.supabase.co/functions/v1/push/**', async (r) => {
      const req = r.request();
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
      if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const route = new URL(req.url()).pathname.replace(/^.*\/push/, '');
      const body = req.postData() ? JSON.parse(req.postData()) : null;
      pushCalls.push({ route, method: req.method(), auth: req.headers().authorization ?? null, body });
      if (route === '/key') return r.fulfill({ headers: cors, contentType: 'application/json', body: '{"publicKey":"BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U"}' });
      if (route === '/test') return r.fulfill({ headers: cors, contentType: 'application/json', body: '{"sent":true}' });
      if (route === '/subscribe') pushServer.devices = 1;
      if (route === '/unsubscribe') pushServer.devices = 0;
      if (body?.hours) pushServer.hours = body.hours;
      if (body?.off) pushServer.off = body.off;
      if (body?.timeZone) pushServer.timeZone = body.timeZone;
      return r.fulfill({ headers: cors, contentType: 'application/json', body: JSON.stringify(pushServer) });
    });
    await acct.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await acct.addInitScript(NUDGES_SPENT);
    await acct.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = 'https://example.supabase.co';
      window.LFB_SUPABASE_ANON_KEY = 'public-anon-key';
      window.LFB_GITHUB_APP_SLUG = 'lfb-sync';
      // Headless Chromium has no push service to subscribe with, and reports notifications as denied
      // even when granted: a stand-in permission prompt (it says yes) and subscription, kept in
      // storage so they outlive a reload like real ones. The service worker itself is real (sw.js).
      Object.defineProperty(Notification, 'permission', { configurable: true, get: () => localStorage.getItem('__e2ePermission') ?? 'default' });
      Notification.requestPermission = async () => (localStorage.setItem('__e2ePermission', 'granted'), 'granted');
      const KEY = '__e2eSubscription';
      const make = () => ({
        endpoint: 'https://push.example/e2e-device',
        options: {},
        toJSON: () => ({ endpoint: 'https://push.example/e2e-device', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }),
        unsubscribe: async () => (localStorage.removeItem(KEY), true),
      });
      PushManager.prototype.getSubscription = async () => (localStorage.getItem(KEY) ? make() : null);
      PushManager.prototype.subscribe = async (opts) => {
        if (!opts.userVisibleOnly || opts.applicationServerKey.length !== 65) throw new Error('bad subscribe options');
        localStorage.setItem(KEY, '1');
        return make();
      };
    });
    await acct.goto(`${BASE}#/`);
    // Signed out and no auth callback: the menu renders from config alone, supabase-js is not fetched yet.
    await acct.waitForSelector('#account button:has-text("Sign in")');
    await acct.waitForTimeout(300);
    if (acctRequests.some((u) => u.includes('supabase-js'))) throw new Error('supabase-js loaded before the Sign in click');
    // Feedback needs an account: a signed-out visitor gets the sign-in dialog, not the form.
    await acct.click('footer.site-links .site-links-feedback');
    await acct.waitForSelector('dialog.feedback-signin[open] button:has-text("Continue with Google")');
    if ((await acct.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Continue with Google') throw new Error('feedback sign-in dialog did not focus Google');
    if (await acct.locator('dialog.feedback textarea').count()) throw new Error('feedback form shown to a signed-out visitor');
    await acct.keyboard.press('Escape');
    await acct.waitForSelector('dialog.feedback-signin', { state: 'detached' });
    if ((await acct.evaluate(() => document.activeElement?.className)) !== 'site-links-feedback') throw new Error('closing the feedback sign-in did not restore focus');
    // Keyboard open with ArrowDown: opens menu, focuses the first menuitem (no double-jump), and keeps focus across supabase-js lazy-load.
    await acct.focus('#account button:has-text("Sign in")');
    await acct.keyboard.press('ArrowDown');
    await acct.waitForFunction(() => document.querySelector('.account-menu button')?.textContent?.includes('Google'));
    // A disclosure, not an ARIA menu: the panel holds hints and a wizard, which role="menu" forbids.
    const semantics = await acct.evaluate(() => {
      const toggle = document.querySelector('#account .account-toggle');
      return {
        roles: document.querySelectorAll('#account [role="menu"], #account [role="menuitem"], #account [aria-haspopup]').length,
        controls: toggle?.getAttribute('aria-controls'),
        panelId: document.querySelector('#account .account-menu')?.id,
      };
    });
    if (semantics.roles || !semantics.controls || semantics.controls !== semantics.panelId) throw new Error(`account panel semantics: ${JSON.stringify(semantics)}`);
    const firstItem = await acct.evaluate(() => document.activeElement?.textContent?.trim());
    if (firstItem !== 'Continue with Google') throw new Error(`ArrowDown on Sign in should focus first item, got "${firstItem}"`);
    await acct.waitForTimeout(300);
    if (!acctRequests.some((u) => u.includes('supabase-js'))) throw new Error('opening Sign in did not load supabase-js');
    const retainedItem = await acct.evaluate(() => document.activeElement?.textContent?.trim());
    if (retainedItem !== 'Continue with Google') throw new Error(`focus lost across supabase-js load render: "${retainedItem}"`);
    await acct.keyboard.press('ArrowDown');
    if ((await acct.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Continue with GitHub') throw new Error('ArrowDown did not move to second menuitem');
    await acct.keyboard.press('ArrowUp');
    if ((await acct.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Continue with Google') throw new Error('ArrowUp did not move back to first menuitem');
    await acct.keyboard.press('End');
    // The last item is the link to the profile page, which a guest uses for preferences and data.
    if ((await acct.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Profile and settings') throw new Error('End did not focus last menuitem');
    await acct.keyboard.press('Home');
    if ((await acct.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Continue with Google') throw new Error('Home did not focus first menuitem');
    // Escape closes the menu and returns focus to the Sign in toggle.
    await acct.keyboard.press('Escape');
    const afterEsc = await acct.evaluate(() => ({
      hidden: document.querySelector('.account-menu')?.hidden,
      expanded: document.querySelector('#account .account-toggle')?.getAttribute('aria-expanded'),
      active: document.activeElement?.textContent?.trim(),
    }));
    if (!afterEsc.hidden || afterEsc.expanded !== 'false' || afterEsc.active !== 'Sign in') {
      throw new Error(`Escape did not close menu and restore focus: ${JSON.stringify(afterEsc)}`);
    }
    // Re-open with click, verify outside click closes and returns focus to toggle.
    await acct.click('#account button:has-text("Sign in")');
    await acct.waitForSelector('.account-menu button:has-text("Continue with Google")');
    await acct.waitForSelector('.account-menu button:has-text("Continue with GitHub")');
    if (shotsDir) await acct.screenshot({ path: `${shotsDir}/19-sign-in.png` });
    await acct.click('.page-head h1');
    const afterOutside = await acct.evaluate(() => ({
      hidden: document.querySelector('.account-menu')?.hidden,
      active: document.activeElement?.textContent?.trim(),
    }));
    if (!afterOutside.hidden || afterOutside.active !== 'Sign in') {
      throw new Error(`outside click did not close menu and restore focus: ${JSON.stringify(afterOutside)}`);
    }
    // Mobile account menu shows a dimmed backdrop and closes cleanly on backdrop click.
    await acct.setViewportSize({ width: 390, height: 844 });
    await acct.click('#account button:has-text("Sign in")');
    await acct.waitForSelector('.account-backdrop:not([hidden])');
    const mobileMenu = await acct.evaluate(() => {
      const bd = document.querySelector('.account-backdrop');
      const m = document.querySelector('.account-menu').getBoundingClientRect();
      return { bdDisplay: getComputedStyle(bd).display, left: m.left, right: m.right, top: m.top };
    });
    // Same 12 px gutter on both sides (a stray right: auto once left about 2 px on the right).
    if (mobileMenu.bdDisplay === 'none' || mobileMenu.left < 0 || mobileMenu.right > 390.5 || Math.abs(mobileMenu.left - (390 - mobileMenu.right)) > 1) {
      throw new Error(`unexpected mobile account menu/backdrop layout: ${JSON.stringify(mobileMenu)}`);
    }
    if (shotsDir) await acct.screenshot({ path: `${shotsDir}/390-account-menu.png` });
    await acct.mouse.click(195, 700);
    await acct.waitForSelector('.account-menu', { state: 'hidden' });
    if ((await acct.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Sign in') {
      throw new Error('backdrop click did not restore focus to Sign in toggle');
    }
    await acct.setViewportSize({ width: 1440, height: 900 });
    // A guest plays today's daily quiz first; the results ask to sign in to put the score on the
    // board. Sign-in comes back to the page it started from (the provider returns to the site root
    // with ?code=), and there the play kept on the device is sent once, as choices.
    const guestSubmits = [];
    const guestBoard = async (r) => {
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const url = new URL(r.request().url());
      const signed = /Bearer jwt/.test(r.request().headers().authorization ?? '');
      const day = url.searchParams.get('day') ?? JSON.parse(r.request().postData() ?? '{}').day ?? '';
      const board = (played) => ({ day, week: { start: day, end: day }, players: played ? 1 : 0, daily: played ? [{ rank: 1, name: 'Ada', correct: 3, total: 5, ms: 30000, you: true }] : [], weekly: [], ...(signed ? { me: { name: 'Ada', played, streak: played ? 1 : 0 } } : {}) });
      if (url.pathname.endsWith('/submit')) {
        guestSubmits.push(JSON.parse(r.request().postData() ?? '{}'));
        return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ recorded: true, board: board(true) }) });
      }
      return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify(board(guestSubmits.length > 0)) });
    };
    await acct.route('https://example.supabase.co/functions/v1/daily-quiz/**', guestBoard);
    await acct.evaluate(() => { localStorage.setItem('lfb:quiz-lang', 'en'); localStorage.removeItem('lfb:quiz:v1'); });
    await acct.goto(`${BASE}#/quiz/daily`);
    await acct.waitForSelector('.quiz-option:not(:disabled)');
    for (let i = 0; i < 5; i++) {
      await acct.click('.quiz-option:not(:disabled) >> nth=0');
      await acct.click('.quiz-next');
    }
    await acct.waitForSelector('.quiz-results .quiz-board-join:has-text("Your score is saved on this device")');
    if (guestSubmits.length) throw new Error('a guest play was sent before signing in');
    await acct.click('.quiz-board-join button.btn-auth-google');
    await acct.waitForFunction(() => sessionStorage.getItem('lfb:return-to') === '#/quiz/daily');
    // The route also rides in redirectTo, so a return in another tab lands there too.
    const redirectTo = await acct.evaluate(() => window.__oauth?.options?.redirectTo);
    if (redirectTo !== `${BASE}#/quiz/daily`) throw new Error(`sign-in redirectTo should carry the route: ${redirectTo}`);
    signedIn = true;
    await acct.evaluate(() => localStorage.setItem('sb-example-auth-token', '{}'));
    await acct.goto(`${BASE}?code=e2e`);
    await acct.waitForSelector('.quiz-result-card h1:has-text("Done for today")');
    const back = await acct.evaluate(() => ({ hash: location.hash, saved: sessionStorage.getItem('lfb:return-to') }));
    if (back.hash !== '#/quiz/daily' || back.saved !== null) throw new Error(`sign-in did not return to the daily quiz: ${JSON.stringify(back)}`);
    await acct.waitForSelector('.quiz-board-row.is-you');
    if (guestSubmits.length !== 1 || guestSubmits[0].answers?.length !== 5 || !(guestSubmits[0].ms >= 0)) throw new Error(`the stored guest play should reach the board once, after sign-in: ${JSON.stringify(guestSubmits)}`);
    // Back to a guest for the steps below.
    signedIn = false;
    await acct.unroute('https://example.supabase.co/functions/v1/daily-quiz/**', guestBoard);
    await acct.evaluate(() => { localStorage.removeItem('sb-example-auth-token'); localStorage.removeItem('lfb:quiz:v1'); });
    await acct.goto(`${BASE}#/`);
    await acct.reload();
    await acct.waitForSelector('.today-quiz');
    if (await acct.locator('.quiz-signin-note').count()) throw new Error('the daily quiz card still says sign in to play');

    // Livia Ghost: switched on from the hub, the daily quiz plays off the board; the HUD and
    // results say so, and nothing is ever sent to /submit (now or on a later visit).
    const ghostSubmits = [];
    const ghostBoard = async (r) => {
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const url = new URL(r.request().url());
      if (url.pathname.endsWith('/submit')) ghostSubmits.push(r.request().postData());
      const day = url.searchParams.get('day') ?? '';
      const six = Array.from({ length: 6 }, (_, i) => ({ rank: i + 1, name: `Player ${i + 1}`, correct: 5 - Math.floor(i / 2), total: 5, ms: 60000 + i * 5000, you: false }));
      return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ day, week: { start: day, end: day }, players: 6, daily: six, weekly: [] }) });
    };
    /** The board as drawn: real rows, whether the podium note is there, and whether a hidden name reached the page. */
    const boardState = () => acct.evaluate(() => ({ rows: document.querySelectorAll('.quiz-board-row').length, ghost: Boolean(document.querySelector('.quiz-board-ghost')), leak: /Player [4-6]/.test(document.querySelector('.quiz-board')?.textContent ?? '') }));
    await acct.route('https://example.supabase.co/functions/v1/daily-quiz/**', ghostBoard);
    await acct.evaluate(() => { localStorage.setItem('lfb:quiz-lang', 'en'); localStorage.removeItem('lfb:quiz:v1'); });
    await acct.goto(`${BASE}#/quiz`);
    await acct.click('label.quiz-ghost-switch');
    await acct.waitForSelector('#quiz-ghost:checked');
    await acct.goto(`${BASE}#/quiz/daily`);
    await acct.waitForSelector('.quiz-hud .eyebrow:has-text("Livia Ghost")');
    for (let i = 0; i < 5; i++) {
      await acct.click('.quiz-option:not(:disabled) >> nth=0');
      await acct.click('.quiz-next');
    }
    await acct.waitForSelector('.quiz-results .quiz-ghost-kept');
    // Livia Ghost works both ways: the podium, stand-ins below it, and no hidden name in the page.
    await acct.waitForSelector('.quiz-board-ghost');
    const podium = await boardState();
    if (podium.rows !== 3 || podium.leak) throw new Error(`Livia Ghost should see only the podium: ${JSON.stringify(podium)}`);
    if (shotsDir) await acct.screenshot({ path: `${shotsDir}/quiz-livia-ghost-results.png` });
    if (shotsDir) await acct.locator('.quiz-board').screenshot({ path: `${shotsDir}/quiz-livia-ghost-podium.png` });
    const ghostDay = await acct.evaluate(() => Object.values(JSON.parse(localStorage.getItem('lfb:quiz:v1')).daily)[0]);
    if (!ghostDay?.ghost || ghostDay.play) throw new Error(`a Livia Ghost play should be stored as ghost, with no play: ${JSON.stringify(ghostDay)}`);
    // The hub: the switch is on; turning it off answers with a line.
    await acct.goto(`${BASE}#/quiz`);
    await acct.waitForSelector('#quiz-ghost:checked');
    // A quiet line beside the switch says what it does: confirmed while on, asked while off.
    await acct.waitForSelector('#quiz-ghost-note:has-text("stays off the leaderboard")');
    if (shotsDir) await acct.screenshot({ path: `${shotsDir}/quiz-livia-ghost-hub.png` });
    await acct.click('label.quiz-ghost-switch');
    await acct.waitForSelector('.toast:has-text("Livia Ghost off")');
    await acct.waitForSelector('#quiz-ghost-note:has-text("Want to stay off the leaderboard?")');
    if (shotsDir) await acct.locator('.quiz-daily').screenshot({ path: `${shotsDir}/quiz-livia-ghost-off.png` });
    // The switch rides in the quiz record, which follows the account; switched off, it says so there.
    const ghostRec = await acct.evaluate(() => JSON.parse(localStorage.getItem('lfb:quiz:v1')).ghost);
    if (ghostRec?.on !== false || !ghostRec.at) throw new Error(`switching Livia Ghost off should be stored in the quiz record: ${JSON.stringify(ghostRec)}`);
    // Off, the whole board; back on, the podium, and its button turns it off in place.
    await acct.goto(`${BASE}#/quiz/board`);
    await acct.waitForSelector('.quiz-board-row >> nth=5');
    if ((await boardState()).ghost) throw new Error('the podium note showed with Livia Ghost off');
    await acct.goto(`${BASE}#/quiz`);
    await acct.click('label.quiz-ghost-switch');
    await acct.waitForSelector('#quiz-ghost:checked');
    await acct.goto(`${BASE}#/quiz/board`);
    await acct.waitForSelector('.quiz-board-ghost');
    await acct.click('.quiz-board-ghost-off');
    await acct.waitForSelector('.quiz-board-row >> nth=5');
    const opened = await boardState();
    if (opened.ghost || opened.rows !== 6) throw new Error(`turning Livia Ghost off on the board should show it all: ${JSON.stringify(opened)}`);
    await acct.goto(`${BASE}#/quiz/daily`);
    await acct.waitForSelector('.quiz-ghost-kept');
    if (ghostSubmits.length) throw new Error(`Livia Ghost sent a play to the board: ${ghostSubmits[0]}`);
    await acct.unroute('https://example.supabase.co/functions/v1/daily-quiz/**', ghostBoard);
    await acct.evaluate(() => localStorage.removeItem('lfb:quiz:v1'));
    await acct.goto(`${BASE}#/`);

    // Sign-in started from the feedback dialog: back with a session, the form opens by itself.
    await acct.click('footer.site-links .site-links-feedback');
    await acct.click('dialog.feedback-signin button:has-text("Continue with Google")');
    await acct.waitForFunction(() => sessionStorage.getItem('lfb:feedback-after-signin') === '1' && window.__oauth?.provider === 'google');
    await acct.keyboard.press('Escape');

    signedIn = true;
    // supabase-js keeps a returning user's session here; its presence is what starts the client at page load.
    await acct.evaluate(() => localStorage.setItem('sb-example-auth-token', '{}'));
    acctRequests.length = 0;
    await acct.reload();
    await acct.waitForSelector('#account .account-name:has-text("Ada")');
    await acct.waitForSelector('dialog.feedback[open] textarea#feedback-message');
    if (await acct.evaluate(() => sessionStorage.getItem('lfb:feedback-after-signin'))) throw new Error('feedback resume flag left behind');
    // An empty message is refused in the form; a real one reaches the function with the session and the route.
    await acct.click('dialog.feedback button[type="submit"]');
    await acct.waitForSelector('dialog.feedback .feedback-error:not([hidden])');
    if (feedbackCalls.length) throw new Error('an empty feedback message was sent');
    await acct.click('dialog.feedback .chip[data-kind="bug"]');
    await acct.fill('#feedback-message', 'The map freezes when I zoom fast');
    await acct.click('dialog.feedback button[type="submit"]');
    await acct.waitForSelector('dialog.feedback', { state: 'detached' });
    await acct.waitForSelector('.toast-success');
    const fb = feedbackCalls[0];
    if (feedbackCalls.length !== 1 || !fb.path.endsWith('/feedback/send') || fb.auth !== 'Bearer jwt' || fb.body.kind !== 'bug' || fb.body.message !== 'The map freezes when I zoom fast' || fb.body.route !== '#/') {
      throw new Error(`feedback request: ${JSON.stringify(feedbackCalls)}`);
    }
    // Opening it again goes straight to the form, now that there is a session.
    await acct.click('footer.site-links .site-links-feedback');
    await acct.waitForSelector('dialog.feedback[open] textarea#feedback-message');
    await acct.keyboard.press('Escape');
    await acct.waitForSelector('dialog.feedback', { state: 'detached' });
    if (!acctRequests.some((u) => u.includes('supabase-js'))) throw new Error('a stored session must start supabase-js at page load');
    // On a phone the signed-in control is an initials badge: the page title keeps its room (the
    // full name and the sync note once squeezed it to one letter), and the name stays its label.
    await acct.setViewportSize({ width: 360, height: 800 });
    const phoneHead = await acct.evaluate(() => {
      const title = document.querySelector('.header-title');
      const toggle = document.querySelector('#account .account-name');
      return { titleClipped: title.scrollWidth > title.clientWidth, titleWidth: title.getBoundingClientRect().width, account: document.querySelector('#account').getBoundingClientRect().width, badge: document.querySelector('.account-avatar')?.textContent, label: toggle.textContent.replace(document.querySelector('.account-avatar').textContent, '') };
    });
    if (phoneHead.titleClipped || phoneHead.titleWidth < 40 || phoneHead.account > 48 || phoneHead.badge !== 'A' || phoneHead.label !== 'Ada') throw new Error(`signed-in phone header: ${JSON.stringify(phoneHead)}`);
    // The sun/moon switch leaves the narrow header (it keeps the title) for the account sheet.
    await acct.click('#account .account-name');
    await acct.waitForSelector('.account-menu:not([hidden]) .theme-toggle');
    const sheetSwitch = await acct.evaluate(() => ({ header: getComputedStyle(document.getElementById('theme-toggle')).display, sheet: getComputedStyle(document.querySelector('.account-menu .theme-toggle')).display, text: document.querySelector('.account-menu .theme-toggle').textContent.trim() }));
    if (sheetSwitch.header !== 'none' || sheetSwitch.sheet === 'none' || sheetSwitch.text !== 'Switch to light theme') throw new Error(`phone theme switch: ${JSON.stringify(sheetSwitch)}`);
    await acct.click('.account-menu .theme-toggle');
    await acct.waitForFunction(() => document.documentElement.dataset.theme === 'light' && document.querySelector('.account-menu .theme-toggle').textContent.trim() === 'Switch to dark theme');
    await acct.click('.account-menu .theme-toggle');
    await acct.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await acct.keyboard.press('Escape');
    await acct.waitForSelector('.account-menu', { state: 'hidden' });
    await acct.setViewportSize({ width: 1440, height: 900 });
    await acct.click('#account .account-name');
    // Not linked yet: the wizard offers GitHub's prefilled new-repository page, then the app install page.
    // Each step replaces the pressed button; keyboard focus must land on the new step, not <body>.
    await acct.focus('.account-menu button:has-text("Yes")');
    await acct.keyboard.press('Enter');
    const afterYes = await acct.evaluate(() => ({ inPanel: Boolean(document.activeElement?.closest('.account-menu')), text: document.activeElement?.textContent?.trim() }));
    if (!afterYes.inPanel || afterYes.text !== 'Connect it') throw new Error(`wizard "Yes" dropped keyboard focus: ${JSON.stringify(afterYes)}`);
    await acct.focus('.account-menu .gh-wizard .btn-link');
    await acct.keyboard.press('Enter');
    if ((await acct.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Yes') throw new Error('wizard "Back" did not move focus to the first step');
    await acct.focus('.account-menu button:has-text("No, create one")');
    await acct.keyboard.press('Enter');
    if ((await acct.evaluate(() => document.activeElement?.id)) !== 'gh-vis-private') throw new Error('wizard "No, create one" did not move focus to the visibility choice');
    // Arrow keys inside the radio group must switch radios natively instead of jumping to menuitems.
    await acct.focus('#gh-vis-private');
    await acct.keyboard.press('ArrowDown');
    if (!(await acct.locator('#gh-vis-public').isChecked())) throw new Error('ArrowDown on radio group did not select Public radio');
    const createHref = await acct.locator('.account-menu a:has-text("Create it on GitHub")').getAttribute('href');
    if (!/^https:\/\/github\.com\/new\?name=leetcode-solutions&.*visibility=public/.test(createHref)) throw new Error(`create link: ${createHref}`);
    const installHref = await acct.locator('.account-menu a:has-text("Connect it")').getAttribute('href');
    if (installHref !== 'https://github.com/apps/lfb-sync/installations/new') throw new Error(`install link: ${installHref}`);
    linked = true;
    await acct.reload();
    await acct.waitForSelector('#account .account-name:has-text("Ada")');
    await acct.click('#account .account-name');
    await acct.waitForSelector('.account-menu a:has-text("ada/practice")');
    await acct.waitForSelector('.account-menu button:has-text("Sign out")');
    if (shotsDir) await acct.screenshot({ path: `${shotsDir}/21-github-sync.png` });
    // Solve without revealing: the Accepted submit is pushed on its own. Also the regression check
    // that a signed-in Submit reaches a verdict (the progress sync once threw "Illegal invocation").
    await acct.goto(`${BASE}#/problem/pair-sum-target`);
    await acct.waitForSelector('.monaco-editor', { timeout: 30000 });
    const code = await acct.evaluate(async () => (await fetch('src/js/problems/pair-sum-target/solutions/solution.js')).text());
    await acct.evaluate((c) => window.monaco.editor.getModels()[0].setValue(c), code);
    await acct.click('button:has-text("Submit")');
    await acct.waitForFunction(() => /Accepted/.test(document.querySelector('.result-head')?.textContent ?? ''), null, { timeout: 30000 }).catch(async (err) => {
      throw new Error(`no Accepted; console: ${(await acct.locator('.result-head, .console-body').first().textContent().catch(() => '?')).slice(0, 300)}`);
    });
    await acct.waitForSelector('.toast:has-text("Saved to GitHub: ada/practice")', { timeout: 15000 });
    // Verify toast renders top-center under the header with click-through host.
    const toastLayout = await acct.evaluate(() => {
      const host = document.querySelector('.toast-host');
      const item = document.querySelector('.toast');
      const r = item.getBoundingClientRect();
      return {
        hostPe: getComputedStyle(host).pointerEvents,
        toastPe: getComputedStyle(item).pointerEvents,
        top: r.top,
        centerX: r.left + r.width / 2,
        vw: window.innerWidth,
      };
    });
    if (toastLayout.hostPe !== 'none' || toastLayout.toastPe !== 'auto') throw new Error(`unexpected toast pointer-events: ${JSON.stringify(toastLayout)}`);
    if (toastLayout.top < 52 || toastLayout.top > 160 || Math.abs(toastLayout.centerX - toastLayout.vw / 2) > 40) {
      throw new Error(`toast is not top-center under header: ${JSON.stringify(toastLayout)}`);
    }
    if (pushes.length !== 1 || pushes[0].problemId !== 'pair-sum-target' || pushes[0].assisted !== false || !pushes[0].code.includes('function')) throw new Error(`unexpected pushes: ${JSON.stringify(pushes).slice(0, 200)}`);

    // Sign-out asks first, closes the menu before opening the dialog, keeps everything on Cancel, and clears this user's data on confirm.
    // Board nickname: a signed-in player sees the name the board shows, changes it, and the board reloads with it.
    let nick = null;
    const nameCalls = [];
    const submits = [];
    await acct.route('https://example.supabase.co/functions/v1/daily-quiz/**', async (r) => {
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const url = new URL(r.request().url());
      if (url.pathname.endsWith('/submit')) {
        const body = JSON.parse(r.request().postData());
        submits.push(body);
        const shown = nick ?? 'Ada';
        return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ correct: 4, total: 5, results: [true, true, true, true, false], recorded: true, board: { day: body.day, week: { start: body.day, end: body.day }, players: 1, daily: [{ rank: 1, name: shown, correct: 4, total: 5, ms: body.ms, you: true }], weekly: [], me: { streak: 1, played: true, name: shown, custom: Boolean(nick) } } }) });
      }
      if (url.pathname.endsWith('/name')) {
        const name = JSON.parse(r.request().postData()).name.trim();
        nameCalls.push(name);
        nick = name || null;
        return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ name: nick ?? 'Ada', custom: Boolean(nick) }) });
      }
      const day = url.searchParams.get('day');
      const shown = nick ?? 'Ada';
      if (!submits.length) return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ day, week: { start: day, end: day }, players: 0, daily: [], weekly: [], me: { streak: 0, played: false, name: shown, custom: Boolean(nick) } }) });
      return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ day, week: { start: day, end: day }, players: 1, daily: [{ rank: 1, name: shown, correct: 4, total: 5, ms: 60000, you: true }], weekly: [], me: { streak: 2, played: true, name: shown, custom: Boolean(nick) } }) });
    });
    // Signed in, the daily quiz plays at once (signed out it asks to sign in first).
    await acct.evaluate(() => { localStorage.setItem('lfb:quiz-lang', 'en'); localStorage.removeItem('lfb:quiz:v1'); });
    await acct.goto(`${BASE}#/quiz/daily`);
    await acct.waitForSelector('.quiz-option:not(:disabled)');
    // Today was played on this device before the server had it (signed out, or before an update):
    // the board, seeing the server has no play, sends the stored first play once.
    const PLAY = { answers: [{ id: 'q1', choice: 1 }, { id: 'q2', choice: 0 }], ms: 61000 };
    await acct.evaluate((play) => {
      localStorage.setItem('lfb:quiz-lang', 'en');
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      localStorage.setItem('lfb:quiz:v1', JSON.stringify({ questions: {}, best: {}, daily: { [day]: { correct: 4, total: 5, results: [true, true, true, true, false], play } } }));
    }, PLAY);
    await acct.goto(`${BASE}#/quiz/board`);
    await acct.waitForSelector('.quiz-board-row.is-you');
    if (submits.length !== 1 || JSON.stringify(submits[0].answers) !== JSON.stringify(PLAY.answers) || submits[0].ms !== PLAY.ms) throw new Error(`stored play not sent once: ${JSON.stringify(submits)}`);
    await acct.reload();
    await acct.waitForSelector('.quiz-board-row.is-you');
    if (submits.length !== 1) throw new Error('a play the server already has was sent again');
    await acct.waitForSelector('.quiz-board-me:has-text("On the board as Ada")');
    await acct.click('.quiz-board-rename');
    await acct.waitForFunction(() => document.activeElement?.id === 'quiz-name');
    await acct.fill('#quiz-name', 'x');
    await acct.click('.quiz-name-form button[type="submit"]');
    await acct.waitForSelector('.toast:has-text("Use 2 to 24 characters")');
    if (nameCalls.length) throw new Error('a too-short name reached the server');
    await acct.fill('#quiz-name', '  Ace  ');
    await acct.click('.quiz-name-form button[type="submit"]');
    await acct.waitForSelector('.quiz-board-me:has-text("On the board as Ace")');
    await acct.waitForSelector('.quiz-board-row.is-you:has-text("Ace")');
    if (shotsDir) await acct.screenshot({ path: `${shotsDir}/31-quiz-nickname.png` });
    await acct.click('.quiz-board-rename');
    await acct.click('.quiz-name-form button:has-text("Use my account name")');
    await acct.waitForSelector('.quiz-board-me:has-text("On the board as Ada")');
    if (JSON.stringify(nameCalls) !== '["Ace",""]') throw new Error(`name calls: ${JSON.stringify(nameCalls)}`);
    // The profile page (#/me), reached from the account panel: who is signed in, the leaderboard
    // name (the same rule as the board, the same server call), the quiz-progress note, GitHub sync.
    await acct.click('#account .account-name');
    await acct.click('.account-menu a:has-text("Profile and settings")');
    await acct.waitForFunction(() => location.hash === '#/me');
    await acct.waitForSelector('.profile-name:has-text("Ada")');
    await acct.waitForSelector('#profile-nickname:has-text("Shown as Ada")');
    const prof = await acct.evaluate(() => ({ sections: [...document.querySelectorAll('.profile-section-title')].map((e) => e.textContent), note: /quiz progress sync to your account/.test(document.querySelector('#profile-progress').textContent), guide: Boolean(document.querySelector('.site-links-tour')), menuOpen: !document.querySelector('.account-menu')?.hidden }));
    if (JSON.stringify(prof.sections) !== '["Your progress","Leaderboard name","Appearance","Preferences","Reminders","GitHub sync","Your data"]' || !prof.note || prof.guide || prof.menuOpen) throw new Error(`profile signed in: ${JSON.stringify(prof)}`);
    await acct.click('#profile-nickname button:has-text("Change")');
    await acct.waitForFunction(() => document.activeElement?.id === 'profile-nickname-input');
    await acct.fill('#profile-nickname-input', 'x');
    await acct.click('.profile-form button[type="submit"]');
    await acct.waitForSelector('.toast:has-text("Use 2 to 24 characters")');
    await acct.fill('#profile-nickname-input', '  Countess   Ada ');
    await acct.click('.profile-form button[type="submit"]');
    await acct.waitForSelector('#profile-nickname:has-text("Shown as Countess Ada")');
    if (JSON.stringify(nameCalls) !== '["Ace","","Countess Ada"]') throw new Error(`profile name calls: ${JSON.stringify(nameCalls)}`);
    if (shotsDir) await acct.screenshot({ path: `${shotsDir}/32-profile.png`, fullPage: true });
    // Notifications on this device (ADR 0011): off, then on with one click; the hours appear with
    // the default 16:00 and 20:00; a picked hour and a kind turned off reach the account.
    await acct.waitForSelector('#push-device-status:has-text("Off.")');
    if (await acct.isVisible('.push-hours')) throw new Error('hours shown before any device has notifications');
    await acct.click('.push-switch');
    await acct.waitForSelector('.push-device.is-on');
    await acct.waitForSelector('#push-device-status:has-text("On.")');
    const sub = pushCalls.find((c) => c.route === '/subscribe');
    if (!sub || sub.auth !== 'Bearer jwt' || sub.body.subscription.endpoint !== 'https://push.example/e2e-device' || !sub.body.timeZone || !Array.isArray(sub.body.off)) throw new Error(`subscribe call: ${JSON.stringify(sub)}`);
    if (!pushCalls.some((c) => c.route === '/key') || pushCalls.findIndex((c) => c.route === '/key') > pushCalls.findIndex((c) => c.route === '/subscribe')) throw new Error(`the key is fetched before subscribing: ${JSON.stringify(pushCalls.map((c) => c.route))}`);
    // A test push follows at once, to this device's own endpoint: proof the whole way works.
    await acct.waitForSelector('.toast:has-text("A test is on its way")');
    for (let i = 0; i < 40 && !pushCalls.some((c) => c.route === '/test'); i++) await acct.waitForTimeout(50);
    const firstTest = pushCalls.find((c) => c.route === '/test');
    if (!firstTest || firstTest.body.endpoint !== 'https://push.example/e2e-device' || firstTest.auth !== 'Bearer jwt') throw new Error(`no test push after turning on: ${JSON.stringify(pushCalls.map((c) => c.route))}`);
    if (!(await acct.isVisible('.push-test'))) throw new Error('"Send a test" missing while notifications are on');
    await acct.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js'), null, { timeout: 10000 }).catch(() => {
      throw new Error('sw.js did not register and take control');
    });
    // The reminder clock (ui/clock-dial.js): 12 hours, a day face (06 to 17) and a night face.
    const knobs = () => acct.evaluate(() => [...document.querySelectorAll('.dial-knob')].map((b) => Number(b.getAttribute('aria-valuenow'))));
    // A clock position on screen (0 at the top, clockwise), on the middle of the ring. Mouse clicks
    // do not scroll, so the clock is brought into view first.
    const onClock = async (pos) =>
      (await acct.locator('.hour-clock').scrollIntoViewIfNeeded()) ??
      acct.evaluate((p) => {
        const box = document.querySelector('.hour-clock').getBoundingClientRect();
        const a = (p * 30 * Math.PI) / 180;
        const r = box.width * (120 / 320);
        return { x: box.left + box.width / 2 + r * Math.sin(a), y: box.top + box.height / 2 - r * Math.cos(a) };
      }, pos);
    const hoursAre = (want) => acct.waitForFunction((w) => JSON.stringify([...document.querySelectorAll('.dial-knob')].map((b) => Number(b.getAttribute('aria-valuenow')))) === w, JSON.stringify(want), { timeout: 5000 }).catch(async () => {
      throw new Error(`clock hours: want ${JSON.stringify(want)}, got ${JSON.stringify(await knobs())}`);
    });
    if (JSON.stringify(await knobs()) !== '[16,20]') throw new Error(`default hours: ${JSON.stringify(await knobs())}`);
    const slider = await acct.evaluate(() => { const b = document.querySelector('.dial-knob'); return { role: b.getAttribute('role'), text: b.getAttribute('aria-valuetext'), name: b.getAttribute('aria-label') }; });
    if (slider.role !== 'slider' || slider.text !== '16:00' || slider.name !== 'Reminder at 16:00') throw new Error(`clock hex semantics: ${JSON.stringify(slider)}`);
    await acct.waitForSelector('.dial-next:has-text("Next")');
    // Toasts from the steps above (sign-in, the nickname, notifications on) stack at the top centre
    // and take clicks: one can cover the clock's upper hours, so they leave before it is touched.
    await acct.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 10000 });
    // The element under a point on the clock, for a clear failure when something covers a hex.
    const under = (pt) => acct.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); return e?.closest('.dial-knob')?.getAttribute('aria-valuenow') ?? e?.getAttribute('class') ?? null; }, pt);
    // The switch turns the clock to the day face; its counts say how many each half holds.
    await acct.click('.clock-face-btn[data-face="day"]');
    await acct.waitForSelector('.hour-clock.is-day');
    const counts = await acct.evaluate(() => [...document.querySelectorAll('.clock-face-btn')].map((b) => `${b.dataset.face}:${b.getAttribute('aria-pressed')}:${b.querySelector('.clock-face-count').textContent}`));
    if (JSON.stringify(counts) !== '["day:true:1","night:false:1"]') throw new Error(`day and night switch: ${JSON.stringify(counts)}`);
    // A tap on 09 adds a reminder there; it is saved to the account.
    const nine = await onClock(9);
    await acct.mouse.click(nine.x, nine.y);
    await hoursAre([9, 16, 20]);
    await acct.waitForSelector('.push-saved:has-text("Saved")');
    if (JSON.stringify(pushServer.hours) !== '[9,16,20]') throw new Error(`hours not saved: ${JSON.stringify(pushServer.hours)}`);
    // Dragged past the 6 at the bottom, 16:00 goes on to 17:00 and then 18:00: the clock turns to night.
    const from = await onClock(4);
    if ((await under(from)) !== '16') throw new Error(`the 16:00 hex is not under the pointer: ${await under(from)}`);
    await acct.mouse.move(from.x, from.y);
    await acct.mouse.down();
    const five = await onClock(5);
    await acct.mouse.move(five.x, five.y, { steps: 5 });
    const six = await onClock(6);
    await acct.mouse.move(six.x, six.y, { steps: 5 });
    await acct.mouse.up();
    await hoursAre([9, 18, 20]);
    await acct.waitForSelector('.hour-clock.is-night');
    // Keyboard: an arrow moves the focused hex an hour, back across to the day face; Delete takes one off.
    await acct.focus('.dial-knob[aria-valuenow="18"]');
    await acct.keyboard.press('ArrowLeft');
    await hoursAre([9, 17, 20]);
    await acct.waitForSelector('.hour-clock.is-day');
    if ((await acct.evaluate(() => document.activeElement?.getAttribute('aria-valuenow'))) !== '17') throw new Error('the moved hex must keep focus');
    await acct.focus('.dial-knob[aria-valuenow="9"]');
    await acct.keyboard.press('Delete');
    await hoursAre([17, 20]);
    // A tap on a hex picks it; the centre then offers Remove.
    const seventeen = await onClock(5);
    await acct.mouse.click(seventeen.x, seventeen.y);
    await acct.waitForSelector('.dial-selection:not([hidden]) strong:has-text("17:00")');
    await acct.click('.dial-remove');
    await hoursAre([20]);
    await acct.click('.push-add');
    await hoursAre([16, 20]);
    // The fake function runs in this test, not the page: wait for its state.
    const serverHas = async (check) => {
      for (let i = 0; i < 100 && !check(); i++) await acct.waitForTimeout(50);
      return check();
    };
    await acct.click('label[for="reminder-away"]');
    if (!(await serverHas(() => JSON.stringify(pushServer.off) === '["away"]'))) throw new Error(`kinds not saved to the account: ${JSON.stringify(pushServer.off)}`);
    await acct.click('label[for="reminder-away"]');
    if (!(await serverHas(() => JSON.stringify(pushServer.off) === '[]'))) throw new Error(`kind turned back on not saved: ${JSON.stringify(pushServer.off)}`);
    if (!(await serverHas(() => JSON.stringify(pushServer.hours) === '[16,20]'))) throw new Error(`dial changes not saved: ${JSON.stringify(pushServer.hours)}`);
    // "Send a test" rings this device again, later on.
    await acct.click('.push-test');
    await acct.waitForSelector('.toast:has-text("Test sent")');
    if (pushCalls.filter((c) => c.route === '/test').length !== 2) throw new Error(`Send a test: ${JSON.stringify(pushCalls.map((c) => c.route))}`);
    if (shotsDir) await acct.locator('#profile-reminders').screenshot({ path: `${shotsDir}/33-profile-notifications.png` });
    // Quiz progress rides in the account record: a quiz save on this device schedules a sync, and
    // the upload carries it next to problem progress (with the daily play stored above).
    await acct.evaluate(async () => {
      const m = await import('/src/js/state/quiz-progress.js');
      const p = m.loadQuizProgress();
      p.best.sprint = 7;
      m.saveQuizProgress(p);
    });
    await acct.waitForFunction(() => (globalThis.__upserts ?? []).some((r) => r.state?.quiz?.best?.sprint === 7 && Object.keys(r.state.quiz.daily).length === 1 && r.state.problems), null, { timeout: 10000 }).catch(async () => {
      throw new Error(`quiz progress not synced: ${JSON.stringify(await acct.evaluate(() => (globalThis.__upserts ?? []).map((r) => r.state?.quiz ?? null).slice(-2)))}`);
    });
    // The site language follows the account (state/site-lang.js). A choice here goes up with its time...
    await acct.evaluate(() => window.lfbLang.set('he'));
    await acct.waitForFunction(() => document.documentElement.lang === 'he' && (globalThis.__upserts ?? []).some((r) => r.state?.siteLang?.lang === 'he' && r.state.siteLang.at), null, { timeout: 10000 }).catch(async () => {
      throw new Error(`the language choice did not reach the account: ${JSON.stringify(await acct.evaluate(() => (globalThis.__upserts ?? []).map((r) => r.state?.siteLang ?? null)))}`);
    });
    // ...and a later one made on another device comes down: one reload into it on the first sync, then it holds.
    let loads = 0;
    const countLoad = () => loads++;
    acct.on('load', countLoad);
    await acct.evaluate(() => sessionStorage.setItem('e2e-remote', JSON.stringify({ siteLang: { lang: 'en', at: new Date(Date.now() + 1000).toISOString() } })));
    await acct.reload();
    await acct.waitForFunction(() => document.documentElement.lang === 'en' && localStorage.getItem('lfb:site-lang') === 'en', null, { timeout: 10000 });
    await acct.waitForTimeout(2500);
    acct.off('load', countLoad);
    const settled = await acct.evaluate(() => ({ lang: document.documentElement.lang, saved: localStorage.getItem('lfb:site-lang'), at: localStorage.getItem('lfb:site-lang-at') }));
    if (loads !== 2 || settled.lang !== 'en' || !settled.at) throw new Error(`the account's language should load once more and hold: ${JSON.stringify({ loads, ...settled })}`);
    await acct.evaluate(() => sessionStorage.removeItem('e2e-remote'));
    await acct.goto(`${BASE}#/`);
    await acct.waitForSelector('#account .account-name:has-text("Ada")');
    const stored = () => acct.evaluate(() => ({ progress: JSON.parse(localStorage.getItem('lfb:progress:v1') ?? 'null'), drafts: Object.keys(localStorage).filter((k) => k.startsWith('lfb:draft:')) }));
    await acct.evaluate(() => localStorage.setItem('lfb:draft:v1:pair-sum-target:python', '# unsaved'));
    if (!(await stored()).progress?.problems?.['pair-sum-target']) throw new Error('expected local progress before sign-out');
    await acct.click('#account .account-name');
    await acct.click('.account-menu button:has-text("Sign out")');
    await acct.waitForSelector('dialog.modal[open]');
    if (!(await acct.evaluate(() => document.querySelector('.account-menu')?.hidden))) {
      throw new Error('account menu must close before opening Sign out dialog');
    }
    await expectDialog(acct, /Sign out\?[\s\S]*stays in your account[\s\S]*removed from this device/);
    if (shotsDir) await acct.screenshot({ path: `${shotsDir}/22-sign-out-confirm.png` });
    await acct.click('dialog.modal button:has-text("Cancel")');
    await acct.waitForSelector('dialog.modal', { state: 'detached' });
    if (!(await stored()).progress?.problems?.['pair-sum-target']) throw new Error('Cancel must keep local progress');
    if ((await acct.locator('#account .account-name').count()) !== 1) throw new Error('Cancel must keep the session');
    await acct.keyboard.press('Escape');
    await acct.click('#account .account-name');
    await acct.click('.account-menu button:has-text("Sign out")');
    await acct.waitForSelector('dialog.modal[open]');
    await acct.keyboard.press('Escape');
    await acct.waitForSelector('dialog.modal', { state: 'detached' });
    if (!(await stored()).progress) throw new Error('Escape must cancel');
    // Disconnecting GitHub asks too, closes the menu first, and names the repository.
    await acct.click('#account .account-name');
    await acct.click('.account-menu button:has-text("Disconnect")');
    await expectDialog(acct, /Disconnect GitHub\?[\s\S]*ada\/practice[\s\S]*Nothing in the repository is deleted/);
    if (!(await acct.evaluate(() => document.querySelector('.account-menu')?.hidden))) {
      throw new Error('account menu must close before opening Disconnect dialog');
    }
    await acct.click('dialog.modal button:has-text("Cancel")');
    await acct.waitForSelector('dialog.modal', { state: 'detached' });
    await acct.click('#account .account-name');
    await acct.click('.account-menu button:has-text("Sign out")');
    await acct.click('dialog.modal button:has-text("Sign out")');
    await acct.waitForSelector('#account button:has-text("Sign in")');
    // The device's notifications ended with the session: the server was told while it still worked.
    const gone = pushCalls.find((c) => c.route === '/unsubscribe');
    if (!gone || gone.auth !== 'Bearer jwt' || gone.body.endpoint !== 'https://push.example/e2e-device') throw new Error(`sign-out did not forget this device: ${JSON.stringify(pushCalls.map((c) => c.route))}`);
    if (await acct.evaluate(() => localStorage.getItem('__e2eSubscription'))) throw new Error('the browser subscription survived sign-out');
    const after = await stored();
    if (after.progress && Object.keys(after.progress.problems).length) throw new Error(`progress left on the device: ${JSON.stringify(after.progress).slice(0, 120)}`);
    if (after.drafts.length) throw new Error(`drafts left on the device: ${after.drafts}`);
    await acct.close();
  });

  await check('privacy policy: linked from the home page, uses shared shell, lists what is stored and how to delete it', async () => {
    await page.goto(`${BASE}#/`);
    await page.click('footer.site-links a:has-text("Privacy Policy")');
    await page.waitForSelector('article.legal h1');
    await expectText('article.legal', /Deleting your data/);
    await expectText('article.legal', /IP address/);
    const privacyShell = await page.evaluate(() => ({
      skipLink: Boolean(document.querySelector('a.skip-link[href="#view"]')),
      headerNav: document.querySelectorAll('.app-header .nav a').length,
      headerBack: Boolean(document.querySelector('.app-header a.btn')),
      pageHead: Boolean(document.querySelector('article.legal header.page-head h1')),
      backLink: Boolean(document.querySelector('article.legal a.back-link')),
      btnColor: getComputedStyle(document.querySelector('article.legal a.btn')).color,
      linkColor: getComputedStyle(document.querySelector('article.legal a[href^="mailto:"]')).color,
      tabLinks: document.querySelectorAll('.tab-bar a').length,
    }));
    if (!privacyShell.skipLink || privacyShell.headerNav !== 5 || !privacyShell.headerBack || !privacyShell.pageHead || !privacyShell.backLink || privacyShell.tabLinks !== 5) {
      throw new Error(`privacy.html shell incomplete: ${JSON.stringify(privacyShell)}`);
    }
    if (privacyShell.btnColor === privacyShell.linkColor) {
      throw new Error(`button inside .legal inherited link blue color (${privacyShell.btnColor})`);
    }
    await shot('20-privacy');
    await page.goto(`${BASE}#/`);
  });

  await check('accessibility statement: linked from the footer, the shared shell, one language at a time with the switch, Hebrew right to left', async () => {
    await page.goto(`${BASE}#/path`);
    await page.waitForSelector('.path-tier');
    await page.click('footer.site-links a:has-text("Accessibility")');
    await page.waitForSelector('article.legal h1:visible');
    const look = (p) =>
      p.evaluate(() => {
        const shown = (el) => el.getClientRects().length > 0;
        return {
          lang: document.documentElement.lang,
          dir: document.documentElement.dir,
          toggle: Boolean(document.getElementById('lang-toggle')),
          h1: [...document.querySelectorAll('article.legal h1')].filter(shown).map((e) => e.textContent),
          nav: [...document.querySelectorAll('.app-header .nav a')].map((a) => a.innerText.trim()),
          footers: [...document.querySelectorAll('footer.site-links')].filter(shown).length,
          credit: [...document.querySelectorAll('.site-links-credit a')].filter(shown).length,
          skip: document.querySelector('a.skip-link')?.textContent.trim(),
          tabLinks: document.querySelectorAll('.tab-bar a').length,
        };
      });
    const en = await look(page);
    if (en.lang !== 'en' || en.dir !== 'ltr' || !en.toggle || en.h1.join() !== 'Accessibility' || en.nav[0] !== 'Problems' || en.footers !== 1 || en.credit !== 3 || !en.skip.startsWith('Skip to content') || en.tabLinks !== 5) {
      throw new Error(`accessibility.html in English: ${JSON.stringify(en)}`);
    }
    await expectText('article.legal', /Known limits/);
    await shot('20-accessibility');
    // The switch reloads the page in Hebrew: only the Hebrew copy shows, right to left.
    await page.click('#lang-toggle');
    await page.waitForFunction(() => document.documentElement.lang === 'he');
    await page.waitForSelector('article.legal h1:visible');
    const he = await look(page);
    if (he.dir !== 'rtl' || he.h1.join() !== 'נגישות' || he.nav[0] !== 'בעיות' || he.footers !== 1 || he.credit !== 3) {
      throw new Error(`accessibility.html in Hebrew: ${JSON.stringify(he)}`);
    }
    await shot('20-accessibility-he');
    await page.evaluate(() => localStorage.setItem('lfb:site-lang', 'en'));
    // The palette finds the statement, though it is not a hash route.
    await page.goto(`${BASE}#/path`);
    await page.waitForSelector('.path-tier');
    await page.keyboard.press('Control+k');
    await page.waitForSelector('dialog.palette[open] .palette-input');
    await page.keyboard.type('accessibility statement');
    await page.waitForTimeout(100);
    await page.keyboard.press('Enter');
    await page.waitForURL(/accessibility\.html$/);
    await page.waitForSelector('article.legal h1:visible');
    await page.goto(`${BASE}#/`);
  });

  // Topic guides (docs/GAP_PLAN.md part 3): reached from the path, the map and a problem, they teach
  // the patterns with code in one chosen language and list the topic's path problems.
  await check('topic guide: opens from the path, switches code language, lists the path problems, and is linked from a problem', async () => {
    await page.goto(`${BASE}#/path`);
    await page.waitForSelector('.path-guide a');
    await page.click('.path-guide a[href="#/learn/arrays-hashing"]');
    await page.waitForSelector('.guide-pattern');
    await settled();
    const g = await page.evaluate(() => ({
      h1: document.querySelector('#view h1')?.textContent,
      patterns: document.querySelectorAll('.guide-pattern').length,
      shown: [...document.querySelectorAll('.guide-code:not([hidden])')].map((e) => e.dataset.lang),
      problems: document.querySelectorAll('.guide-problems .path-row').length,
      // Next up is the first row not solved (earlier steps solve some of these problems).
      next: [...document.querySelectorAll('.guide-problems li')].findIndex((li) => li.classList.contains('is-next')),
      firstOpen: [...document.querySelectorAll('.guide-problems .path-row')].findIndex((a) => !a.querySelector('.s-solved, .s-assisted')),
    }));
    if (g.h1 !== 'Arrays & Hashing' || g.patterns !== 9 || g.shown.length !== 9 || g.shown.some((l) => l !== 'js') || g.problems < 5 || g.next < 0 || g.next !== g.firstOpen) throw new Error(JSON.stringify(g));
    await shot('21-guide');
    // One switch sets every pattern's code, and the choice survives a reload.
    await page.click('.guide-patterns .segmented-btn[data-value="py"]');
    await page.reload();
    await page.waitForSelector('.guide-pattern');
    const shown = await page.$$eval('.guide-code:not([hidden])', (els) => els.map((e) => e.dataset.lang));
    if (shown.length !== 9 || shown.some((l) => l !== 'py')) throw new Error(`after reload: ${JSON.stringify(shown)}`);
    if ((await page.getAttribute('.guide-patterns .segmented-btn[data-value="py"]', 'aria-pressed')) !== 'true') throw new Error('the Python button is not pressed');
    await page.evaluate(() => localStorage.setItem('lfb:guide-code', 'js'));
    // SQL has one language: no switch, every snippet shown.
    await page.goto(`${BASE}#/learn/sql`);
    await expectText('#view h1', /^SQL$/);
    await settled();
    if (await page.$('.guide-patterns .segmented')) throw new Error('SQL guide shows a language switch');
    if ((await page.$$('.guide-code:not([hidden])')).length !== 5) throw new Error('SQL snippets hidden');
    // Every topic has a guide now; an unknown topic says so and points at the map.
    await page.goto(`${BASE}#/learn/no-such-topic`);
    await expectText('#view h1', /Not found/);
    if ((await page.getAttribute('#view .state-action a', 'href')) !== '#/map') throw new Error('no map link');
    // A practice problem links its topic's guide; the map's topic panel does too.
    await page.goto(`${BASE}#/problem/pair-sum-target`);
    // On the day it is the daily challenge its topic, crumb included, waits behind the first hint.
    await page.waitForSelector('.problem-hints:not([hidden])', { state: 'attached' });
    if (await page.locator('.problem-hints [data-action="next-hint"]:text-is("Show the topic")').count()) {
      await page.click('.problem-hints > summary');
      await page.click('[data-action="next-hint"]');
    }
    await page.waitForSelector('.problem-crumb a.crumb-guide[href="#/learn/arrays-hashing"]');
    await page.goto(`${BASE}#/map/arrays-hashing`);
    await page.waitForSelector('.brief-guide[href="#/learn/arrays-hashing"]');
    await page.goto(`${BASE}#/`);
  });

  // axe-core on the main pages, both languages and both themes: no serious or critical WCAG 2.2 A/AA
  // finding (docs/GAP_PLAN.md part 1). Contrast is also held token by token in design-tokens.test.js;
  // this catches what tokens cannot (names, labels, roles, a colour pair nobody listed).
  await check('accessibility: axe finds no serious or critical WCAG A/AA issue on the main pages, in English and Hebrew, Dark, Light and Shuvat', async () => {
    const AXE = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
    const routes = [
      ['#/', '.problem-table tbody tr a.problem-link'],
      ['#/path', '.path-tier'],
      ['#/companies', '.company-card'],
      ['#/companies/google', '.problem-table tbody tr'],
      ['#/map', '.map-canvas .district'],
      ['#/modes', '.mode-card'],
      ['#/quiz', '.quiz-topic'],
      ['#/me', '.profile-page'],
      ['#/about', '#builder'],
      ['#/learn/arrays-hashing', '.guide-pattern'],
      ['#/learn/sql', '.guide-pattern'],
      ['#/problem/pair-sum-target', '.monaco-editor'],
      ['privacy.html', 'article.legal h1:visible'],
      ['accessibility.html', 'article.legal h1:visible'],
    ];
    const found = [];
    for (const lang of ['en', 'he']) {
      for (const theme of ['dark', 'light', 'shuvat']) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const ap = await ctx.newPage();
        ap.on('console', (m) => m.type() === 'error' && errors.push(`console (axe ${lang} ${theme}): ${m.text()}`));
        ap.on('pageerror', (e) => errors.push(`pageerror (axe ${lang} ${theme}): ${e.message}`));
        await ap.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
        await ap.addInitScript(NUDGES_SPENT);
        await ap.addInitScript(([l, t]) => {
          window.LFB_REMOTE_RUNNER_URL = '';
          window.LFB_SUPABASE_URL = '';
          localStorage.setItem('lfb:site-lang', l);
          localStorage.setItem('lfb:theme', t);
        }, [lang, theme]);
        for (const [route, wait] of routes) {
          await ap.goto(`${BASE}${route}`);
          await ap.waitForSelector(wait, { timeout: 30000 });
          // Entrances and the route cross-fade finish first: axe reads colours mid-fade as low contrast.
          await settled(ap);
          await ap.waitForTimeout(700);
          await ap.addScriptTag({ content: AXE });
          const violations = await ap.evaluate(async () => {
            const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] });
            return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.impact} ${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`);
          });
          for (const v of violations) found.push(`${lang}/${theme} ${route} ${v}`);
        }
        await ctx.close();
      }
    }
    // One line: check() prints only the first line of a failure, and CI is where this runs.
    if (found.length) throw new Error(`axe: ${found.length} issues: ${found.join(' | ')}`);
  });

  await check('author credit: the footer names who built the site with three safe external links, on browse pages and the privacy page, never in the workspace; the palette opens them in a new tab; both themes at laptop and phone width', async () => {
    const WANT = [
      ['portfolio', 'https://roy-carmelli-portfolio.vercel.app/', 'Roy Carmelli', "Roy Carmelli's portfolio (opens in a new tab)"],
      ['linkedin', 'https://www.linkedin.com/in/roy-carmelli', 'LinkedIn', 'Roy Carmelli on LinkedIn (opens in a new tab)'],
      ['github', 'https://github.com/Royc4515', 'GitHub', 'Roy Carmelli on GitHub (opens in a new tab)'],
    ];
    const readCredit = (p) =>
      p.evaluate(() => {
        const box = document.querySelector('footer.site-links .site-links-credit');
        if (!box) return null;
        const links = [...box.querySelectorAll('a')];
        const muted = getComputedStyle(document.querySelector('footer.site-links .site-links-nav a')).color;
        return {
          text: box.textContent.replace(/\s+/g, ' ').trim(),
          links: links.map((a) => [a.dataset.credit, a.href, a.textContent, a.getAttribute('aria-label'), a.target, a.rel, a.tabIndex]),
          mutedLinks: links.slice(1).every((a) => getComputedStyle(a).color === muted),
          fontPx: Math.min(...links.map((a) => parseFloat(getComputedStyle(a).fontSize))),
        };
      });
    const assertCredit = (got, where) => {
      if (!got) throw new Error(`${where}: no author credit`);
      if (got.text !== 'Built by Roy Carmelli LinkedIn GitHub') throw new Error(`${where}: credit text "${got.text}"`);
      got.links.forEach(([id, href, text, name, target, rel, tab], i) => {
        const [wid, whref, wtext, wname] = WANT[i];
        if (id !== wid || href !== whref || text !== wtext || name !== wname) throw new Error(`${where}: credit link ${i} ${JSON.stringify(got.links[i])}`);
        if (target !== '_blank' || rel.split(' ').sort().join(' ') !== 'noopener noreferrer') throw new Error(`${where}: ${id} not a safe new-tab link (${target}, ${rel})`);
        if (tab < 0) throw new Error(`${where}: ${id} not keyboard reachable`);
      });
      if (got.links.length !== 3) throw new Error(`${where}: ${got.links.length} credit links`);
      if (!got.mutedLinks) throw new Error(`${where}: LinkedIn and GitHub are not as quiet as the footer links`);
      if (got.fontPx < 12) throw new Error(`${where}: credit text under the 12 px floor`);
    };

    // Every browse page ends with it (the footer is shared); the workspace has none.
    for (const [hash, wait] of [['#/', '.problem-table tbody tr a.problem-link'], ['#/path', '.path-tier'], ['#/companies', '.company-card'], ['#/modes', '.mode-card'], ['#/me', '.profile-section-title']]) {
      await page.goto(`${BASE}${hash}`);
      await page.waitForSelector(wait, { timeout: 30000 });
      assertCredit(await readCredit(page), hash);
    }
    await page.goto(`${BASE}#/problem/smallest-base-segment`);
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    if (await page.locator('.site-links-credit').count()) throw new Error('author credit shown in the editor workspace');
    await page.goto(`${BASE}privacy.html`);
    await page.waitForSelector('article.legal h1');
    assertCredit(await readCredit(page), 'privacy.html');

    // Keyboard: Tab from the last footer link before the credit lands on the name, then LinkedIn, then GitHub.
    await page.goto(`${BASE}#/path`);
    await page.waitForSelector('.path-tier');
    await page.focus('footer.site-links a[href="privacy.html"]');
    const order = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => document.activeElement?.dataset.credit ?? document.activeElement?.textContent));
    }
    if (order.join() !== 'portfolio,linkedin,github') throw new Error(`credit tab order: ${order}`);
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    if (ring === 'none') throw new Error('focused credit link shows no focus ring');

    // The palette finds the author and opens the page in a new tab, without leaving the route.
    await page.evaluate(() => {
      window.__opened = [];
      window.open = (...a) => (window.__opened.push(a), null);
    });
    await page.click('#palette-trigger');
    await page.waitForSelector('dialog.palette[open] .palette-input');
    await page.keyboard.type('built by');
    await page.waitForFunction(() => document.querySelector('.palette-item[aria-selected="true"] .palette-label')?.textContent === 'Roy Carmelli');
    await expectText('.palette-item[aria-selected="true"] .palette-kind', /^Author$/);
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog.palette', { state: 'detached' });
    const opened = await page.evaluate(() => ({ calls: window.__opened, hash: location.hash }));
    if (JSON.stringify(opened.calls) !== JSON.stringify([['https://roy-carmelli-portfolio.vercel.app/', '_blank', 'noopener,noreferrer']]) || opened.hash !== '#/path') {
      throw new Error(`palette author entry: ${JSON.stringify(opened)}`);
    }

    // Screenshots of the footer in both site themes, at laptop and phone width.
    for (const [w, hgt, label] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
      for (const theme of ['dark', 'light']) {
        const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, ...(w < 500 ? { isMobile: true, hasTouch: true } : {}) });
        const tp = await ctx.newPage();
        tp.on('console', (m) => m.type() === 'error' && errors.push(`console (credit ${label} ${theme}): ${m.text()}`));
        tp.on('pageerror', (e) => errors.push(`pageerror (credit ${label} ${theme}): ${e.message}`));
        await tp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
        await tp.addInitScript((t) => {
          window.LFB_REMOTE_RUNNER_URL = '';
          window.LFB_SUPABASE_URL = '';
          localStorage.setItem('lfb:theme', t);
        }, theme);
        await tp.goto(`${BASE}#/path`);
        await tp.waitForSelector('.path-tier', { timeout: 30000 });
        if ((await tp.evaluate(() => document.documentElement.dataset.theme)) !== theme) throw new Error(`credit shot: theme ${theme} not applied`);
        assertCredit(await readCredit(tp), `${label} ${theme}`);
        const fit = await tp.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, minH: Math.min(...[...document.querySelectorAll('.site-links-credit a')].map((a) => a.getBoundingClientRect().height)) }));
        if (fit.over > 0) throw new Error(`${label} ${theme}: page scrolls sideways by ${fit.over}px`);
        if (w < 500 && fit.minH < 44) throw new Error(`${label} ${theme}: credit link ${fit.minH}px tall on touch`);
        await tp.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        await tp.waitForTimeout(500);
        if (shotsDir) await tp.screenshot({ path: `${shotsDir}/40-credit-${label}-${theme}.png` });
        await ctx.close();
      }
    }
    await page.goto(`${BASE}#/`);
    // don't touch / a fresh document: this step loaded views/path.js, and the next steps break a view
    // by stubbing its URL, which a module already in the page's module map would never fetch again.
    await page.reload();
    await page.waitForSelector('.problem-table tbody tr a.problem-link');
  });

  await check('unknown route shows shared .state not found block', async () => {
    await page.goto(`${BASE}#/nope`);
    await page.waitForSelector('.page .state .state-title');
    await expectText('.page .state', /Not found/);
    // The footer is not a startup module: main.js loads it after the block, the credit with it.
    await page.waitForSelector('.page footer.site-links .site-links-credit a[data-credit="portfolio"]');
  });

  await check('unknown problem id shows not found; a problem module that fails to load shows could not load', async () => {
    await page.goto(`${BASE}#/problem/no-such-problem`);
    await page.waitForSelector('.page .state .state-title');
    await expectText('.page .state', /Not found/);
    // A module that throws while evaluating: the import rejects like a failed download, without the
    // browser's own network-error log, so the zero-console-errors check below still covers our code.
    const broken = '**/problems/two-wall-tank/problem.js';
    await page.route(broken, (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: 'throw new Error("simulated load failure");' }));
    try {
      await page.goto(`${BASE}#/problem/two-wall-tank`);
      await page.waitForSelector('.page .state.state-error .state-title');
      await expectText('.page .state.state-error', /Could not load/);
    } finally {
      await page.unroute(broken);
    }
  });

  await check('a view module that fails to load shows the could-not-load page, with a way back', async () => {
    // Throws while evaluating, so the import rejects without the browser's own network-error log.
    const broken = '**/ui/views/path.js';
    await page.route(broken, (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: 'throw new Error("simulated view failure");' }));
    try {
      await page.goto(`${BASE}#/path`);
      await page.waitForSelector('.page .state.state-error .state-title');
      await expectText('.page .state.state-error', /Could not load this page\. Check your connection and reload\./);
    } finally {
      await page.unroute(broken);
    }
    await page.click('.page .state a:has-text("Back to problems")');
    await page.waitForSelector('.problem-table tbody tr a.problem-link');
    // don't touch / the document keeps a module that failed to evaluate, so #/path stays broken
    // until a reload; later checks (the share buttons) open the path again.
    await page.reload();
    await page.waitForSelector('.problem-table tbody tr a.problem-link');
  });

  await check('fast navigation dashboard, problem, back, problem leaves exactly one editor and one workspace', async () => {
    await page.goto(`${BASE}#/`);
    await page.waitForSelector('.problem-table tbody tr a.problem-link');
    // Hash changes a few ms apart: views load asynchronously, so a stale load must not render over the newer one.
    await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      location.hash = '#/problem/pair-sum-target';
      await wait(15);
      history.back();
      await wait(15);
      location.hash = '#/problem/pair-sum-target';
    });
    await page.waitForSelector('.monaco-editor', { timeout: 30000 });
    await page.waitForTimeout(1500);
    const { editors, workspaces, hash } = await page.evaluate(() => ({ editors: document.querySelectorAll('.monaco-editor').length, workspaces: document.querySelectorAll('.problem-title').length, hash: location.hash }));
    if (editors !== 1 || workspaces !== 1) throw new Error(`expected one editor and one workspace, got ${editors} and ${workspaces}`);
    if (hash !== '#/problem/pair-sum-target') throw new Error(`unexpected route ${hash}`);
    // And back out again: the dashboard returns with the editor gone.
    await page.evaluate(() => history.back());
    await page.waitForSelector('.problem-table tbody tr a.problem-link');
    if (await page.locator('.monaco-editor').count()) throw new Error('editor left behind after leaving the workspace');
  });

  await check('Problem Map: one continuous map; Enter and clicks fly to a topic, a subtopic and a problem as names appear; wheel zooms at the pointer, drag moves; Esc and Back fly out; deep links land; lenses and List view', async () => {
    await page.goto(`${BASE}#/map`);
    await page.waitForSelector('.map-svg .district');
    const shape = await mapAt(page, () => ({
      districts: document.querySelectorAll('.map-svg .district').length,
      hexes: document.querySelectorAll('.map-svg .hx').length,
      tabbable: [...document.querySelectorAll('.map-svg .district')].filter((d) => d.getAttribute('tabindex') === '0').length,
      named: [...document.querySelectorAll('.map-svg .district')].every((d) => d.getAttribute('role') === 'button' && /solved.*Enter goes closer/.test(d.getAttribute('aria-label') ?? '')),
      nested: document.querySelectorAll('.map-svg [role="button"] [role="button"]').length,
      preview: document.querySelectorAll('.map-svg .district.is-preview').length,
      panel: document.querySelector('.map-brief .brief-title')?.textContent,
      lit: document.querySelectorAll('.map-svg .hx.solved, .map-svg .hx.assisted').length,
      topicNames: document.querySelectorAll('.map-label.is-district.is-on').length,
      subtopicNames: document.querySelectorAll('.map-label.is-block.is-on').length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    const published = await page.evaluate(async () => (await import('/src/js/problems/index.js')).availableEntries().length);
    if (shape.districts !== 26 || shape.hexes !== published || shape.tabbable !== 1 || !shape.named || shape.nested || shape.preview !== 1 || !shape.panel || !shape.lit || shape.overflow > 0) {
      throw new Error(`map shape: ${JSON.stringify({ ...shape, published })}`);
    }
    // The whole map fits on a laptop screen, every topic named, no subtopic names yet.
    if (shape.topicNames !== 26 || shape.subtopicNames || !(await inCanvas(page, '.map-cam'))) throw new Error(`overview: ${JSON.stringify(shape)}`);
    // One world the whole way down: the same SVG node from the overview to a problem and back.
    const worldNode = await page.evaluateHandle(() => document.querySelector('.map-svg'));
    await shot('23-map');
    // Keyboard: arrows move between districts and the panel follows; Enter flies into the topic.
    await page.focus('.map-svg .district[tabindex="0"]');
    const before = await page.evaluate(() => document.activeElement.dataset.id);
    await page.keyboard.press('ArrowRight');
    const moved = await page.evaluate(() => document.activeElement.dataset.id);
    if (!moved || moved === before) throw new Error(`ArrowRight did not move between districts (${before} -> ${moved})`);
    const movedTitle = await page.evaluate((id) => document.querySelector(`.district[data-id="${id}"]`).getAttribute('aria-label').split('.')[0], moved);
    await page.waitForFunction((t) => document.querySelector('.map-brief .brief-title')?.textContent === t, movedTitle);
    await page.keyboard.press('Enter');
    await page.waitForFunction((id) => location.hash === `#/map/${id}`, moved);
    const topicLevel = await mapAt(page, (id) => ({
      level: document.querySelector('.map-canvas').dataset.level,
      selected: document.querySelector('.district.is-selected')?.dataset.id,
      blocks: document.querySelectorAll(`.district[data-id="${id}"] .block[role="button"]`).length,
      listed: document.querySelectorAll('.map-brief .brief-concepts li').length,
      crumbs: [...document.querySelectorAll('.map-crumbs li')].map((l) => l.textContent),
      focus: document.activeElement?.classList.contains('block'),
      names: document.querySelectorAll('.map-label.is-block.is-on').length,
    }), moved);
    if (topicLevel.level !== '1' || topicLevel.selected !== moved || !topicLevel.blocks || topicLevel.blocks !== topicLevel.listed || topicLevel.crumbs.length !== 2 || topicLevel.crumbs[1] !== movedTitle || !topicLevel.focus || topicLevel.names < topicLevel.blocks) {
      throw new Error(`topic level: ${JSON.stringify(topicLevel)}`);
    }
    if (!(await inCanvas(page, `.district[data-id="${moved}"] .land`))) throw new Error('the topic did not fly into view');
    // Enter on a subtopic flies closer: its problems' names show inside their hexes.
    const block = await page.evaluate(() => ({ key: document.activeElement.dataset.key, hexes: document.activeElement.querySelectorAll('.hx').length }));
    const concept = block.key.split('/')[1];
    await page.keyboard.press('Enter');
    await page.waitForFunction(([t, c]) => location.hash === `#/map/${t}/${c}`, [moved, concept]);
    const conceptLevel = await mapAt(page, () => ({
      level: document.querySelector('.map-canvas').dataset.level,
      lod: document.querySelector('.map-canvas').dataset.lod,
      names: document.querySelectorAll('.map-label.is-problem.is-on').length,
      listed: document.querySelectorAll('.map-brief .brief-problems li').length,
    }));
    if (conceptLevel.level !== '2' || conceptLevel.lod !== '2' || conceptLevel.names < block.hexes || conceptLevel.listed !== block.hexes) throw new Error(`subtopic level: ${JSON.stringify({ ...conceptLevel, block })}`);
    // A click on a hex picks the problem: its card, with one click to open it.
    const pick = await page.evaluate((key) => document.querySelector(`.block[data-key="${key}"] .hx`).dataset.pid, block.key);
    const pickTitle = await page.evaluate(async (pid) => (await import('/src/js/problems/index.js')).catalogEntry(pid).title, pick);
    await page.click(`.hx[data-pid="${pick}"]`);
    await page.waitForFunction(([t, c, p]) => location.hash === `#/map/${t}/${c}/${p}`, [moved, concept, pick]);
    await page.waitForFunction((t) => document.querySelector('.map-brief .brief-title')?.textContent === t, pickTitle);
    if (!(await page.locator(`.map-brief a.brief-cta[href="#/problem/${pick}"]`).count())) throw new Error('the problem card has no way to open the problem');
    if ((await page.locator(`.hx.is-selected[data-pid="${pick}"][aria-current="true"]`).count()) !== 1) throw new Error('the picked hex is not marked current');
    // Esc flies out one level at a time; Back returns.
    await page.keyboard.press('Escape');
    await page.waitForFunction(([t, c]) => location.hash === `#/map/${t}/${c}`, [moved, concept]);
    await page.keyboard.press('Escape');
    await page.waitForFunction((t) => location.hash === `#/map/${t}`, moved);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => location.hash === '#/map');
    if ((await mapAt(page, () => document.querySelector('.map-canvas').dataset.level)) !== '0') throw new Error('Esc did not fly back to the whole map');
    if (!(await page.evaluate((n) => n === document.querySelector('.map-svg') && n.isConnected, worldNode))) throw new Error('the map was rebuilt between levels: it must be one continuous world');
    await page.goBack();
    await page.waitForFunction((t) => location.hash === `#/map/${t}`, moved);
    await mapAt(page, () => null);
    // The wheel zooms towards the pointer: what is under it stays under it, and grows.
    await page.goto(`${BASE}#/map`);
    await page.waitForSelector('.map-svg .district');
    await mapAt(page, () => null);
    const hexAt = (pid) => page.evaluate((p) => {
      const r = document.querySelector(`.hx[data-pid="${p}"]`).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
    }, pid);
    const probe = await page.evaluate(() => document.querySelector('.district[data-id="graphs"] .hx').dataset.pid);
    const h0 = await hexAt(probe);
    await page.mouse.move(h0.x, h0.y);
    await page.mouse.wheel(0, -360);
    await mapAt(page, () => null);
    const h1 = await hexAt(probe);
    if (Math.hypot(h1.x - h0.x, h1.y - h0.y) > 3 || h1.w < h0.w * 1.5) throw new Error(`wheel zoom did not hold the point under the pointer: ${JSON.stringify({ h0, h1 })}`);
    // Dragging moves the map with the pointer, and a drag is not a click.
    await page.mouse.move(h1.x + 3, h1.y + 3);
    await page.mouse.down();
    await page.mouse.move(h1.x - 60, h1.y - 30, { steps: 6 });
    await page.mouse.move(h1.x - 117, h1.y - 57, { steps: 6 });
    await page.mouse.up();
    await mapAt(page, () => null);
    const h2 = await hexAt(probe);
    if (Math.abs(h2.x - (h1.x - 120)) > 3 || Math.abs(h2.y - (h1.y - 60)) > 3) throw new Error(`drag did not move the map with the pointer: ${JSON.stringify({ h1, h2 })}`);
    if (await page.evaluate(() => location.hash !== '#/map')) throw new Error('a drag counted as a click');
    // Show all brings the whole map back.
    await page.click('.map-ctl[aria-label="Show all"]');
    await mapAt(page, () => null);
    if (!(await inCanvas(page, '.map-cam'))) throw new Error('Show all did not fit the whole map');
    // Deep link: a locked topic opens flown in and the panel says why in one sentence.
    await page.goto(`${BASE}#/map/union-find`);
    await page.waitForSelector('.map-canvas[data-level="1"] .district.is-selected.st-locked[data-id="union-find"]');
    await expectText('.map-brief .brief-state', /Opens after Graphs \(\d of 2 solved\)/);
    if (!(await page.locator('.map-brief a.brief-cta[href^="#/problem/"]').count())) throw new Error('locked topic has no way to start anyway');
    // An old or mistyped link lands on the deepest level that exists.
    await page.goto(`${BASE}#/map/graphs/not-a-subtopic/x`);
    await page.waitForFunction(() => location.hash === '#/map/graphs');
    await page.waitForSelector('.map-canvas[data-level="1"] .district.is-selected[data-id="graphs"]');
    // Overview: hovering a district lights its prerequisite chain.
    await page.goto(`${BASE}#/map`);
    await page.waitForSelector('.map-svg .district[data-id="union-find"]');
    await mapAt(page, () => null);
    await page.hover('.map-svg .district[data-id="union-find"] .land');
    const chain = await page.locator('.map-svg .road.is-hover').count();
    if (chain < 3) throw new Error(`expected the prerequisite chain to light (got ${chain} roads)`);
    // Company lens dims what the company does not ask.
    await page.click('.map-lens .segmented-btn:has-text("Company")');
    await page.waitForSelector('.map-company:not([hidden]) option[value="google"]', { state: 'attached', timeout: 15000 });
    await page.selectOption('.map-company', 'google');
    const inCompany = await page.locator('.map-svg .hx.in-company').count();
    if (!inCompany || inCompany >= published) throw new Error(`company lens highlighted ${inCompany} of ${published}`);
    // A logo in a problem card's "Asked at" row lights that company up and flies out to frame it;
    // Back returns to the problem.
    await page.click('.map-lens .segmented-btn:has-text("Status")');
    const card = '#/map/linked-list/cache-design/recent-cache';
    await page.goto(`${BASE}${card}`);
    await page.waitForSelector('.map-brief .brief-faces .brief-face img', { timeout: 15000 });
    const face = page.locator('.map-brief .brief-face').first();
    const faceName = await face.getAttribute('title');
    const lit = Number((await face.getAttribute('aria-label')).match(/(\d+) problems?/)?.[1]);
    await face.hover();
    await expectText('.map-brief .brief-asked-text', new RegExp(`Light up ${faceName}'s`));
    await face.click();
    await page.waitForFunction(() => location.hash === '#/map');
    await page.waitForFunction((n) => document.querySelector('.map-brief .brief-company strong')?.textContent === n, faceName);
    const spot = await page.evaluate(() => ({ lens: document.querySelector('.map-canvas').dataset.lens, pressed: document.querySelector('.map-lens .segmented-btn[data-value="company"]').getAttribute('aria-pressed'), lit: document.querySelectorAll('.map-svg .hx.in-company').length }));
    if (spot.lens !== 'company' || spot.pressed !== 'true' || spot.lit !== lit) throw new Error(`spotlight: ${JSON.stringify({ ...spot, want: lit })}`);
    await mapAt(page, () => null);
    if (!(await page.locator('.map-brief .brief-company a[href^="#/companies/"]').count())) throw new Error('the lit company has no link to its set');
    await page.goBack();
    await page.waitForFunction((h) => location.hash === h, card);
    // List view: the accessible alternative holds every problem as a link.
    await page.click('.map-view-toggle .segmented-btn:has-text("List")');
    await page.waitForSelector('.map-list');
    const listLinks = await page.locator('.map-list .map-list-problems a[href^="#/problem/"]').count();
    if (listLinks !== published) throw new Error(`list view has ${listLinks} problem links, expected ${published}`);
    await page.click('.map-view-toggle .segmented-btn:has-text("Map")');
    await page.waitForSelector('.map-svg');
  });

  await check('Problem Map at 390: opens readable on your next topic, taps fly closer down to a problem, the zoom buttons work, no sideways scroll, the problem card in view', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const phone = await ctx.newPage();
    phone.on('console', (m) => m.type() === 'error' && errors.push(`console (390 map): ${m.text()}`));
    await phone.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await phone.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
    });
    await phone.goto(`${BASE}#/map`);
    await phone.waitForSelector('.map-svg .district');
    const overflow = () => phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const m = await mapAt(phone, () => ({
      districts: document.querySelectorAll('.map-svg .district').length,
      width: document.querySelector('.map-canvas').getBoundingClientRect().width,
      names: document.querySelectorAll('.map-label.is-district.is-on').length,
      k: Number(document.querySelector('.map-labels-pan').style.getPropertyValue('--k')),
    }));
    if ((await overflow()) > 0 || m.districts !== 26 || m.width > 390 || m.names < 3 || m.k < 0.55) throw new Error(`390 map: ${JSON.stringify(m)}`);
    // Tap a topic that is fully on screen.
    const target = await phone.evaluate(() => {
      const c = document.querySelector('.map-canvas').getBoundingClientRect();
      const ctl = document.querySelector('.map-controls').getBoundingClientRect();
      const ok = (r) => r.left >= c.left && r.right <= c.right && r.top >= c.top && r.bottom <= c.bottom && !(r.right > ctl.left && r.bottom > ctl.top);
      return [...document.querySelectorAll('.district')].find((d) => ok(d.querySelector('.land').getBoundingClientRect()))?.dataset.id;
    });
    if (!target) throw new Error('no topic fully on screen at 390');
    await phone.tap(`.district[data-id="${target}"] .land`);
    await phone.waitForFunction((t) => location.hash === `#/map/${t}`, target);
    await mapAt(phone, () => null);
    if ((await overflow()) > 0) throw new Error('topic level scrolls sideways at 390');
    if (shotsDir) await phone.screenshot({ path: `${shotsDir}/390-map.png` });
    await phone.tap(`.district[data-id="${target}"] .block .hx`);
    await phone.waitForFunction((t) => location.hash.startsWith(`#/map/${t}/`) && location.hash.split('/').length === 4, target);
    await mapAt(phone, () => null);
    await phone.tap('.block.is-selected .hx');
    await phone.waitForSelector('.hx.is-selected[aria-current="true"]');
    await phone.waitForFunction(() => {
      const r = document.querySelector('.map-brief .brief-cta').getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    });
    if ((await overflow()) > 0) throw new Error('problem level scrolls sideways at 390');
    if (shotsDir) await phone.screenshot({ path: `${shotsDir}/390-map-problem.png` });
    // The zoom buttons work without a pinch.
    const k0 = await phone.evaluate(() => Number(document.querySelector('.map-labels-pan').style.getPropertyValue('--k')));
    await phone.tap('.map-ctl[aria-label="Zoom out"]');
    await mapAt(phone, () => null);
    const k1 = await phone.evaluate(() => Number(document.querySelector('.map-labels-pan').style.getPropertyValue('--k')));
    if (!(k1 < k0)) throw new Error(`Zoom out did not zoom out (${k0} -> ${k1})`);
    await ctx.close();
  });

  await check('Daily challenge page: number, countdown in minutes, streak facts, a 16-week calendar ending today, last 7 dailies', async () => {
    await page.goto(`${BASE}#/daily`);
    await page.waitForSelector('.daily-page .today-daily');
    await expectText('.today-kicker', /Daily No\. \d+/);
    await expectText('.today-countdown', /^Next in (\d+ h )?\d+ min$/);
    const d = await page.evaluate(() => ({
      facts: document.querySelectorAll('.daily-fact').length,
      weeks: document.querySelectorAll('.cal-row')[0]?.querySelectorAll('.cal-day').length,
      rows: document.querySelectorAll('.cal-row').length,
      today: document.querySelectorAll('.cal-day.is-today').length,
      labelled: [...document.querySelectorAll('.cal .cal-day')].every((c) => c.querySelector('.sr-only')?.textContent.length > 4),
      past: document.querySelectorAll('.past-row').length,
      cta: document.querySelector('.daily-page .today-cta')?.getAttribute('href'),
    }));
    if (d.facts !== 4 || d.weeks !== 16 || d.rows !== 7 || d.today !== 1 || !d.labelled || d.past !== 7 || !/^#\/problem\//.test(d.cta ?? '')) {
      throw new Error(`daily page: ${JSON.stringify(d)}`);
    }
    await shot('24-daily');
  });

  await check('quiz: one topic in practice mode, 10 questions with feedback, results with a review; keys 1-4 and Enter work', async () => {
    await page.evaluate(() => { localStorage.removeItem('lfb:quiz:v1'); localStorage.setItem('lfb:quiz-lang', 'en'); });
    await page.goto(`${BASE}#/`);
    await page.waitForSelector('.today-quiz .today-quiz-cta[href="#/quiz/daily"]');
    await page.goto(`${BASE}#/quiz`);
    await page.waitForSelector('.quiz-topic');
    const hub = await page.evaluate(() => ({ topics: document.querySelectorAll('.quiz-topic').length, primaries: document.querySelectorAll('#view .btn-primary').length, all: document.querySelector('.quiz-all')?.getAttribute('aria-pressed') }));
    if (hub.topics < 12 || hub.primaries !== 1 || hub.all !== 'true') throw new Error(`quiz hub: ${JSON.stringify(hub)}`);
    await shot('25-quiz-hub');
    await page.click('.quiz-topic[data-topic="oop"]');
    await expectText('.quiz-scope', /^1 topic, \d+ questions$/);
    await page.click('.quiz-start-btn');
    for (let i = 0; i < 10; i++) {
      await page.waitForSelector('.quiz-option:not(:disabled)');
      await expectText('.quiz-counter', new RegExp(`^Question ${i + 1} of 10$`));
      if (i === 0) await shot('26-quiz-question');
      // Alternate between the keyboard and a tap so both paths stay covered.
      if (i % 2) await page.keyboard.press('2');
      else await page.click('.quiz-option >> nth=0');
      await page.waitForSelector('.quiz-verdict');
      const st = await page.evaluate(() => ({ disabled: [...document.querySelectorAll('.quiz-option')].every((b) => b.disabled), correct: document.querySelectorAll('.quiz-option.is-correct').length, wrong: document.querySelectorAll('.quiz-option.is-wrong').length, whyNot: document.querySelector('.quiz-why-not')?.textContent.length ?? 0, why: document.querySelector('.quiz-why')?.textContent.length ?? 0, topic: document.querySelector('.quiz-q-meta .tag')?.textContent }));
      if (!st.disabled || st.correct !== 1 || st.why < 20 || st.topic !== 'OOP') throw new Error(`after answering: ${JSON.stringify(st)}`);
      // A miss also explains why the chosen option is wrong.
      if (st.wrong && st.whyNot < 10) throw new Error(`a miss shows no why-not line: ${JSON.stringify(st)}`);
      if (i === 0) await shot('27-quiz-feedback');
      if (i % 2) await page.keyboard.press('Enter');
      else await page.click('.quiz-next');
    }
    await page.waitForSelector('.quiz-results');
    // The score counts up from 0 (ui/count-once.js countFresh): read it where it lands.
    await page.waitForFunction(() => !document.querySelector('[data-counting]'), null, { timeout: 3000 });
    await expectText('.quiz-big', /^\d+ \/ 10$/);
    const res = await page.evaluate(() => ({ missed: document.querySelectorAll('.quiz-review-item').length, big: document.querySelector('.quiz-big').textContent, saved: JSON.parse(localStorage.getItem('lfb:quiz:v1') ?? '{}') }));
    const score = Number(res.big.split(' / ')[0]);
    if (res.missed !== 10 - score || Object.keys(res.saved.questions ?? {}).length !== 10 || res.saved.best?.practice !== score) throw new Error(`results: ${JSON.stringify({ ...res, saved: Object.keys(res.saved) })}`);
    await shot('28-quiz-results');
    // A free-play score shares the mode, the topic and the score, never a question.
    await stubShare();
    await page.click('.quiz-results .share-btn');
    await page.waitForFunction(() => window.__shared);
    const scoreShare = await page.evaluate(() => window.__shared);
    if (!/^Practice quiz on OOP: \d+\/10 correct\. Think you can beat it\?\nhttps:\/\/\S+\/s\/quiz\.html$/.test(scoreShare)) throw new Error(`quiz score share: ${JSON.stringify(scoreShare)}`);
  });

  await check('quiz in Hebrew: language toggle persists, right-to-left text, Hebrew counter, code stays left-to-right', async () => {
    // The previous step leaves #/quiz on its results screen; a same-hash goto would not re-route.
    await page.goto(`${BASE}#/modes`);
    await page.goto(`${BASE}#/quiz`);
    await page.waitForSelector('.quiz-topic');
    await page.click('.quiz-lang .segmented-btn[data-value="he"]');
    await page.waitForFunction(() => localStorage.getItem('lfb:quiz-lang') === 'he');
    await page.click('.quiz-topic[data-topic="c-cpp"]');
    await page.click('.quiz-start-btn');
    await page.waitForSelector('.quiz-option:not(:disabled)');
    const he = await page.evaluate(() => ({
      dir: document.querySelector('.quiz-card')?.getAttribute('dir'),
      hebrew: /[֐-׿]/.test(document.querySelector('.quiz-q')?.textContent ?? ''),
      counter: document.querySelector('.quiz-counter')?.textContent,
    }));
    if (he.dir !== 'rtl' || !he.hebrew || !/^שאלה 1 מתוך 10$/.test(he.counter ?? '')) throw new Error(`hebrew play: ${JSON.stringify(he)}`);
    // Find a question with code to check it stays left to right.
    for (let i = 0; i < 10; i++) {
      if (await page.locator('.quiz-code').count()) break;
      await page.click('.quiz-option >> nth=0');
      await page.click('.quiz-next');
      await page.waitForSelector('.quiz-option:not(:disabled), .quiz-results');
      if (await page.locator('.quiz-results').count()) break;
    }
    if (await page.locator('.quiz-code').count()) {
      const codeDir = await page.getAttribute('.quiz-code', 'dir');
      if (codeDir !== 'ltr') throw new Error(`code block dir ${codeDir}`);
    }
    await shot('29-quiz-hebrew');
    await page.evaluate(() => localStorage.setItem('lfb:quiz-lang', 'en'));
  });

  await check('daily quiz: 5 questions from 5 topics, saved once, shown as done on the Daily page and on replay', async () => {
    await page.goto(`${BASE}#/quiz/daily`);
    const topics = new Set();
    for (let i = 0; i < 5; i++) {
      // Wait for this very question of the daily five: the previous step leaves another quiz on
      // screen with enabled options, and the daily quiz loads its questions asynchronously, so an
      // enabled option alone could still be the old screen (it read one topic twice on CI).
      await page.waitForFunction((n) => new RegExp(`(Question ${n} of 5|שאלה ${n} מתוך 5)$`).test(document.querySelector('.quiz-counter')?.textContent.trim() ?? ''), i + 1, { timeout: 15000 });
      await page.waitForSelector('.quiz-option:not(:disabled)');
      topics.add(await page.textContent('.quiz-q-meta .tag'));
      await page.click('.quiz-option >> nth=0');
      await page.click('.quiz-next');
    }
    await page.waitForSelector('.quiz-results');
    await expectText('.quiz-results .eyebrow', /^Daily quiz No\. \d+$/);
    if (topics.size !== 5) throw new Error(`daily quiz topics: ${[...topics]}`);
    // Accounts are off in this context: five squares and a share button, and no board at all.
    const res = await page.evaluate(() => ({ squares: document.querySelectorAll('.quiz-results .quiz-squares-lg .quiz-square').length, board: Boolean(document.querySelector('.quiz-board')) }));
    if (res.squares !== 5 || res.board) throw new Error(`daily results: ${JSON.stringify(res)}`);
    await page.evaluate(() => {
      window.__shared = null;
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      navigator.clipboard.writeText = async (t) => { window.__shared = t; };
    });
    await page.click('.quiz-share-btn');
    await page.waitForFunction(() => window.__shared);
    const shared = await page.evaluate(() => window.__shared);
    // The link is the daily quiz's preview page, so chats show its own card (scripts/share/pages.mjs).
    if (!/^Daily quiz #\d+ · \d\/5\n[🟩🟥]{5}\n/u.test(shared) || !/https:\/\/\S+\/s\/quiz-daily\.html$/.test(shared)) throw new Error(`share text: ${JSON.stringify(shared)}`);
    // The Problems page promotes the quiz: done today, so squares and a leaderboard link.
    await page.goto(`${BASE}#/`);
    await page.waitForSelector('.today-quiz');
    const card = await page.evaluate(() => ({ squares: document.querySelectorAll('.today-quiz .quiz-square').length, board: document.querySelector('.today-quiz a[href="#/quiz/board"]') !== null }));
    if (card.squares !== 5 || !card.board) throw new Error(`problems page quiz card: ${JSON.stringify(card)}`);
    await page.goto(`${BASE}#/daily`);
    await page.waitForSelector('.daily-quiz-card');
    await expectText('.daily-quiz-card', /Done: \d \/ 5 correct\. 1-day quiz streak\./);
    await page.goto(`${BASE}#/quiz/daily`);
    await page.waitForSelector('#quiz-done-title');
    await expectText('.quiz-result-card', /Done for today/);
  });

  await check('daily quiz with accounts on: signed out it plays at once and keeps the play for a sign-in; the board is read-only, today and this week, no submit, its own page', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const bp = await ctx.newPage();
    bp.on('console', (m) => m.type() === 'error' && errors.push(`console (board page): ${m.text()}`));
    bp.on('pageerror', (e) => errors.push(`pageerror (board page): ${e.message}`));
    await bp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = 'https://example.supabase.co';
      window.LFB_SUPABASE_ANON_KEY = 'public-anon-key';
      localStorage.setItem('lfb:quiz-lang', 'en');
    });
    await bp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await bp.addInitScript(NUDGES_SPENT);
    // The daily-quiz Edge Function lives on Supabase; the smoke test serves a fixed board instead,
    // so it never depends on the network and a missing function cannot log a CORS error.
    const FAKE_BOARD = (day) => ({
      day,
      week: { start: day, end: day },
      players: 3,
      daily: [
        { rank: 1, name: 'Noa Levi', correct: 5, total: 5, ms: 61000, you: false },
        { rank: 2, name: 'Ari Cohen', correct: 4, total: 5, ms: 75000, you: false },
        { rank: 3, name: 'Dana Mizrahi', correct: 3, total: 5, ms: 90000, you: false },
      ],
      weekly: [{ rank: 1, name: 'Noa Levi', correct: 14, ms: 200000, days: 3, you: false }],
    });
    const boardRequests = [];
    await bp.route('**/functions/v1/daily-quiz/**', (route) => {
      // The board call sends an apikey header, so the browser asks with a CORS preflight first.
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' } });
      const url = new URL(route.request().url());
      boardRequests.push(`${route.request().method()} ${url.pathname}`);
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(FAKE_BOARD(url.searchParams.get('day') ?? '')) });
    });
    // No wall in front of the first play (2026-12-13): the quiz starts at once for a guest.
    await bp.goto(`${BASE}#/quiz/daily`);
    await bp.waitForSelector('.quiz-option:not(:disabled)');
    if (shotsDir) await bp.screenshot({ path: `${shotsDir}/30-quiz-daily-guest.png` });
    for (let i = 0; i < 5; i++) {
      await bp.click('.quiz-option:not(:disabled) >> nth=0');
      await bp.click('.quiz-next');
    }
    // The results keep the play on this device and say what signing in does with it.
    await bp.waitForSelector('.quiz-results .quiz-board-join:has-text("Your score is saved on this device")');
    if (shotsDir) await bp.screenshot({ path: `${shotsDir}/30-quiz-guest-results.png`, fullPage: true });
    const kept = await bp.evaluate(() => Object.values(JSON.parse(localStorage.getItem('lfb:quiz:v1')).daily)[0]);
    if (!kept?.play || kept.play.answers.length !== 5 || kept.ghost) throw new Error(`a guest's first play should be kept to send after sign-in: ${JSON.stringify(kept)}`);
    await bp.goto(`${BASE}#/quiz`);
    await bp.waitForSelector('.quiz-daily');
    if (await bp.locator('.quiz-signin-note').count()) throw new Error('the quiz hub still says sign in to play');
    await bp.goto(`${BASE}#/quiz/board`);
    await bp.waitForSelector('.quiz-board-row');
    const res = await bp.evaluate(() => ({ rows: document.querySelectorAll('.quiz-board-row').length, join: Boolean(document.querySelector('.quiz-board-join')), players: document.querySelector('.quiz-board-head')?.textContent }));
    if (res.rows !== 3 || !res.join || !/3 played today/.test(res.players ?? '')) throw new Error(`board: ${JSON.stringify(res)}`);
    if (boardRequests.some((r) => r.startsWith('POST'))) throw new Error('a signed-out player submitted to the board');
    await bp.click('.quiz-board .segmented-btn[data-value="weekly"]');
    await bp.waitForFunction(() => document.querySelectorAll('.quiz-board-row').length === 1 && /Noa Levi/.test(document.querySelector('.quiz-board-row').textContent));
    if (shotsDir) await bp.screenshot({ path: `${shotsDir}/30-quiz-board.png` });
    await bp.waitForFunction(() => /Leaderboard/.test(document.querySelector('h1')?.textContent ?? ''));
    await ctx.close();
  });

  await check('profile signed out: this browser\'s numbers, preferences, no dead guide button, and deleting the progress on this device', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const pp = await ctx.newPage();
    pp.on('console', (m) => m.type() === 'error' && errors.push(`console (profile page): ${m.text()}`));
    pp.on('pageerror', (e) => errors.push(`pageerror (profile page): ${e.message}`));
    await pp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await pp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('lfb:progress:v1', JSON.stringify({ version: 1, problems: { 'pair-sum-target': { status: 'solved', submissions: 1, accepted: 1, revealed: false } }, activeDays: [], totals: { submissions: 2, accepted: 1 }, drafts: {} }));
      localStorage.setItem('lfb:draft:v1:pair-sum-target:python', '# mine');
    });
    await pp.goto(`${BASE}#/me`);
    await pp.waitForSelector('.profile-page');
    // Its numbers count up once per session (ui/count-once.js): read them where they land.
    await pp.waitForFunction(() => !document.querySelector('[data-counting]'), null, { timeout: 3000 });
    const before = await pp.evaluate(() => ({ title: document.getElementById('header-title').textContent, solved: document.querySelector('.profile-stats .stat-value').textContent, accuracy: [...document.querySelectorAll('.profile-stats .stat-cell')].find((c) => /Accuracy/.test(c.textContent))?.querySelector('.stat-value').textContent, sections: [...document.querySelectorAll('.profile-section-title')].map((e) => e.textContent), guide: Boolean(document.querySelector('.site-links-tour')), overflow: document.documentElement.scrollWidth - innerWidth }));
    if (before.title !== 'Profile' || before.solved !== '1' || before.accuracy !== '50%' || JSON.stringify(before.sections) !== '["Your progress","Appearance","Preferences","Reminders","Your data"]' || before.guide || before.overflow > 0) throw new Error(`profile signed out: ${JSON.stringify(before)}`);
    // The quiz language set here is the one the quiz uses.
    await pp.click('#profile-preferences .segmented-btn[data-value="he"]');
    if ((await pp.evaluate(() => localStorage.getItem('lfb:quiz-lang'))) !== 'he') throw new Error('profile did not set the quiz language');
    await pp.click('.profile-delete');
    await pp.click('dialog[open] button:has-text("Delete")');
    await pp.waitForSelector('.toast:has-text("Progress deleted from this device")');
    const after = await pp.evaluate(() => ({ solved: document.querySelector('.profile-stats .stat-value').textContent, keys: Object.keys(localStorage).filter((k) => k.startsWith('lfb:progress') || k.startsWith('lfb:draft')), lang: localStorage.getItem('lfb:quiz-lang') }));
    if (after.solved !== '0' || after.keys.length || after.lang !== 'he') throw new Error(`delete on this device: ${JSON.stringify(after)}`);
    // A page with a guide still offers it in the footer.
    await pp.goto(`${BASE}#/quiz`);
    await pp.waitForSelector('.quiz-topic');
    if (!(await pp.locator('.site-links-tour').count())) throw new Error('the quiz page lost its guide button');
    await ctx.close();
  });

  await check('reminders: the bell counts what is due, the panel dismisses with focus kept, the profile turns a kind off, a phone swaps the streak chip, an opened problem stores no draft', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const rp = await ctx.newPage();
    rp.on('console', (m) => m.type() === 'error' && errors.push(`console (reminders): ${m.text()}`));
    rp.on('pageerror', (e) => errors.push(`pageerror (reminders): ${e.message}`));
    await rp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await rp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const ago = (n) => new Date(Date.now() - n * 86400000);
      // A coding streak and a quiz streak alive from yesterday, and a problem tried three days ago.
      // No rest day: on a Saturday the default one would rightly hold the streak reminders back.
      localStorage.setItem('lfb:progress:v1', JSON.stringify({ version: 1, problems: { 'pair-sum-target': { status: 'attempted', submissions: 1, accepted: 0, revealed: false, history: [{ at: ago(3).toISOString(), language: 'python', verdict: 'Wrong Answer', passed: 9, total: 15, code: null }] } }, activeDays: [key(ago(2)), key(ago(1))], totals: { submissions: 3, accepted: 2 }, drafts: {}, restDay: { day: null, at: ago(10).toISOString() } }));
      localStorage.setItem('lfb:quiz:v1', JSON.stringify({ questions: {}, daily: { [key(ago(1))]: { correct: 4, total: 5 } }, best: {} }));
    });
    await rp.goto(`${BASE}#/`);
    await rp.waitForSelector('.notify[data-count="3"]');
    if ((await rp.getAttribute('.notify-toggle', 'aria-label')) !== 'Reminders, 3 due') throw new Error('the bell does not name its count');
    await rp.click('.notify-toggle');
    const titles = await rp.$$eval('.notify-panel:not([hidden]) .notify-item-title', (els) => els.map((e) => e.textContent));
    if (JSON.stringify(titles) !== '["Keep your 2-day streak","Keep your quiz streak going","Finish Pair Sum Target"]') throw new Error(`reminders: ${JSON.stringify(titles)}`);
    if ((await rp.getAttribute('.notify-item[data-kind="unfinished"] .notify-go', 'href')) !== '#/problem/pair-sum-target') throw new Error('the unfinished reminder does not link to its problem');
    await rp.keyboard.press('Escape');
    const afterEsc = await rp.evaluate(() => ({ hidden: document.querySelector('.notify-panel').hidden, focus: document.activeElement?.className }));
    if (!afterEsc.hidden || afterEsc.focus !== 'notify-toggle') throw new Error(`Escape: ${JSON.stringify(afterEsc)}`);
    // Dismissing keeps keyboard focus in the panel, on the reminder that took its place.
    await rp.click('.notify-toggle');
    await rp.click('.notify-item[data-kind="streak"] .notify-dismiss');
    const afterDismiss = await rp.evaluate(() => ({ count: document.querySelector('.notify').dataset.count, focus: document.activeElement?.getAttribute('aria-label'), stored: Object.keys(JSON.parse(localStorage.getItem('lfb:notifications:v1')).dismissed) }));
    if (afterDismiss.count !== '2' || afterDismiss.focus !== 'Dismiss: Keep your quiz streak going' || !/^streak:\d{4}-\d{2}-\d{2}$/.test(afterDismiss.stored[0] ?? '')) throw new Error(`dismiss: ${JSON.stringify(afterDismiss)}`);
    // The profile turns a kind off; the bell follows at once.
    await rp.goto(`${BASE}#/me`);
    await rp.waitForSelector('#profile-reminders');
    if ((await rp.$$('#profile-reminders input[type="checkbox"]:checked')).length !== 5) throw new Error('every reminder kind should start on');
    await rp.click('label[for="reminder-quiz-streak"]');
    await rp.waitForSelector('.notify[data-count="1"]');
    // A narrow phone: the bell takes the streak chip's place while something is due, so the title keeps its room.
    await rp.setViewportSize({ width: 360, height: 760 });
    const phone = await rp.evaluate(() => ({ chip: getComputedStyle(document.querySelector('.streak-chip')).display, bell: getComputedStyle(document.querySelector('.notify')).display, clipped: document.querySelector('#header-title').scrollWidth > document.querySelector('#header-title').clientWidth }));
    if (phone.chip !== 'none' || phone.bell === 'none' || phone.clipped) throw new Error(`phone header with a reminder: ${JSON.stringify(phone)}`);
    await rp.setViewportSize({ width: 1280, height: 800 });
    // Opening a problem and leaving it stores no draft: only a real edit counts as unfinished work.
    await rp.goto(`${BASE}#/problem/pair-sum-target`);
    await rp.waitForSelector('.monaco-editor', { timeout: 30000 });
    await rp.goto(`${BASE}#/`);
    await rp.waitForSelector('.problem-table');
    const drafts = await rp.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('lfb:draft')));
    if (drafts.length) throw new Error(`an opened problem stored a draft: ${drafts.join(', ')}`);
    await ctx.close();
  });

  await check('rest day: Saturday by default carries a streak over a day off; the profile can choose none, keeps focus, and stores the choice; the calendar marks rest days', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const rd = await ctx.newPage();
    rd.on('console', (m) => m.type() === 'error' && errors.push(`console (rest day): ${m.text()}`));
    rd.on('pageerror', (e) => errors.push(`pageerror (rest day): ${e.message}`));
    await rd.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await rd.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const back = (n) => {
        const d = new Date();
        d.setHours(12, 0, 0, 0);
        d.setDate(d.getDate() - n);
        return d;
      };
      // The Friday before the last Saturday, then every day from that Sunday to today: Saturday off.
      let sat = 1;
      while (back(sat).getDay() !== 6) sat++;
      const days = [key(back(sat + 1))];
      for (let n = sat - 1; n >= 0; n--) days.push(key(back(n)));
      localStorage.setItem('lfb:progress:v1', JSON.stringify({ version: 1, problems: {}, activeDays: days, totals: { submissions: days.length, accepted: days.length }, drafts: {} }));
    });
    await rd.goto(`${BASE}#/daily`);
    await rd.waitForSelector('.cal-day.is-rest');
    const seeded = await rd.evaluate(() => JSON.parse(localStorage.getItem('lfb:progress:v1')).activeDays.length);
    const chip = () => rd.$eval('.streak-chip .streak-count', (e) => Number(e.textContent));
    if ((await chip()) !== seeded) throw new Error(`with Saturday as the rest day the streak should be ${seeded}, got ${await chip()}`);
    const cal = await rd.evaluate(() => ({ rest: document.querySelectorAll('.cal .cal-day.is-rest').length, legend: [...document.querySelectorAll('.cal-legend li')].map((li) => li.textContent).includes('Rest day'), label: document.querySelector('.cal .cal-day.is-rest')?.getAttribute('title') ?? '' }));
    if (cal.rest < 16 || !cal.legend || !/rest day/.test(cal.label)) throw new Error(`calendar rest days: ${JSON.stringify(cal)}`);
    await rd.goto(`${BASE}#/me`);
    await rd.waitForSelector('#profile-rest-day');
    if ((await rd.$eval('#profile-rest-day', (e) => e.value)) !== '6') throw new Error('the picker should start on Saturday');
    await rd.selectOption('#profile-rest-day', 'none');
    await rd.waitForFunction((n) => Number(document.querySelector('.streak-chip .streak-count').textContent) === n, seeded - 1);
    const after = await rd.evaluate(() => ({ focus: document.activeElement?.id, stored: JSON.parse(localStorage.getItem('lfb:progress:v1')).restDay }));
    if (after.focus !== 'profile-rest-day' || after.stored?.day !== null || !after.stored?.at) throw new Error(`choosing no rest day: ${JSON.stringify(after)}`);
    await rd.selectOption('#profile-rest-day', '6');
    await rd.waitForFunction((n) => Number(document.querySelector('.streak-chip .streak-count').textContent) === n, seeded);
    await ctx.close();
  });

  await check('quiz sprint shows a clock, survival shows three lives, and End asks before scoring', async () => {
    await page.goto(`${BASE}#/quiz`);
    await page.waitForSelector('.quiz-topic');
    await page.click('.segmented-btn[data-value="sprint"]');
    await page.click('.quiz-start-btn');
    await page.waitForSelector('.quiz-option:not(:disabled)');
    await expectText('.quiz-clock', /^[12]:\d\d$/);
    await page.click('.quiz-option >> nth=0');
    await page.click('.quiz-hud button:has-text("End")');
    await expectDialog(page, /End the quiz/);
    await page.click('dialog.modal button:has-text("End quiz")');
    await page.waitForSelector('.quiz-results');
    await expectText('.quiz-big', /^\d \/ 10$/);
    await page.click('.quiz-actions button:has-text("Change setup")');
    await page.waitForSelector('.quiz-topic');
    await page.click('.segmented-btn[data-value="survival"]');
    await page.click('.quiz-start-btn');
    await page.waitForSelector('.quiz-option:not(:disabled)');
    const lives = await page.locator('.quiz-life.is-on').count();
    if (lives !== 3) throw new Error(`survival lives: ${lives}`);
    await page.click('.quiz-hud button:has-text("Leave")');
    await page.waitForSelector('.quiz-topic');
  });

  await check('command palette: Ctrl+K opens it, typing ranks topics and problems, Enter navigates, Escape closes and restores focus', async () => {
    await page.goto(`${BASE}#/`);
    await page.waitForSelector('.problem-table tbody tr a.problem-link');
    await page.focus('#palette-trigger');
    await page.keyboard.press('Control+k');
    await page.waitForSelector('dialog.palette[open] .palette-input');
    if (!(await page.evaluate(() => document.activeElement?.matches('.palette-input')))) throw new Error('palette input not focused');
    await page.keyboard.type('two poin');
    await page.waitForFunction(() => document.querySelector('.palette-item[aria-selected="true"] .palette-label')?.textContent === 'Two Pointers');
    const combo = await page.evaluate(() => {
      const i = document.querySelector('.palette-input');
      return { role: i.getAttribute('role'), active: i.getAttribute('aria-activedescendant'), listbox: document.getElementById(i.getAttribute('aria-controls'))?.getAttribute('role') };
    });
    if (combo.role !== 'combobox' || !combo.active || combo.listbox !== 'listbox') throw new Error(`palette ARIA: ${JSON.stringify(combo)}`);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.hash === '#/map/two-pointers');
    await page.waitForSelector('.map-canvas[data-level="1"] .district.is-selected[data-id="two-pointers"]');
    await expectText('.map-crumbs [aria-current]', /^Two Pointers$/);
    await page.click('#palette-trigger');
    await page.waitForSelector('dialog.palette[open]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog.palette', { state: 'detached' });
    if (!(await page.evaluate(() => document.activeElement?.id === 'palette-trigger'))) throw new Error('focus did not return to the palette trigger');
  });

  await check('themes: Profile sets the light site theme before the first paint; code themes from Profile, the toolbar and the palette; the header sun/moon switches in one click; Match site follows the site', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const tp = await ctx.newPage();
    tp.on('console', (m) => m.type() === 'error' && errors.push(`console (themes): ${m.text()}`));
    tp.on('pageerror', (e) => errors.push(`pageerror (themes): ${e.message}`));
    await tp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await tp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
      // The theme as the first frame sees it: set by theme-boot.js in <head>, never by a later module.
      requestAnimationFrame(() => (window.__firstFrameTheme = document.documentElement.dataset.theme));
      // Colours are read from the CSS tokens, so the step checks the contract (the page and Monaco
      // draw the tokens) and not a copy of the palette.
      const rgb = (color) => {
        const probe = document.createElement('i');
        probe.style.color = color;
        document.body.append(probe);
        const out = getComputedStyle(probe).color;
        probe.remove();
        return out;
      };
      window.__look = () => {
        const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
        return {
          theme: document.documentElement.dataset.theme,
          first: window.__firstFrameTheme,
          bright: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.5,
          barIsGround: document.querySelector('meta[name="theme-color"]').content === getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
          saved: localStorage.getItem('lfb:theme'),
        };
      };
      window.__editor = () => {
        const ed = document.querySelector('.monaco-editor');
        const host = document.querySelector('.editor-host');
        return {
          drawn: Boolean(ed) && getComputedStyle(ed).backgroundColor === rgb(getComputedStyle(host).getPropertyValue('--code-bg').trim()),
          base: ed?.classList.contains('vs-dark') ? 'vs-dark' : ed?.classList.contains('vs') ? 'vs' : '?',
          host: host?.dataset.codeTheme,
          select: document.querySelector('.toolbar .code-theme-select')?.value,
        };
      };
    });
    const look = () => tp.evaluate(() => window.__look());
    const editor = () => tp.evaluate(() => window.__editor());
    // Monaco has redrawn in the code theme `id`, in that theme's own colours.
    const editorShows = (id) => tp.waitForFunction((want) => window.__editor().host === want && window.__editor().drawn, id);

    await tp.goto(`${BASE}#/me`);
    await tp.waitForSelector('#profile-appearance');
    const dark = await look();
    if (dark.theme !== 'dark' || dark.bright) throw new Error(`default theme: ${JSON.stringify(dark)}`);
    await tp.click('#profile-appearance .segmented-btn[data-value="light"]');
    await tp.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    const light = await look();
    if (!light.bright || !light.barIsGround || light.saved !== 'light') throw new Error(`light theme: ${JSON.stringify(light)}`);
    await tp.reload();
    await tp.waitForSelector('#profile-appearance');
    const reloaded = await look();
    if (reloaded.first !== 'light' || !reloaded.bright) throw new Error(`light theme after reload, first frame included: ${JSON.stringify(reloaded)}`);
    if ((await tp.getAttribute('#profile-appearance .segmented-btn[data-value="light"]', 'aria-pressed')) !== 'true') throw new Error('Profile does not show the saved theme');

    // Shuvat Light Pink chosen in Profile is the editor's theme on the problem page.
    await tp.selectOption('#profile-code-theme', 'shuvat-light-pink');
    await tp.goto(`${BASE}#/problem/pair-sum-target`);
    await tp.waitForSelector('.monaco-editor .view-line');
    await editorShows('shuvat-light-pink');
    const pink = await editor();
    if (pink.base !== 'vs' || pink.select !== 'shuvat-light-pink') throw new Error(`Shuvat Light Pink: ${JSON.stringify(pink)}`);
    // The toolbar switches it in place: Dark Berger on the light page.
    await tp.selectOption('.toolbar .code-theme-select', 'dark-berger');
    await editorShows('dark-berger');
    if ((await editor()).base !== 'vs-dark') throw new Error('Dark Berger is not drawn on vs-dark');
    // Match site follows the site theme, here changed from the palette.
    await tp.selectOption('.toolbar .code-theme-select', 'site');
    await editorShows('berger-light');
    await tp.click('#palette-trigger'); // Ctrl+K inside Monaco is the start of its own chords
    await tp.waitForSelector('dialog.palette[open] .palette-input');
    await tp.keyboard.type('Theme: Dark');
    await tp.waitForFunction(() => document.querySelector('.palette-item[aria-selected="true"] .palette-label')?.textContent === 'Theme: Dark');
    await tp.keyboard.press('Enter');
    await tp.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await editorShows('dark-berger');
    // One click on the header's sun/moon switches light and dark; its name says what a click does.
    if ((await tp.getAttribute('#theme-toggle', 'aria-label')) !== 'Switch to light theme') throw new Error('the header switch does not say what it does');
    await tp.click('#theme-toggle');
    await tp.waitForFunction(() => document.documentElement.dataset.theme === 'light' && document.getElementById('theme-toggle').getAttribute('aria-label') === 'Switch to dark theme');
    await editorShows('berger-light');
    await tp.click('#theme-toggle');
    await tp.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await editorShows('dark-berger');
    // Shuvat (owner's request): the whole site pink, and Match site wears the pink editor on vs.
    await tp.click('#palette-trigger');
    await tp.waitForSelector('dialog.palette[open] .palette-input');
    await tp.keyboard.type('Theme: Shuvat');
    await tp.waitForFunction(() => document.querySelector('.palette-item[aria-selected="true"] .palette-label')?.textContent === 'Theme: Shuvat');
    await tp.keyboard.press('Enter');
    await tp.waitForFunction(() => document.documentElement.dataset.theme === 'shuvat');
    await editorShows('shuvat-light-pink');
    const shuvat = { ...(await look()), ...(await editor()) };
    if (!shuvat.bright || !shuvat.barIsGround || shuvat.saved !== 'shuvat' || shuvat.base !== 'vs' || shuvat.select !== 'site') throw new Error(`Shuvat site theme: ${JSON.stringify(shuvat)}`);
    // Paper, so the switch offers dark, and one click goes there.
    if ((await tp.getAttribute('#theme-toggle', 'aria-label')) !== 'Switch to dark theme') throw new Error('on Shuvat the header switch must offer dark');
    await tp.click('#theme-toggle');
    await tp.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await editorShows('dark-berger');
    const after = { ...(await look()), ...(await editor()) };
    if (after.saved !== 'dark' || after.bright || after.base !== 'vs-dark' || after.select !== 'site') throw new Error(`palette to Dark with Match site: ${JSON.stringify(after)}`);
    await ctx.close();
  });

  await check('AI mentor (ADR 0013): signed in, the panel sends the code and statement (no prompt) and shows the reply and what is left; at the daily limit it says so once and the hint ladder takes over', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const mp = await ctx.newPage();
    // The 429 below is the server's real answer at the daily limit; Chromium logs any 4xx response.
    mp.on('console', (m) => m.type() === 'error' && !/status of 429/.test(m.text()) && errors.push(`console (AI mentor): ${m.text()}`));
    mp.on('pageerror', (e) => errors.push(`pageerror (AI mentor): ${e.message}`));
    await mp.route('**/@supabase/supabase-js@*/+esm', (r) =>
      r.fulfill({
        contentType: 'text/javascript',
        body: `export function createClient() {
          const user = { id: 'u3', email: 'ada@example.com', user_metadata: { full_name: 'Ada' } };
          const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: null, error: null }), upsert: async () => ({ error: null }) };
          return { auth: { getSession: async () => ({ data: { session: { user, access_token: 'jwt' } } }), onAuthStateChange: () => ({}) }, from: () => chain };
        }`,
      }),
    );
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
    await mp.route('https://example.supabase.co/functions/v1/github-sync/**', (r) =>
      r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: cors }) : r.fulfill({ contentType: 'application/json', headers: cors, body: '{"linked":false,"githubUser":false}' }),
    );
    await mp.route('https://example.supabase.co/functions/v1/push/**', (r) =>
      r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: cors }) : r.fulfill({ contentType: 'application/json', headers: cors, body: '{"hours":[16,20],"off":[],"timeZone":"UTC","devices":0}' }),
    );
    const asked = [];
    await mp.route('https://example.supabase.co/functions/v1/mentor/**', (r) => {
      const req = r.request();
      if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      asked.push({ body: req.postDataJSON(), auth: req.headers().authorization });
      return asked.length === 1
        ? r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ reply: 'What does your function return when the pair is at the end?', remaining: 14 }) })
        : r.fulfill({ status: 429, contentType: 'application/json', headers: cors, body: '{"error":"used up","remaining":0}' });
    });
    await mp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await mp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = 'https://example.supabase.co';
      window.LFB_SUPABASE_ANON_KEY = 'public-anon-key';
      localStorage.setItem('sb-example-auth-token', '{}'); // a stored session: the account starts at once
    });
    const see = (sel, re) => mp.waitForFunction(([q, src]) => new RegExp(src).test(document.querySelector(q)?.textContent ?? ''), [sel, re.source], { timeout: 15000 });
    await mp.goto(`${BASE}#/problem/pair-sum-target`);
    await mp.waitForSelector('.monaco-editor', { timeout: 30000 });
    await mp.click('button[data-action="mentor"]');
    await mp.waitForFunction(() => document.querySelector('.mentor-mode')?.textContent === 'AI');
    await mp.fill('.mentor-input', 'why does test 2 fail?');
    await mp.press('.mentor-input', 'Enter');
    await see('.mentor-log', /pair is at the end/);
    await mp.waitForFunction(() => document.querySelector('.mentor-mode')?.textContent === 'AI · 14 left today');
    const sent = asked[0];
    if (sent.auth !== 'Bearer jwt' || 'system' in sent.body || sent.body.problem.id !== 'pair-sum-target' || !/pair of different positions/.test(sent.body.problem.statement) || /<[a-z]/i.test(sent.body.problem.statement) || sent.body.message !== 'why does test 2 fail?' || typeof sent.body.code !== 'string' || !sent.body.code.length) {
      throw new Error(`mentor request: ${JSON.stringify(sent).slice(0, 400)}`);
    }
    if (shotsDir) await mp.screenshot({ path: `${shotsDir}/04-mentor-ai.png` });
    await mp.fill('.mentor-input', 'and now?');
    await mp.press('.mentor-input', 'Enter');
    await see('.mentor-log', /today's last AI reply/);
    await see('.mentor-log', /Hint 1\//);
    await mp.waitForFunction(() => document.querySelector('.mentor-mode')?.textContent === 'Socratic · offline');
    await mp.fill('.mentor-input', 'more');
    await mp.press('.mentor-input', 'Enter');
    await see('.mentor-log', /Hint 2\//);
    const notes = await mp.locator('.msg-note').count();
    if (notes !== 1 || asked.length !== 2) throw new Error(`after the limit: ${notes} notes, ${asked.length} requests (want 1 and 2)`);
    await ctx.close();
  });

  await check('offers: a guest gets a sign-in card on arrival and a sign-in dialog when a problem opens and after an Accepted solve (Google and GitHub buttons); back signed in, reminders are offered and turn on in one tap; the Problems page banner offers them until they are on', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const np = await ctx.newPage();
    np.on('console', (m) => m.type() === 'error' && errors.push(`console (offers): ${m.text()}`));
    np.on('pageerror', (e) => errors.push(`pageerror (offers): ${e.message}`));
    let signedIn = false;
    await np.route('**/@supabase/supabase-js@*/+esm', (r) =>
      r.fulfill({
        contentType: 'text/javascript',
        body: `export function createClient() {
          const user = ${signedIn ? "{ id: 'u2', email: 'grace@example.com', user_metadata: { full_name: 'Grace' } }" : 'null'};
          const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: null, error: null }), upsert: async () => ({ error: null }) };
          return { auth: { getSession: async () => ({ data: { session: user ? { user, access_token: 'jwt' } : null } }), onAuthStateChange: () => ({}), signInWithOAuth: async (o) => { window.__oauth = o; return {}; } }, from: () => chain };
        }`,
      }),
    );
    // A signed-in header asks GitHub sync whether a repository is linked: not linked.
    await np.route('https://example.supabase.co/functions/v1/github-sync/**', (r) =>
      r.request().method() === 'OPTIONS'
        ? r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' } })
        : r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"linked":false,"githubUser":false}' }),
    );
    const pushCalls = [];
    await np.route('https://example.supabase.co/functions/v1/push/**', async (r) => {
      const req = r.request();
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
      if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const route = new URL(req.url()).pathname.replace(/^.*\/push/, '');
      pushCalls.push(route);
      if (route === '/key') return r.fulfill({ headers: cors, contentType: 'application/json', body: '{"publicKey":"BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U"}' });
      if (route === '/test') return r.fulfill({ headers: cors, contentType: 'application/json', body: '{"sent":true}' });
      return r.fulfill({ headers: cors, contentType: 'application/json', body: '{"hours":[16,20],"off":[],"timeZone":"UTC","devices":1}' });
    });
    await np.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await np.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = 'https://example.supabase.co';
      window.LFB_SUPABASE_ANON_KEY = 'public-anon-key';
      // Headless Chromium has no push service: a stand-in permission prompt and subscription (as in the accounts step).
      Object.defineProperty(Notification, 'permission', { configurable: true, get: () => localStorage.getItem('__e2ePermission') ?? 'default' });
      Notification.requestPermission = async () => (localStorage.setItem('__e2ePermission', 'granted'), 'granted');
      const KEY = '__e2eSubscription';
      const make = () => ({ endpoint: 'https://push.example/offer-device', options: {}, toJSON: () => ({ endpoint: 'https://push.example/offer-device', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }), unsubscribe: async () => (localStorage.removeItem(KEY), true) });
      PushManager.prototype.getSubscription = async () => (localStorage.getItem(KEY) ? make() : null);
      PushManager.prototype.subscribe = async () => (localStorage.setItem(KEY, '1'), make());
    });

    // A first visit: a small sign-in card in the corner, beside the page (not modal, no focus taken), no banner.
    await np.goto(`${BASE}#/`);
    await np.waitForSelector('.problem-table tbody tr a.problem-link');
    await np.waitForSelector('.auth-card[data-nudge="welcome"]', { timeout: 5000 });
    const card = await np.evaluate(() => {
      const el = document.querySelector('.auth-card');
      const r = el.getBoundingClientRect();
      return {
        title: document.getElementById('auth-card-title').textContent,
        buttons: [...el.querySelectorAll('.auth-providers button')].map((b) => b.textContent),
        marks: el.querySelectorAll('.btn-auth svg.btn-auth-mark').length,
        googleColours: el.querySelectorAll('.btn-auth-google svg path').length,
        focusInside: el.contains(document.activeElement),
        corner: innerWidth - r.right < 60 && innerHeight - r.bottom < 60,
      };
    });
    if (card.title !== 'Keep every solve' || card.buttons.join() !== 'Google,GitHub' || card.marks !== 2 || card.googleColours !== 4 || card.focusInside || !card.corner) throw new Error(`arrival card: ${JSON.stringify(card)}`);
    if (await np.locator('dialog.nudge').count()) throw new Error('arrival must not open a modal offer');
    if (await np.locator('.nudge-banner').count()) throw new Error('a banner before anything was done');
    if (shotsDir) await np.waitForTimeout(500), await np.screenshot({ path: `${shotsDir}/42-offer-welcome.png` });
    // Its X closes it; it does not come back on the next page of the same visit.
    await np.click('.auth-card-close');
    await np.waitForSelector('.auth-card', { state: 'detached' });
    await np.click('.nav a[href="#/path"]');
    await np.waitForTimeout(1800);
    if (await np.locator('.auth-card').count()) throw new Error('the arrival card came back in the same visit');

    // A quiz started before the card arrives: the card never covers the options (on a phone it sat
    // over the last answers), and the quiz's end hands over to the dialog without the card under it.
    const nudgesBefore = await np.evaluate(() => localStorage.getItem('lfb:nudges:v1'));
    await np.evaluate(() => localStorage.removeItem('lfb:nudges:v1'));
    await np.goto(`${BASE}#/quiz`);
    await np.reload();
    await np.waitForSelector('.quiz-start-btn');
    await np.click('.quiz-start-btn');
    await np.waitForSelector('.quiz-option:not(:disabled)');
    await np.waitForTimeout(2600);
    if (await np.locator('.auth-card:visible').count()) throw new Error('the arrival card showed over a quiz in play');
    for (let i = 0; i < 10 && !(await np.locator('.quiz-results').count()); i++) {
      await np.click('.quiz-option:not(:disabled) >> nth=0');
      await np.click('.quiz-next');
      await np.waitForSelector('.quiz-option:not(:disabled), .quiz-results');
    }
    await np.waitForSelector('dialog.nudge[data-nudge="signin"][open]', { timeout: 8000 });
    if (await np.locator('.auth-card').count()) throw new Error('the arrival card stayed under the after-quiz offer');
    await np.click('dialog.nudge button:has-text("Not now")');
    await np.waitForSelector('dialog.nudge', { state: 'detached' });
    // The steps below count their own offers from where the visit was before this detour.
    await np.evaluate((v) => localStorage.setItem('lfb:nudges:v1', v), nudgesBefore);
    await np.reload();

    // Opening a problem: the sign-in dialog, in the middle of the screen, with what an account gives.
    await np.goto(`${BASE}#/problem/pair-sum-target`);
    await np.waitForSelector('dialog.nudge[data-nudge="problem"][open]', { timeout: 8000 });
    const start = await np.evaluate(() => {
      const c = document.querySelector('dialog.nudge .modal-card').getBoundingClientRect();
      return {
        title: document.getElementById('nudge-title').textContent,
        buttons: [...document.querySelectorAll('dialog.nudge button')].map((b) => b.textContent),
        perks: document.querySelectorAll('dialog.nudge .auth-perks li').length,
        privacy: Boolean(document.querySelector('dialog.nudge .auth-trust a[href="privacy.html"]')),
        focused: document.activeElement?.textContent,
        centre: [Math.round(c.left + c.width / 2), Math.round(c.top + c.height / 2)],
      };
    });
    if (start.title !== 'Sign in before you start' || start.buttons.join() !== 'Continue with Google,Continue with GitHub,Continue as a guest' || start.perks !== 4 || !start.privacy || start.focused !== 'Continue with Google') throw new Error(`problem offer: ${JSON.stringify(start)}`);
    if (Math.abs(start.centre[0] - 720) > 40 || Math.abs(start.centre[1] - 450) > 160) throw new Error(`the problem offer must sit in the middle of the screen: ${start.centre}`);
    if (shotsDir) await np.waitForTimeout(400), await np.screenshot({ path: `${shotsDir}/42-offer-problem.png` });
    await np.click('dialog.nudge button:has-text("Continue as a guest")');
    await np.waitForSelector('dialog.nudge', { state: 'detached' });

    // An Accepted solve: the sign-in offer opens in the middle of the screen, after the burst.
    const solve = async (id) => {
      await np.goto(`${BASE}#/problem/${id}`);
      await np.waitForSelector('.monaco-editor', { timeout: 30000 });
      await revealSolution(np);
      await np.click('button:has-text("Submit")');
      await np.waitForFunction(() => /Accepted/.test(document.querySelector('.result-head')?.textContent ?? ''), null, { timeout: 30000 });
    };
    await solve('pair-sum-target');
    await np.waitForSelector('dialog.nudge[data-nudge="signin"][open]', { timeout: 5000 });
    const dlg = await np.evaluate(() => {
      const card = document.querySelector('dialog.nudge .modal-card').getBoundingClientRect();
      return {
        title: document.getElementById('nudge-title').textContent,
        buttons: [...document.querySelectorAll('dialog.nudge button')].map((b) => b.textContent),
        focused: document.activeElement?.textContent,
        modal: document.querySelector('dialog.nudge').matches(':modal'),
        centre: [Math.round(card.left + card.width / 2), Math.round(card.top + card.height / 2)],
      };
    });
    if (dlg.title !== 'Save your progress' || dlg.buttons.join() !== 'Continue with Google,Continue with GitHub,Not now' || dlg.focused !== 'Continue with Google' || !dlg.modal) throw new Error(`sign-in offer: ${JSON.stringify(dlg)}`);
    const order = await np.evaluate(() => [...document.querySelectorAll('dialog.nudge button')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((b) => b.textContent));
    if (order.join() !== 'Continue with Google,Continue with GitHub,Not now') throw new Error(`the main action comes first, stacked: ${order}`);
    if (Math.abs(dlg.centre[0] - 720) > 40 || Math.abs(dlg.centre[1] - 450) > 160) throw new Error(`the offer must sit in the middle of the screen: ${dlg.centre}`);
    if (shotsDir) await np.waitForTimeout(400), await np.screenshot({ path: `${shotsDir}/42-offer-signin.png` });
    // Escape says not now; a second solve the same day asks nothing (a day apart), nor does its problem (4 hours apart).
    await np.keyboard.press('Escape');
    await np.waitForSelector('dialog.nudge', { state: 'detached' });
    await solve('two-wall-tank');
    await np.waitForTimeout(2200);
    if (await np.locator('dialog.nudge').count()) throw new Error('asked twice in a row');

    // The guest now has something to save: the Problems page offers sign-in in a banner.
    await np.goto(`${BASE}#/`);
    await np.waitForSelector('.nudge-banner[data-nudge="signin"]');
    // The banner is an offer: its button is secondary, so the page keeps one primary (Solve today).
    await np.waitForSelector('.today-card .today-cta');
    const bannerPrimaries = await np.evaluate(() => [...document.querySelectorAll('#view .btn-primary')].map((b) => b.textContent));
    if (bannerPrimaries.length !== 1) throw new Error(`expected 1 primary with the sign-in banner, got ${JSON.stringify(bannerPrimaries)}`);
    // Its button opens the sign-in offer; Continue with Google starts the sign-in and remembers the offer.
    await np.click('.nudge-banner .nudge-action');
    await np.waitForSelector('dialog.nudge[data-nudge="signin"][open]');
    await np.click('dialog.nudge button:has-text("Continue with Google")');
    await np.waitForFunction(() => window.__oauth?.provider === 'google' && sessionStorage.getItem('lfb:nudge-signin') === '1');

    // Back from the provider, signed in: reminders are offered at once, and one tap turns them on.
    signedIn = true;
    await np.evaluate(() => localStorage.setItem('sb-example-auth-token', '{}'));
    await np.reload();
    await np.waitForSelector('dialog.nudge[data-nudge="push"][open]', { timeout: 15000 });
    const pushDlg = await np.evaluate(() => ({ title: document.getElementById('nudge-title').textContent, buttons: [...document.querySelectorAll('dialog.nudge button')].map((b) => b.textContent), focused: document.activeElement?.textContent }));
    if (pushDlg.title !== "Don't lose your streak" || pushDlg.buttons.join() !== 'Not now,Turn on reminders' || pushDlg.focused !== 'Turn on reminders') throw new Error(`reminders offer: ${JSON.stringify(pushDlg)}`);
    if (await np.evaluate(() => sessionStorage.getItem('lfb:nudge-signin'))) throw new Error('the after-sign-in flag must be used once');
    if (shotsDir) await np.waitForTimeout(400), await np.screenshot({ path: `${shotsDir}/42-offer-push.png` });
    // Not now, then the banner on the Problems page is the other way in.
    await np.click('dialog.nudge button:has-text("Not now")');
    await np.waitForSelector('.nudge-banner[data-nudge="push"]');
    if (shotsDir) await np.screenshot({ path: `${shotsDir}/42-banner-push.png` });
    await np.click('.nudge-banner .nudge-action');
    await np.waitForSelector('.toast:has-text("Reminders on")');
    await np.waitForFunction(() => !document.querySelector('.nudge-banner'));
    if (!pushCalls.includes('/subscribe') || !pushCalls.includes('/test')) throw new Error(`turning reminders on must subscribe and send a test: ${pushCalls}`);
    // On, nothing is offered any more: not after a solve, not on the Problems page.
    await solve('smallest-base-segment');
    await np.waitForTimeout(2200);
    if (await np.locator('dialog.nudge').count()) throw new Error('reminders offered although they are on');

    // A phone: the offer is a full-width card, its main action first; the banner fits the screen.
    await np.evaluate(() => (localStorage.removeItem('__e2eSubscription'), localStorage.removeItem('lfb:nudges:v1')));
    await np.setViewportSize({ width: 390, height: 844 });
    await np.goto(`${BASE}#/`);
    await np.waitForSelector('.nudge-banner[data-nudge="push"]');
    const phone = await np.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, banner: document.querySelector('.nudge-banner').getBoundingClientRect().right <= innerWidth }));
    if (phone.over > 0 || !phone.banner) throw new Error(`banner at 390: ${JSON.stringify(phone)}`);
    if (shotsDir) await np.waitForTimeout(3600), await np.screenshot({ path: `${shotsDir}/390-banner-push.png` }); // after the page cross-fade and the toasts
    // The X hides it for a week.
    await np.click('.nudge-hide');
    await np.waitForFunction(() => !document.querySelector('.nudge-banner'));
    await np.reload();
    await np.waitForSelector('.problem-table tbody tr a.problem-link');
    await np.waitForTimeout(800);
    if (await np.locator('.nudge-banner').count()) throw new Error('a hidden banner came back');
    // The phone workspace hides the editor behind its Code tab: solve at laptop width, then look at
    // the offer at phone width (the layout follows the width live).
    await np.setViewportSize({ width: 1440, height: 900 });
    await solve('bracket-check');
    await np.setViewportSize({ width: 390, height: 844 });
    await np.waitForSelector('dialog.nudge[data-nudge="push"][open]', { timeout: 5000 });
    const stacked = await np.evaluate(() => [...document.querySelectorAll('dialog.nudge button')].map((b) => Math.round(b.getBoundingClientRect().top)));
    if (!(stacked[1] < stacked[0])) throw new Error(`on a phone the main action comes first: ${stacked}`);
    if (shotsDir) await np.waitForTimeout(400), await np.screenshot({ path: `${shotsDir}/390-offer-push.png` });
    await np.click('dialog.nudge button:has-text("Not now")');
    await np.waitForSelector('dialog.nudge', { state: 'detached' });

    // The daily quiz results bring a player back: when the next quiz opens, and for a signed-in
    // player without reminders a one-tap "Remind me tomorrow" in place of the push dialog.
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
    await np.route('https://example.supabase.co/functions/v1/daily-quiz/**', (r) => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const day = new URL(r.request().url()).searchParams.get('day') ?? JSON.parse(r.request().postData() ?? '{}').day ?? '';
      const board = { day, week: { start: day, end: day }, players: 1, daily: [{ rank: 1, name: 'Grace', correct: 3, total: 5, ms: 30000, you: true }], weekly: [], me: { name: 'Grace', played: true, streak: 1 } };
      return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify(r.request().url().includes('/submit') ? { recorded: true, board } : board) });
    });
    await np.evaluate(() => (localStorage.removeItem('__e2eSubscription'), localStorage.removeItem('lfb:nudges:v1'), localStorage.removeItem('lfb:quiz:v1'), localStorage.setItem('lfb:quiz-lang', 'en')));
    const subscribesBefore = pushCalls.filter((c) => c === '/subscribe').length;
    await np.goto(`${BASE}#/quiz/daily`);
    await np.waitForSelector('.quiz-option:not(:disabled)');
    for (let i = 0; i < 5; i++) {
      await np.click('.quiz-option:not(:disabled) >> nth=0');
      await np.click('.quiz-next');
    }
    await np.waitForSelector('.quiz-results .quiz-next-in:has-text("Next quiz in")');
    await np.waitForSelector('.quiz-results .quiz-remind-btn:has-text("Remind me tomorrow")');
    await np.waitForTimeout(2200);
    if (await np.locator('dialog.nudge').count()) throw new Error('the push dialog opened over the daily quiz results, which offer reminders in place');
    const remind = await np.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, inCard: Boolean(document.querySelector('.quiz-result-card .quiz-remind-btn')) }));
    if (remind.over > 0 || !remind.inCard) throw new Error(`reminder on the results at 390: ${JSON.stringify(remind)}`);
    if (shotsDir) await np.screenshot({ path: `${shotsDir}/390-quiz-remind.png` });
    await np.click('.quiz-remind-btn');
    await np.waitForSelector('.quiz-remind-on:has-text("Reminders are on. See you tomorrow.")');
    if (pushCalls.filter((c) => c === '/subscribe').length !== subscribesBefore + 1) throw new Error(`Remind me tomorrow must subscribe this device once: ${pushCalls}`);
    // Back on the page with today done, the same card says reminders are on.
    await np.reload();
    await np.waitForSelector('.quiz-result-card .quiz-remind-on');
    await ctx.close();
  });

  await check('Hebrew: a Hebrew device opens the site in Hebrew and right to left; every browse page is Hebrew and only the exam room stays English; the switch to English holds; a ?lang= link chooses; nothing scrolls sideways', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'he-IL' });
    const hp = await ctx.newPage();
    hp.on('console', (m) => m.type() === 'error' && errors.push(`console (Hebrew): ${m.text()}`));
    hp.on('pageerror', (e) => errors.push(`pageerror (Hebrew): ${e.message}`));
    await hp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await hp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
    });
    const look = () =>
      hp.evaluate(() => ({
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        viewDir: document.getElementById('view').getAttribute('dir'),
        viewLang: document.getElementById('view').getAttribute('lang'),
        nav: [...document.querySelectorAll('.app-header .nav a')].map((a) => a.textContent.trim()),
        title: document.getElementById('header-title').textContent,
        h1: document.querySelector('#view h1')?.textContent ?? null,
        toggle: document.getElementById('lang-toggle')?.textContent ?? null,
        over: document.documentElement.scrollWidth - innerWidth,
      }));

    await hp.goto(`${BASE}#/`);
    await hp.waitForSelector('.problem-table tbody tr a.problem-link');
    const home = await look();
    if (home.lang !== 'he' || home.dir !== 'rtl') throw new Error(`a Hebrew device opens in Hebrew: ${JSON.stringify(home)}`);
    if (home.nav.join() !== 'בעיות,מפה,מסלול,חברות,אימונים' || home.title !== 'בעיות' || home.toggle !== 'EN') throw new Error(`Hebrew shell: ${JSON.stringify(home)}`);
    if (home.viewDir !== null || home.h1 !== 'בעיות') throw new Error(`the Problems page is drawn in Hebrew: ${JSON.stringify(home)}`);
    if (home.over > 0) throw new Error(`Hebrew Problems page scrolls sideways by ${home.over}px`);
    // The layout mirrors: the brand sits on the right, the search on the left.
    const sides = await hp.evaluate(() => ({ brand: document.querySelector('.brand').getBoundingClientRect().left, search: document.getElementById('palette-trigger').getBoundingClientRect().left }));
    if (!(sides.brand > sides.search)) throw new Error(`the header does not mirror: ${JSON.stringify(sides)}`);
    if (shotsDir) await hp.waitForTimeout(400), await hp.screenshot({ path: `${shotsDir}/43-he-problems.png` });

    // Stage 3a: the Map is drawn in Hebrew around an LTR canvas (topic/subtopic/problem labels stay English).
    await hp.goto(`${BASE}#/map`);
    await hp.waitForSelector('.map-canvas .district');
    const map = await look();
    const mapState = await hp.evaluate(() => ({
      canvasDir: getComputedStyle(document.querySelector('.map-canvas')).direction,
      crumb: document.querySelector('.map-crumbs li')?.textContent?.trim(),
      brief: document.querySelector('.map-brief')?.textContent ?? '',
      legend: document.querySelector('.map-legend')?.textContent ?? '',
      zoomIn: document.querySelector('.map-controls .map-ctl')?.getAttribute('aria-label'),
    }));
    if (map.viewDir !== null || map.h1 !== 'מפה' || map.title !== 'מפה' || map.over > 0) throw new Error(`Hebrew map page: ${JSON.stringify(map)}`);
    if (mapState.canvasDir !== 'ltr' || mapState.crumb !== 'כל הנושאים' || !/מתוך/.test(mapState.brief) || !/נפתרה/.test(mapState.legend) || mapState.zoomIn !== 'להגדיל') {
      throw new Error(`Hebrew map details: ${JSON.stringify(mapState)}`);
    }
    if (shotsDir) await hp.waitForTimeout(500), await hp.screenshot({ path: `${shotsDir}/45-he-map.png` });
    // Locked topic + problem card + List view in Hebrew.
    await hp.goto(`${BASE}#/map/sliding-window`);
    await hp.waitForSelector('.brief-state.is-locked');
    const locked = await hp.evaluate(() => document.querySelector('.brief-state.is-locked')?.textContent ?? '');
    if (!/נעול/.test(locked) || !/נפתח אחרי/.test(locked)) throw new Error(`Hebrew locked reason: ${locked}`);
    if (shotsDir) await hp.waitForTimeout(500), await hp.screenshot({ path: `${shotsDir}/45-he-map-topic.png` });
    await hp.click('.map-view-toggle button[data-value="list"]');
    await hp.waitForSelector('.map-list-tier');
    const listText = await hp.evaluate(() => document.querySelector('.map-list')?.textContent ?? '');
    if (!/שלב 1/.test(listText) || !/מתוך/.test(listText)) throw new Error(`Hebrew map list: ${listText.slice(0, 120)}`);
    if (shotsDir) await hp.waitForTimeout(300), await hp.screenshot({ path: `${shotsDir}/45-he-map-list.png` });
    await hp.click('.map-view-toggle button[data-value="map"]');
    await hp.waitForSelector('.map-canvas .district');

    // Stage 3b: a guided tour on a Hebrew page is RTL and Hebrew, its card stays on screen.
    await hp.evaluate(() => dispatchEvent(new CustomEvent('tour:open', { detail: 'page' })));
    await hp.waitForSelector('dialog.tour[open] .tour-card');
    await hp.waitForTimeout(320);
    const heTour = await hp.evaluate(() => {
      const c = document.querySelector('dialog.tour .tour-card');
      const r = c.getBoundingClientRect();
      return {
        dir: c.getAttribute('dir'),
        lang: c.getAttribute('lang'),
        eyebrow: c.querySelector('.tour-eyebrow')?.textContent?.trim(),
        title: c.querySelector('.tour-title')?.textContent?.trim(),
        next: c.querySelector('.tour-next')?.textContent?.trim(),
        skip: c.querySelector('.tour-skip')?.textContent?.trim(),
        onScreen: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
      };
    });
    if (heTour.dir !== 'rtl' || heTour.lang !== 'he' || !/מפה · 1 מתוך/.test(heTour.eyebrow ?? '') || heTour.next !== 'הבא' || heTour.skip !== 'לדלג' || !heTour.onScreen) {
      throw new Error(`Hebrew tour at 1440: ${JSON.stringify(heTour)}`);
    }
    if (shotsDir) {
      await hp.screenshot({ path: `${shotsDir}/46-he-tour.png` });
      await hp.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
      await hp.waitForTimeout(150);
      await hp.screenshot({ path: `${shotsDir}/46-he-tour-light.png` });
      await hp.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    }
    await hp.click('dialog.tour .tour-next');
    await hp.waitForFunction(() => document.querySelector('dialog.tour .tour-eyebrow')?.textContent?.includes('2 מתוך'));
    await hp.click('dialog.tour .tour-skip');
    await hp.waitForFunction(() => !document.querySelector('dialog.tour[open]'));

    // Stage 2: these pages are drawn in Hebrew, mirrored, and fit the screen; each has its shot.
    for (const [hash, wait, h1, shotName] of [
      ['#/daily', '.cal-grid, .calendar, .daily-page', 'האתגר היומי', '44-he-daily'],
      ['#/path', '.path-tier', 'מסלול הלמידה', '44-he-path'],
      ['#/companies', '.company-card', 'חברות', '44-he-companies'],
      ['#/companies/google', '.problem-table tbody tr, .company-table tbody tr', null, '44-he-company'],
      ['#/modes', '.mode-card', 'אימונים', '44-he-modes'],
      ['#/interview', '.setup-card', null, '44-he-interview-setup'],
      ['#/battle', '.pick-row', null, '44-he-battle-setup'],
      ['#/quiz', '.quiz-topic', null, '44-he-quiz'],
      ['#/me', '.profile-section-title', null, '44-he-profile'],
      ['#/learn/arrays-hashing', '.guide-pattern', 'Arrays & Hashing', '44-he-guide'],
      ['#/learn/bit-manipulation', '.guide-pattern', 'Bit Manipulation', '44-he-guide-bits'],
      ['#/learn/trees', '.guide-pattern', 'Trees', '44-he-guide-trees'],
      ['#/learn/graphs', '.guide-pattern', 'Graphs', '44-he-guide-graphs'],
      ['#/learn/range-queries', '.guide-pattern', 'Range Queries', '44-he-guide-ranges'],
    ]) {
      await hp.goto(`${BASE}${hash}`);
      await hp.waitForSelector(wait, { timeout: 30000 });
      // Two guides in a row share the wait selector, so the old page can still be on screen: wait
      // for the heading too (a miss falls through to the error below, with what was there).
      if (h1) await hp.waitForFunction((t) => document.querySelector('#view h1')?.textContent.trim() === t, h1, { timeout: 15000 }).catch(() => {});
      const page = await look();
      // A company page's heading is the company's name, in English; the page around it is Hebrew.
      const hebrew = await hp.evaluate(() => /[\u0590-\u05FF]/.test(document.querySelector('#view .page-head, #view header, #view')?.textContent ?? ''));
      if (page.viewDir !== null || page.over > 0 || (h1 && page.h1 !== h1) || !hebrew) throw new Error(`${hash} in Hebrew: ${JSON.stringify(page)}`);
      if (shotsDir) await hp.waitForTimeout(400), await hp.screenshot({ path: `${shotsDir}/${shotName}.png`, fullPage: hash === '#/modes' });
    }

    // A running interview is the exam room: English and left to right, its dialogs too.
    await hp.goto(`${BASE}#/interview`);
    await hp.click('button:has-text("להתחיל את הראיון")');
    await hp.waitForSelector('.session-banner.interview');
    await hp.waitForSelector('.monaco-editor', { timeout: 30000 });
    const session = await hp.evaluate(() => {
      const host = document.querySelector('.session-banner').closest('[dir]');
      return { dir: host?.getAttribute('dir'), lang: host?.getAttribute('lang'), end: [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'End interview') };
    });
    if (session.dir !== 'ltr' || session.lang !== 'en' || !session.end) throw new Error(`a running interview must be English: ${JSON.stringify(session)}`);
    await hp.click('button:has-text("End interview")');
    await hp.waitForSelector('dialog.modal[open]');
    const dlg = await hp.evaluate(() => ({ dir: document.querySelector('dialog.modal').getAttribute('dir'), buttons: [...document.querySelectorAll('dialog.modal button')].map((b) => b.textContent.trim()) }));
    if (dlg.dir !== 'ltr' || dlg.buttons[0] !== 'Cancel') throw new Error(`an exam-room dialog must be English: ${JSON.stringify(dlg)}`);
    await hp.click('dialog.modal button:has-text("End interview")');
    // The report after the session is a page again: Hebrew.
    await hp.waitForSelector('.score-ring');
    if (!(await hp.evaluate(() => /[\u0590-\u05FF]/.test(document.querySelector('#view h1, #view h2')?.textContent ?? '')))) throw new Error('the interview report should be in Hebrew');
    if (shotsDir) await hp.waitForTimeout(400), await hp.screenshot({ path: `${shotsDir}/44-he-interview-report.png` });

    // The exam room: the problem screen (and its tour) stays English and left to right, whatever the site language.
    await hp.goto(`${BASE}#/problem/pair-sum-target`);
    await hp.waitForSelector('.monaco-editor', { timeout: 30000 });
    const exam = await hp.evaluate(() => ({ dir: document.querySelector('.view-workspace')?.getAttribute('dir'), lang: document.querySelector('.view-workspace')?.getAttribute('lang'), submit: document.querySelector('button[data-action="submit"]')?.textContent.trim(), over: document.documentElement.scrollWidth - innerWidth }));
    if (exam.dir !== 'ltr' || exam.lang !== 'en' || !/Submit/.test(exam.submit ?? '') || exam.over > 0) throw new Error(`the exam room must stay English: ${JSON.stringify(exam)}`);
    await hp.evaluate(() => dispatchEvent(new CustomEvent('tour:open', { detail: 'workspace' })));
    await hp.waitForSelector('dialog.tour[open] .tour-card');
    const examTour = await hp.evaluate(() => ({
      dir: document.querySelector('dialog.tour .tour-card')?.getAttribute('dir'),
      lang: document.querySelector('dialog.tour .tour-card')?.getAttribute('lang'),
      next: document.querySelector('dialog.tour .tour-next')?.textContent?.trim(),
    }));
    if (examTour.dir !== 'ltr' || examTour.lang !== 'en' || examTour.next !== 'Next') throw new Error(`exam-room tour must stay English: ${JSON.stringify(examTour)}`);
    await hp.keyboard.press('Escape');
    await hp.waitForFunction(() => !document.querySelector('dialog.tour[open]'));
    if (shotsDir) await hp.waitForTimeout(400), await hp.screenshot({ path: `${shotsDir}/43-he-problem.png` });

    // A phone: the Hebrew Problems, Map and guided tour fit; the language button moves out of the narrow header.
    await hp.setViewportSize({ width: 390, height: 844 });
    await hp.goto(`${BASE}#/`);
    await hp.waitForSelector('.problem-table tbody tr a.problem-link, .problem-list a.problem-link');
    const phone = await look();
    if (phone.over > 0) throw new Error(`Hebrew Problems page at 390 scrolls sideways by ${phone.over}px`);
    if (shotsDir) await hp.waitForTimeout(400), await hp.screenshot({ path: `${shotsDir}/390-he-problems.png` });
    await hp.evaluate(() => dispatchEvent(new CustomEvent('tour:open', { detail: 'page' })));
    await hp.waitForSelector('dialog.tour[open] .tour-card');
    await hp.waitForTimeout(320);
    const phoneTour = await hp.evaluate(() => {
      const c = document.querySelector('dialog.tour .tour-card');
      const r = c.getBoundingClientRect();
      return {
        dir: c.getAttribute('dir'),
        lang: c.getAttribute('lang'),
        mode: c.dataset.mode,
        onScreen: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
        over: document.documentElement.scrollWidth - innerWidth,
      };
    });
    if (phoneTour.dir !== 'rtl' || phoneTour.lang !== 'he' || phoneTour.mode !== 'sheet' || !phoneTour.onScreen || phoneTour.over > 0) {
      throw new Error(`Hebrew tour at 390: ${JSON.stringify(phoneTour)}`);
    }
    if (shotsDir) {
      await hp.screenshot({ path: `${shotsDir}/390-he-tour.png` });
      await hp.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
      await hp.waitForTimeout(150);
      await hp.screenshot({ path: `${shotsDir}/390-he-tour-light.png` });
      await hp.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    }
    await hp.click('dialog.tour .tour-skip');
    await hp.waitForFunction(() => !document.querySelector('dialog.tour[open]'));

    await hp.goto(`${BASE}#/map`);
    await hp.waitForSelector('.map-canvas .district');
    const phoneMap = await look();
    if (phoneMap.over > 0) throw new Error(`Hebrew Map page at 390 scrolls sideways by ${phoneMap.over}px`);
    if (shotsDir) {
      await hp.waitForTimeout(500);
      await hp.screenshot({ path: `${shotsDir}/390-he-map.png`, fullPage: true });
      await hp.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
      await hp.waitForTimeout(200);
      await hp.screenshot({ path: `${shotsDir}/390-he-map-light.png`, fullPage: true });
      await hp.setViewportSize({ width: 1440, height: 900 });
      await hp.waitForTimeout(400);
      await hp.screenshot({ path: `${shotsDir}/45-he-map-light.png` });
      await hp.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    } else {
      await hp.setViewportSize({ width: 1440, height: 900 });
    }
    await hp.goto(`${BASE}#/`);
    await hp.waitForSelector('.problem-table tbody tr a.problem-link');

    // The switch: to English, saved, and it holds across a reload.
    await hp.click('#lang-toggle');
    await hp.waitForFunction(() => document.documentElement.lang === 'en' && document.getElementById('lang-toggle')?.textContent === 'עב');
    await hp.waitForSelector('.problem-table tbody tr a.problem-link');
    await hp.reload();
    await hp.waitForSelector('.problem-table tbody tr a.problem-link');
    const back = await look();
    if (back.dir !== 'ltr' || back.nav[0] !== 'Problems' || (await hp.evaluate(() => localStorage.getItem('lfb:site-lang'))) !== 'en') throw new Error(`the switch to English: ${JSON.stringify(back)}`);

    // The privacy policy is an English text: English and left to right even for a Hebrew choice.
    await hp.evaluate(() => localStorage.setItem('lfb:site-lang', 'he'));
    await hp.goto(`${BASE}privacy.html`);
    await hp.waitForSelector('article.legal h1');
    const legal = await hp.evaluate(() => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, toggle: Boolean(document.getElementById('lang-toggle')) }));
    if (legal.dir !== 'ltr' || legal.lang !== 'en' || legal.toggle) throw new Error(`privacy page: ${JSON.stringify(legal)}`);

    // A link can choose the language: ?lang=en opens English on a Hebrew device with a Hebrew choice,
    // saves it, and leaves the address clean with the route intact; a language we do not have is ignored.
    await hp.goto(`${BASE}?lang=en#/quiz`);
    await hp.waitForSelector('.quiz-daily');
    const linked = await hp.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, search: location.search, hash: location.hash, saved: localStorage.getItem('lfb:site-lang') }));
    if (linked.lang !== 'en' || linked.dir !== 'ltr' || linked.search !== '' || linked.hash !== '#/quiz' || linked.saved !== 'en') throw new Error(`?lang=en: ${JSON.stringify(linked)}`);
    await hp.goto(`${BASE}?lang=fr#/quiz`);
    await hp.waitForSelector('.quiz-daily');
    const odd = await hp.evaluate(() => ({ lang: document.documentElement.lang, search: location.search, saved: localStorage.getItem('lfb:site-lang') }));
    if (odd.lang !== 'en' || odd.search !== '' || odd.saved !== 'en') throw new Error(`?lang=fr should be ignored: ${JSON.stringify(odd)}`);
    await ctx.close();
  });

  await check('theme quips: going light teases with Back to dark, going dark approves, code themes get their own line, nothing inside a session', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const qp = await ctx.newPage();
    qp.on('console', (m) => m.type() === 'error' && errors.push(`console (quips): ${m.text()}`));
    qp.on('pageerror', (e) => errors.push(`pageerror (quips): ${e.message}`));
    await qp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await qp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
    });
    const toasts = () => qp.evaluate(() => [...document.querySelectorAll('.toast:not(.leaving)')].map((t) => ({ text: t.querySelector('.toast-text')?.textContent, action: t.querySelector('.toast-action')?.textContent ?? null })));
    const lastToast = async () => (await toasts()).at(-1);
    await qp.goto(`${BASE}#/path`);
    await qp.waitForSelector('.path-tier');
    // The quips load after the first page, like the bell.
    await qp.waitForFunction(() => performance.getEntriesByType('resource').some((r) => r.name.includes('/ui/theme-quips.js')));

    // Dark to light: a tease from the approved three, with the way back.
    await qp.click('#theme-toggle');
    await qp.waitForSelector('.toast .toast-action');
    const light = await lastToast();
    if (!THEME_QUIPS.toLight.includes(light.text) || light.action !== 'Back to dark') throw new Error(`light quip: ${JSON.stringify(light)}`);
    if ((await qp.evaluate(() => document.documentElement.dataset.theme)) !== 'light') throw new Error('the switch must happen at once, the quip never blocks it');
    if (shotsDir) await qp.waitForTimeout(400), await qp.screenshot({ path: `${shotsDir}/41-quip-light.png` }); // after the toast's entrance

    // Back to dark: the theme returns and no second line follows.
    const before = (await toasts()).length;
    await qp.click('.toast-action');
    await qp.waitForFunction(() => document.documentElement.dataset.theme === 'dark' && localStorage.getItem('lfb:theme') === 'dark');
    await qp.waitForTimeout(400);
    if ((await toasts()).length >= before) throw new Error(`Back to dark added a toast: ${JSON.stringify(await toasts())}`);

    // Light again, then the header switch to dark: an approving line, no button. Never the same line twice in a row.
    await qp.click('#theme-toggle');
    await qp.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    const second = await lastToast();
    if (second.text === light.text) throw new Error('the same tease came twice in a row');
    await qp.click('#theme-toggle');
    await qp.waitForFunction((lines) => lines.includes([...document.querySelectorAll('.toast:not(.leaving) .toast-text')].at(-1)?.textContent), THEME_QUIPS.toDark);
    if ((await lastToast()).action !== null) throw new Error('going dark offers no way back');
    if ((await toasts()).length !== 1) throw new Error(`quips pile up instead of replacing each other: ${JSON.stringify(await toasts())}`);
    if (shotsDir) await qp.waitForTimeout(400), await qp.screenshot({ path: `${shotsDir}/41-quip-dark.png` }); // after the toast's entrance

    // A code theme from the palette: its own line (the pink theme honours the women who built the field).
    await qp.click('#palette-trigger');
    await qp.waitForSelector('dialog.palette[open] .palette-input');
    await qp.keyboard.type('code theme shuvat');
    await qp.waitForFunction(() => /Shuvat Light Pink/.test(document.querySelector('.palette-item[aria-selected="true"] .palette-label')?.textContent ?? ''));
    await qp.keyboard.press('Enter');
    await qp.waitForFunction((lines) => lines.includes([...document.querySelectorAll('.toast:not(.leaving) .toast-text')].at(-1)?.textContent), THEME_QUIPS.code['shuvat-light-pink']);
    if (shotsDir) await qp.waitForTimeout(400), await qp.screenshot({ path: `${shotsDir}/41-quip-pink.png` }); // after the toast's entrance

    // Inside an interview: a theme change says nothing.
    await qp.goto(`${BASE}#/interview`);
    await qp.click('button:has-text("Start interview")');
    await qp.waitForSelector('.session-banner.interview');
    await qp.waitForSelector('.toast', { state: 'detached', timeout: 10000 });
    await qp.evaluate(() => window.lfbTheme.set('light'));
    await qp.waitForTimeout(500);
    if ((await toasts()).length) throw new Error(`a quip inside an interview: ${JSON.stringify(await toasts())}`);
    await qp.evaluate(() => window.lfbTheme.set('dark'));
    await ctx.close();
  });

  await check('guided tours: every page explains itself once, the first one with a welcome; replays from the footer, the palette and How it works; the mentor on first open', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const t = await ctx.newPage();
    t.on('console', (m) => m.type() === 'error' && errors.push(`console (tours): ${m.text()}`));
    t.on('pageerror', (e) => errors.push(`pageerror (tours): ${e.message}`));
    await t.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
      window.LFB_SUPABASE_ANON_KEY = '';
    });
    const open = (id) => t.waitForSelector(`dialog.tour[open][data-tour-id="${id}"]`, { timeout: 9000 });
    const gone = () => t.waitForSelector('dialog.tour', { state: 'detached', timeout: 5000 });
    const eyebrow = () => t.textContent('.tour-eyebrow');
    // The card is on screen and the spotlight sits on the step's target, the card beside it.
    const geometry = () =>
      t.evaluate(() => {
        const c = document.querySelector('.tour-card').getBoundingClientRect();
        const centred = document.querySelector('dialog.tour').classList.contains('is-center');
        const spot = document.querySelector('.tour-spot').getBoundingClientRect();
        const apart = !centred && spot.width > 0 && !(c.left < spot.right && spot.left < c.right && c.top < spot.bottom && spot.top < c.bottom);
        // A target nearly as tall as the screen (the whole map, a long list) leaves no room beside it.
        const tall = spot.height > innerHeight - c.height - 44;
        return { onScreen: c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight, centred, clear: centred || apart || tall, focus: document.activeElement?.textContent };
      });

    await t.goto(`${BASE}#/`);
    await open('problems');
    if (!/Problems · 1 of 5/.test(await eyebrow())) throw new Error(`the first tour should open with the welcome: ${await eyebrow()}`);
    const welcome = await geometry();
    if (!welcome.onScreen || !welcome.centred || welcome.focus !== 'Next') throw new Error(`welcome step: ${JSON.stringify(welcome)}`);
    await t.keyboard.press('ArrowRight');
    await t.waitForFunction(() => /2 of 5/.test(document.querySelector('.tour-eyebrow')?.textContent ?? ''));
    await t.waitForTimeout(350);
    const daily = await geometry();
    if (!daily.onScreen || daily.centred || !daily.clear) throw new Error(`daily step: ${JSON.stringify(daily)}`);
    await t.keyboard.press('Escape');
    await gone();
    const seen = await t.evaluate(() => JSON.parse(localStorage.getItem('lfb:tours:v1') ?? '{}'));
    if (!seen.problems || !seen.welcome) throw new Error(`Escape did not mark the tour and the welcome seen: ${JSON.stringify(seen)}`);
    await t.reload();
    await t.waitForSelector('.problem-table tbody tr a.problem-link');
    await t.waitForTimeout(900);
    if (await t.locator('dialog.tour').count()) throw new Error('the Problems guide opened again after it was seen');
    // Replays: the footer, then the palette; no welcome the second time.
    await t.click('.site-links-tour');
    await open('problems');
    if (!/Problems · 1 of 4/.test(await eyebrow())) throw new Error(`replay: ${await eyebrow()}`);
    for (let i = 0; i < 4; i++) await t.click('.tour-next');
    await gone();
    await t.keyboard.press('Control+k');
    await t.waitForSelector('dialog.palette[open]');
    await t.keyboard.type('guide for this page');
    await t.keyboard.press('Enter');
    await open('problems');
    await t.keyboard.press('Escape');
    await gone();

    // Every other page opens its own guide on the first visit, and every step finds its target.
    for (const [hash, id] of [['#/map', 'map'], ['#/path', 'path'], ['#/daily', 'daily'], ['#/companies', 'companies'], ['#/companies/wix', 'company'], ['#/modes', 'modes'], ['#/battle', 'battle'], ['#/quiz', 'quiz']]) {
      await t.goto(`${BASE}${hash}`);
      await open(id);
      for (;;) {
        await t.waitForTimeout(300);
        const g = await geometry();
        if (!g.onScreen || g.centred || !g.clear) throw new Error(`${id} step ${await eyebrow()}: ${JSON.stringify(g)}`);
        const last = (await t.textContent('.tour-next')) === 'Done';
        await t.click('.tour-next');
        if (last) break;
      }
      await gone();
    }

    // Interview: its guide, then "How it works" replays it.
    await t.goto(`${BASE}#/interview`);
    await open('interview');
    await t.keyboard.press('Escape');
    await gone();
    await t.reload();
    await t.waitForSelector('[data-tour="oa-format"]');
    await t.waitForTimeout(900);
    if (await t.locator('dialog.tour').count()) throw new Error('the interview guide opened again after it was seen');
    await t.click('.tour-replay');
    await open('interview');
    await t.keyboard.press('Escape');
    await gone();

    // A problem: the workspace guide; then the mentor's on the first open of the panel only.
    await t.goto(`${BASE}#/problem/pair-sum-target`);
    await t.waitForSelector('.monaco-editor', { timeout: 30000 });
    await open('workspace');
    if (!/Problem · 1 of 4/.test(await eyebrow())) throw new Error(`workspace guide: ${await eyebrow()}`);
    await t.keyboard.press('Escape');
    await gone();
    await t.click('button[data-action="mentor"]');
    await open('mentor');
    if (!/Mentor · 1 of 2/.test(await eyebrow())) throw new Error(`mentor guide: ${await eyebrow()}`);
    await t.keyboard.press('Escape');
    await gone();
    await t.click('button[data-action="mentor"]');
    await t.click('button[data-action="mentor"]');
    await t.waitForTimeout(700);
    if (await t.locator('dialog.tour').count()) throw new Error('the mentor guide opened again after it was seen');
    await t.click('button[aria-label="How the mentor works"]');
    await open('mentor');
    await t.keyboard.press('Escape');
    await gone();
    await ctx.close();
  });

  await check('guided tours at 390: the card is a sheet on screen, clear of what it explains, with 44 px buttons', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const t = await ctx.newPage();
    t.on('console', (m) => m.type() === 'error' && errors.push(`console (tours 390): ${m.text()}`));
    t.on('pageerror', (e) => errors.push(`pageerror (tours 390): ${e.message}`));
    await t.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
    });
    await t.goto(`${BASE}#/map`);
    await t.waitForSelector('dialog.tour[open][data-tour-id="map"]', { timeout: 9000 });
    for (;;) {
      await t.waitForTimeout(350);
      const m = await t.evaluate(() => {
        const c = document.querySelector('.tour-card').getBoundingClientRect();
        const centred = document.querySelector('dialog.tour').classList.contains('is-center');
        const spot = document.querySelector('.tour-spot').getBoundingClientRect();
        const buttons = [...document.querySelectorAll('.tour-card button')].filter((b) => !b.hidden).map((b) => Math.round(b.getBoundingClientRect().height));
        const overlap = !centred && c.left < spot.right && spot.left < c.right && c.top < spot.bottom && spot.top < c.bottom;
        return { step: document.querySelector('.tour-eyebrow').textContent, left: c.left, right: c.right, top: c.top, bottom: c.bottom, overlap, spotH: spot.height, buttons, sw: document.documentElement.scrollWidth, last: document.querySelector('.tour-next').textContent === 'Done' };
      });
      // A target taller than the screen leaves no room beside it; only then may the sheet overlap it.
      if (m.left < 0 || m.right > 390 || m.top < 0 || m.bottom > 844 || (m.overlap && m.spotH < 600) || m.sw > 390) throw new Error(`390 tour card: ${JSON.stringify(m)}`);
      if (m.buttons.some((hgt) => hgt < 44)) throw new Error(`tour buttons under 44 px: ${m.buttons}`);
      await t.tap('.tour-next');
      if (m.last) break;
    }
    await ctx.close();
  });

  await check('clarity and motion: status reads green, coral, grey; the nav highlight follows the page; cards light under the mouse', async () => {
    await page.goto(`${BASE}#/map`);
    await page.waitForSelector('.map-legend .hexmark.solved');
    const colours = await page.evaluate(() => {
      const bg = (sel) => getComputedStyle(document.querySelector(sel)).backgroundColor;
      return { solved: bg('.map-legend .hexmark.solved'), tried: bg('.map-legend .hexmark.attempted'), fresh: bg('.map-legend .hexmark:not(.solved):not(.attempted):not(.assisted):not(.next)') };
    });
    if (colours.solved !== 'rgb(95, 201, 143)' || colours.tried !== 'rgb(217, 99, 79)' || colours.fresh !== 'rgb(45, 42, 36)') throw new Error(`status colours: ${JSON.stringify(colours)}`);
    // One glider in the header nav sits on the active page and moves with it.
    const at = () =>
      page.evaluate(() => {
        const g = document.querySelector('.nav > .glider').getBoundingClientRect();
        const a = document.querySelector('.nav a[aria-current="page"]').getBoundingClientRect();
        return Math.abs(g.left - a.left) < 2 && Math.abs(g.width - a.width) < 2;
      });
    await page.waitForFunction(() => document.querySelector('.nav')?.classList.contains('glider-ready'));
    await page.waitForTimeout(350);
    if (!(await at())) throw new Error('the nav glider is not on Map');
    await page.click('.nav [data-nav="companies"]');
    await page.waitForSelector('.company-card');
    await settled();
    await page.waitForTimeout(350);
    if (!(await at())) throw new Error('the nav glider did not follow to Companies');
    // The spotlight: the card under the mouse lights from the pointer's position.
    const card = await page.locator('.company-card').first().boundingBox();
    await page.mouse.move(card.x + 20, card.y + 12);
    await page.mouse.move(card.x + 40, card.y + 20, { steps: 3 });
    await page.waitForFunction(() => document.querySelector('.company-card.is-spot')?.style.getPropertyValue('--mx'));
  });

  await check('moments: Path draws the route green up to your tier, and a tier reaching 100% bursts once, never on a first look', async () => {
    const path = JSON.parse(await readFile(new URL('../src/js/data/essential-path.json', import.meta.url), 'utf8'));
    const ids = path[0].topics.flatMap((t) => t.problems.map((p) => p.id));
    const problems = Object.fromEntries(ids.map((id) => [id, { status: 'solved', submissions: 1, accepted: 1, revealed: false }]));
    const progress = JSON.stringify({ version: 1, problems, activeDays: [], totals: { submissions: ids.length, accepted: ids.length }, drafts: {} });
    for (const [memory, expected] of [[JSON.stringify({ path: [] }), 1], [null, 0]]) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const pg = await ctx.newPage();
      pg.on('console', (m) => m.type() === 'error' && errors.push(`console (moments): ${m.text()}`));
      pg.on('pageerror', (e) => errors.push(`pageerror (moments): ${e.message}`));
      await pg.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
      await pg.addInitScript(([progress, memory]) => {
        window.LFB_SUPABASE_URL = '';
        if (sessionStorage.getItem('moments-seeded')) return;
        sessionStorage.setItem('moments-seeded', '1');
        localStorage.setItem('lfb:progress:v1', progress);
        if (memory) localStorage.setItem('lfb:celebrated:v1', memory);
      }, [progress, memory]);
      await pg.addInitScript(() => {
        window.__bursts = 0;
        new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.classList?.contains('burst') && window.__bursts++))).observe(document, { childList: true, subtree: true });
      });
      await pg.goto(`${BASE}#/path`);
      await pg.waitForSelector('.path-tier.is-before');
      await pg.waitForTimeout(600);
      const r = await pg.evaluate(() => ({
        before: [...document.querySelectorAll('.path-tier')].map((t) => t.classList.contains('is-before')),
        line: getComputedStyle(document.querySelector('.path-tier.is-before'), '::after').backgroundColor,
        bursts: window.__bursts,
      }));
      if (!r.before[0] || r.before.slice(1).some(Boolean)) throw new Error(`route line should run through tier 1 only: ${JSON.stringify(r.before)}`);
      if (!r.line || r.line === 'rgba(0, 0, 0, 0)') throw new Error('the route segment through tier 1 is not drawn');
      if (r.bursts !== expected) throw new Error(`expected ${expected} burst (memory ${memory ?? 'none'}), got ${r.bursts}`);
      await pg.reload();
      await pg.waitForSelector('.path-tier.is-before');
      await pg.waitForTimeout(600);
      const again = await pg.evaluate(() => window.__bursts);
      if (again !== 0) throw new Error(`a completion burst again on reload (${again})`);
      await ctx.close();
    }
  });

  await check('reduced motion: every route renders with animations effectively off and nothing left hidden', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const rm = await ctx.newPage();
    rm.on('console', (m) => m.type() === 'error' && errors.push(`console (reduced motion): ${m.text()}`));
    rm.on('pageerror', (e) => errors.push(`pageerror (reduced motion): ${e.message}`));
    await rm.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await rm.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
    });
    for (const [hash, sel] of [['#/', '.problem-table tbody tr'], ['#/map', '.map-svg .district'], ['#/daily', '.cal-day'], ['#/path', '.path-row'], ['#/companies', '.company-card'], ['#/modes', '.mode-card'], ['#/about', '#builder'], ['#/problem/pair-sum-target', '.monaco-editor']]) {
      await rm.goto(`${BASE}${hash}`);
      await rm.waitForSelector(sel, { timeout: 30000 });
      const r = await rm.evaluate(() => {
        const running = document.getAnimations().filter((a) => a.playState === 'running' && Number(a.effect?.getComputedTiming().duration) > 2);
        // Monaco's own hover-only parts (fold markers, idle scrollbars) are transparent by design.
        const faded = [...document.querySelectorAll('#view *')].filter((el) => el.getClientRects().length && Number(getComputedStyle(el).opacity) < 0.05 && !el.closest('[hidden], .monaco-editor')).length;
        return { running: running.map((a) => a.animationName ?? a.constructor.name), faded };
      });
      if (r.running.length || r.faded) throw new Error(`${hash} under reduced motion: ${JSON.stringify(r)}`);
      // A fresh context is a guest: the guest home shows, already settled, with no entrance.
      if (hash === '#/' && !(await rm.locator('.guest-home:not(.is-entering) .judge-cell').count())) throw new Error('guest home missing or entering under reduced motion');
      if (hash === '#/about') {
        const mq = await rm.evaluate(() => {
          const tracks = [...document.querySelectorAll('.about-marquee-track')];
          const visibleClones = [...document.querySelectorAll('.about-marquee-track > [aria-hidden="true"]')].filter(
            (el) => getComputedStyle(el).display !== 'none',
          ).length;
          const wrapped = tracks.length === 2 && tracks.every((t) => getComputedStyle(t).flexWrap === 'wrap');
          return { wrapped, visibleClones };
        });
        if (!mq.wrapped || mq.visibleClones !== 0) throw new Error(`#/about marquee not static under reduced motion: ${JSON.stringify(mq)}`);
        if (shotsDir) await rm.screenshot({ path: `${shotsDir}/about-1440-reduced.png`, fullPage: true });
      }
    }
    await ctx.close();
  });

  await check('share buttons: a problem, a company, a map place, the learning path, the daily, the quiz, the daily quiz and its leaderboard each copy their own text and link', async () => {
    const cases = [
      // Links go to each thing's preview page on the public site (built on deploy), which forwards to it.
      ['#/problem/pair-sum-target', '.problem-title-row .share-btn', /^Can you solve Pair Sum Target\? An Easy one, judged on 15 tests right in the browser\.$/, '/s/problem/pair-sum-target.html'],
      ['#/companies/google', '.company-head .share-btn', /^(Interviewing at Google\? Its \d+ most asked problems|Practising for Google: \d+ of its \d+ most asked)/, '/s/company/google.html'],
      ['#/map/graphs', '.map-brief .brief-title-row .share-btn', /^Graphs, \d+ problems: explore it on the Leet-For-Berger map of interview topics\.$/, '/s/map/graphs.html'],
      ['#/path', '.page-head-actions .share-btn', /learning path/, '/s/path.html'],
      ['#/daily', '.daily-page .page-head .share-btn', /^Daily challenge #\d+: .+\. (Solved\. |Solved, \d+ days in a row\. )?Same problem for everyone today, can you\?$/, '/s/daily.html'],
      ['#/quiz', '.quiz-page > .page-head .share-btn', /^Multiple-choice quizzes on what interviews test/, '/s/quiz.html'],
      ['#/quiz', '.quiz-daily .share-btn', /^Daily quiz #\d+: 5 questions, the same for everyone today\. How many can you get\?$/, '/s/quiz-daily.html'],
      ['#/quiz/board', '.quiz-page > .page-head .share-btn', /^Daily quiz #\d+ leaderboard\. The same 5 questions for everyone, only the first play counts\. Join in\?$/, '/s/quiz-board.html'],
    ];
    for (const [hash, selector, text, link] of cases) {
      await page.goto(`${BASE}${hash}`);
      await page.waitForSelector(selector, { timeout: 15000 }).catch((e) => {
        throw new Error(`${hash}: no ${selector} (${e.message.split('\n')[0]})`);
      });
      const name = await page.locator(selector).getAttribute('aria-label');
      if (!/^Share /.test(name ?? '')) throw new Error(`${hash}: share button name ${JSON.stringify(name)}`);
      await stubShare();
      await page.click(selector);
      await page.waitForFunction(() => window.__shared);
      const shared = await page.evaluate(() => window.__shared);
      const [line, url] = shared.split('\n');
      if (!text.test(line) || !url?.endsWith(link) || !url.startsWith('https://')) throw new Error(`${hash}: shared ${JSON.stringify(shared)}`);
    }
    await expectText('.toast', /Link copied/);
  });

  await check('about page: entry points, 7 sections, live counts, logos, links, judge preview, satire toggle, and keyboard disclosures', async () => {
    // Entry point 1: shared footer link navigates to #/about and carries aria-current="page" there.
    await page.goto(`${BASE}#/`);
    await page.waitForSelector('footer.site-links a[href="#/about"]', { timeout: 15000 });
    await page.click('footer.site-links a[href="#/about"]');
    await page.waitForSelector('#builder', { timeout: 15000 });
    await settled();
    const footerCurrent = await page.getAttribute('footer.site-links a[href="#/about"]', 'aria-current');
    if (footerCurrent !== 'page') throw new Error(`footer About link aria-current=${JSON.stringify(footerCurrent)}`);

    // Entry point 2: command palette (Ctrl+K) matches About for both "about" and Hebrew "אודות".
    await page.keyboard.press('Control+k');
    await page.waitForSelector('dialog.palette[open] .palette-input');
    for (const q of ['about', 'אודות']) {
      await page.fill('dialog.palette .palette-input', q);
      await page.waitForFunction(
        () => [...document.querySelectorAll('.palette-item .palette-label')].some((el) => el.textContent?.trim() === 'About'),
        null,
        { timeout: 5000 },
      );
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('dialog.palette[open]'));

    // Derive live catalog counts and the visitor's solved count directly from the app.
    const live = await page.evaluate(async () => {
      const [{ availableEntries }, { TOPICS }, { loadSets }, { loadPath }, { stats }] = await Promise.all([
        import('./src/js/problems/index.js'),
        import('./src/js/data/taxonomy.js'),
        import('./src/js/data/company-loader.js'),
        import('./src/js/data/path-loader.js'),
        import('./src/js/state/progress.js'),
      ]);
      const [sets, path] = await Promise.all([loadSets(), loadPath()]);
      const pathCount = path.reduce((sum, tier) => sum + tier.topics.reduce((s, t) => s + t.problems.length, 0), 0);
      const saved = JSON.parse(localStorage.getItem('lfb:progress:v1') || '{"problems":{}}');
      return {
        problems: availableEntries().length,
        topics: TOPICS.length,
        companies: sets.companies.length,
        path: pathCount,
        solved: stats(saved).solved,
      };
    });
    const enCopy = aboutContent('en', live);
    const plainExpected = [String(live.problems), '8', '15', String(live.topics), String(live.companies), '$0'];
    const corpExpected = ['1', '$0', '0', '360°', '100%', '0'];

    // Sections in ABOUT_SECTIONS order, plain Fast Facts, trademark footer note, logos, external links, and 1440 px type hierarchy.
    await page.waitForFunction(() => {
      const imgs = [...document.querySelectorAll('.about-investor-plate img')];
      return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0);
    }, null, { timeout: 10000 });
    const audit = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('.about-page > section[id]')].map((s) => s.id);
      const facts = [...document.querySelectorAll('#about-facts-grid .about-fact-val')].map((el) => el.dataset.final ?? el.textContent);
      const tm = document.querySelector('footer.site-links .site-links-note')?.textContent?.trim() ?? '';
      const imgs = [...document.querySelectorAll('.about-investor-plate img')];
      const badImgs = imgs.filter((img) => img.naturalWidth <= 0).map((img) => img.src);
      const claudeTile = [...document.querySelectorAll('.about-investor-tile:not([aria-hidden="true"])')].find(
        (t) => t.querySelector('.about-investor-name')?.textContent?.trim() === 'Claude Code & Antigravity',
      );
      const claudeMarks = claudeTile ? claudeTile.querySelectorAll('.about-investor-plate img').length : 0;
      const extLinks = [...document.querySelectorAll('.about-close-row[target="_blank"], .about-builder-name, .about-builder-links a')].map((a) => ({
        href: a.getAttribute('href'),
        target: a.getAttribute('target'),
        rel: a.getAttribute('rel'),
        label: a.getAttribute('aria-label') ?? '',
      }));
      const h1Size = parseFloat(getComputedStyle(document.querySelector('#about-hero-title')).fontSize);
      const h2Max = Math.max(...[...document.querySelectorAll('.about-h2')].map((el) => parseFloat(getComputedStyle(el).fontSize)));
      const progress = document.querySelector('.about-progress')?.textContent?.trim() ?? '';
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      return { ids, facts, tm, imgCount: imgs.length, badImgs, claudeMarks, extLinks, h1Size, h2Max, progress, overflow };
    });
    if (JSON.stringify(audit.ids) !== JSON.stringify([...ABOUT_SECTIONS])) throw new Error(`section order: ${JSON.stringify(audit.ids)}`);
    if (JSON.stringify(audit.facts) !== JSON.stringify(plainExpected)) throw new Error(`plain facts: ${JSON.stringify(audit.facts)} vs ${JSON.stringify(plainExpected)}`);
    if (audit.tm !== enCopy.backing.investors.trademark) throw new Error(`trademark note mismatch: ${JSON.stringify(audit.tm)}`);
    if (audit.badImgs.length || audit.claudeMarks !== 2) throw new Error(`investor marks: ${JSON.stringify({ badImgs: audit.badImgs, claudeMarks: audit.claudeMarks })}`);
    if (audit.extLinks.length !== 5 || audit.extLinks.some((l) => l.target !== '_blank' || l.rel !== 'noopener noreferrer' || !/opens in a new tab/i.test(l.label))) {
      throw new Error(`external link attrs: ${JSON.stringify(audit.extLinks)}`);
    }
    if (!(audit.h1Size > audit.h2Max)) throw new Error(`1440px hierarchy inverted: h1=${audit.h1Size} <= h2=${audit.h2Max}`);
    if (audit.overflow > 0) throw new Error(`1440px EN dark overflow: ${audit.overflow}`);
    if (audit.progress !== heroProgressLine(live.solved, 'en')) {
      throw new Error(`progress line ${JSON.stringify(audit.progress)} !== ${JSON.stringify(heroProgressLine(live.solved, 'en'))}`);
    }
    if (shotsDir) {
      await page.waitForTimeout(1300);
      await page.screenshot({ path: `${shotsDir}/about-1440-en-dark.png`, fullPage: true });
    }

    // Judge animation: Play the verdict lights all 15 hexes, finishes on Accepted · 15 / 15, button reads Play again.
    await page.click('.about-play-btn');
    await page.waitForSelector('.about-verdict.is-ok', { timeout: 6000 });
    const judge = await page.evaluate(() => ({
      verdict: document.querySelector('.about-verdict')?.textContent?.trim(),
      passed: document.querySelectorAll('.about-hexes .about-hx.is-pass').length,
      btn: document.querySelector('.about-play-btn')?.textContent?.trim(),
    }));
    if (judge.verdict !== enCopy.hero.widget.verdict || judge.passed !== 15 || judge.btn !== enCopy.hero.widget.replay) {
      throw new Error(`judge animation: ${JSON.stringify(judge)}`);
    }

    // Satire toggle from both segmented controls: Enterprise 360° flips facts & syncs aria-pressed; Plain talk restores live counts.
    const readToggleState = () =>
      page.evaluate(() => ({
        facts: [...document.querySelectorAll('#about-facts-grid .about-fact-val')].map((el) => el.textContent),
        factsCorp: document.querySelector('#facts .segmented-btn[data-value="corporate"]')?.getAttribute('aria-pressed'),
        factsPlain: document.querySelector('#facts .segmented-btn[data-value="plain"]')?.getAttribute('aria-pressed'),
        prCorp: document.querySelector('#principles .segmented-btn[data-value="corporate"]')?.getAttribute('aria-pressed'),
        prPlain: document.querySelector('#principles .segmented-btn[data-value="plain"]')?.getAttribute('aria-pressed'),
      }));
    await page.click('#principles .segmented-btn[data-value="corporate"]');
    const corpFromPr = await readToggleState();
    if (JSON.stringify(corpFromPr.facts) !== JSON.stringify(corpExpected) || corpFromPr.factsCorp !== 'true' || corpFromPr.prCorp !== 'true' || corpFromPr.factsPlain !== 'false' || corpFromPr.prPlain !== 'false') {
      throw new Error(`corporate toggle from #principles: ${JSON.stringify(corpFromPr)}`);
    }
    if (shotsDir) {
      await page.waitForTimeout(750);
      await page.screenshot({ path: `${shotsDir}/about-1440-en-corporate.png`, fullPage: true });
    }
    await page.click('#facts .segmented-btn[data-value="plain"]');
    const plainFromFacts = await readToggleState();
    if (JSON.stringify(plainFromFacts.facts) !== JSON.stringify(plainExpected) || plainFromFacts.factsPlain !== 'true' || plainFromFacts.prPlain !== 'true') {
      throw new Error(`plain toggle from #facts: ${JSON.stringify(plainFromFacts)}`);
    }
    await page.click('#facts .segmented-btn[data-value="corporate"]');
    const corpFromFacts = await readToggleState();
    if (JSON.stringify(corpFromFacts.facts) !== JSON.stringify(corpExpected) || corpFromFacts.factsCorp !== 'true' || corpFromFacts.prCorp !== 'true') {
      throw new Error(`corporate toggle from #facts: ${JSON.stringify(corpFromFacts)}`);
    }
    await page.click('#principles .segmented-btn[data-value="plain"]');
    const plainFromPr = await readToggleState();
    if (JSON.stringify(plainFromPr.facts) !== JSON.stringify(plainExpected) || plainFromPr.factsPlain !== 'true' || plainFromPr.prPlain !== 'true') {
      throw new Error(`plain toggle from #principles: ${JSON.stringify(plainFromPr)}`);
    }

    // Under the hood: every <details> toggles open and closed with the keyboard (focus summary + Enter).
    const hoodCount = await page.locator('details.about-hood-row').count();
    if (hoodCount !== enCopy.backing.hood.rows.length) throw new Error(`expected ${enCopy.backing.hood.rows.length} hood rows, got ${hoodCount}`);
    for (let i = 0; i < hoodCount; i++) {
      const row = page.locator('details.about-hood-row').nth(i);
      const before = await row.evaluate((d) => d.open);
      await row.locator('summary').focus();
      await page.keyboard.press('Enter');
      const after = await row.evaluate((d) => d.open);
      if (after === before) throw new Error(`hood row ${i} did not toggle on Enter`);
      await page.keyboard.press('Enter');
      const restored = await row.evaluate((d) => d.open);
      if (restored !== before) throw new Error(`hood row ${i} did not restore on second Enter`);
    }
  });

  await check('about page: Hebrew RTL, Dark and Light themes, 390 px phone layout, and type hierarchy', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ap = await ctx.newPage();
    ap.on('console', (m) => m.type() === 'error' && errors.push(`console (about he/themes): ${m.text()}`));
    ap.on('pageerror', (e) => errors.push(`pageerror (about he/themes): ${e.message}`));
    await ap.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await ap.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
      localStorage.setItem('lfb:site-lang', 'he');
      localStorage.setItem('lfb:theme', 'dark');
    });
    await ap.goto(`${BASE}#/about`);
    await ap.waitForSelector('#builder', { timeout: 15000 });
    const heTitle = aboutContent('he', { problems: 0, topics: 0, companies: 0, path: 0 }).hero.title.replaceAll('**', '');

    const checkLayout = (label) =>
      ap.evaluate((tag) => {
        const view = document.getElementById('view');
        const h1 = document.querySelector('#about-hero-title');
        const h1Size = parseFloat(getComputedStyle(h1).fontSize);
        const h2Max = Math.max(...[...document.querySelectorAll('.about-h2')].map((el) => parseFloat(getComputedStyle(el).fontSize)));
        const footer = document.querySelector('footer.site-links');
        const credit = [...document.querySelectorAll('.site-links-credit a')].map((a) => {
          const b = a.getBoundingClientRect();
          return { left: b.left, right: b.right };
        });
        return {
          tag,
          htmlLang: document.documentElement.lang,
          htmlDir: document.documentElement.dir,
          viewLangAttr: view?.getAttribute('lang'),
          viewIsHe: Boolean(view?.matches(':lang(he)')),
          viewDir: view ? getComputedStyle(view).direction : '',
          h1Label: h1?.getAttribute('aria-label'),
          h1Size,
          h2Max,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          hasFooter: Boolean(footer),
          creditInBounds: credit.length === 3 && credit.every((b) => b.left >= -0.5 && b.right <= window.innerWidth + 0.5),
        };
      }, label);

    // 1440 HE Dark
    const heDark = await checkLayout('1440-he-dark');
    if (heDark.htmlLang !== 'he' || heDark.htmlDir !== 'rtl' || heDark.viewLangAttr !== null || !heDark.viewIsHe || heDark.viewDir !== 'rtl' || heDark.h1Label !== heTitle || heDark.overflow > 0 || !(heDark.h1Size > heDark.h2Max)) {
      throw new Error(`HE dark 1440: ${JSON.stringify(heDark)}`);
    }

    // 1440 HE Light
    await ap.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
    await ap.waitForTimeout(shotsDir ? 1300 : 200);
    const heLight = await checkLayout('1440-he-light');
    if (heLight.overflow > 0 || !(heLight.h1Size > heLight.h2Max)) throw new Error(`HE light 1440: ${JSON.stringify(heLight)}`);
    if (shotsDir) await ap.screenshot({ path: `${shotsDir}/about-1440-he-light.png`, fullPage: true });

    // 390 HE Dark
    await ap.setViewportSize({ width: 390, height: 844 });
    await ap.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await ap.waitForTimeout(250);
    const hePhone = await checkLayout('390-he-dark');
    if (hePhone.overflow > 0 || !hePhone.hasFooter || !hePhone.creditInBounds || !(hePhone.h1Size > hePhone.h2Max)) {
      throw new Error(`HE dark 390: ${JSON.stringify(hePhone)}`);
    }
    if (shotsDir) await ap.screenshot({ path: `${shotsDir}/about-390-he-dark.png`, fullPage: true });
    await ctx.close();

    // 390 EN Light (also verifies EN 390 px type hierarchy and zero overflow in Light theme).
    const enCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const enp = await enCtx.newPage();
    enp.on('console', (m) => m.type() === 'error' && errors.push(`console (about en 390 light): ${m.text()}`));
    enp.on('pageerror', (e) => errors.push(`pageerror (about en 390 light): ${e.message}`));
    await enp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await enp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
      localStorage.setItem('lfb:site-lang', 'en');
      localStorage.setItem('lfb:theme', 'light');
    });
    await enp.goto(`${BASE}#/about`);
    await enp.waitForSelector('#builder', { timeout: 15000 });
    await enp.waitForTimeout(shotsDir ? 1400 : 200);
    const enPhone = await enp.evaluate(() => {
      const h1Size = parseFloat(getComputedStyle(document.querySelector('#about-hero-title')).fontSize);
      const h2Max = Math.max(...[...document.querySelectorAll('.about-h2')].map((el) => parseFloat(getComputedStyle(el).fontSize)));
      return {
        h1Size,
        h2Max,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        hasFooter: Boolean(document.querySelector('footer.site-links')),
      };
    });
    if (enPhone.overflow > 0 || !enPhone.hasFooter || !(enPhone.h1Size > enPhone.h2Max)) {
      throw new Error(`EN light 390: ${JSON.stringify(enPhone)}`);
    }
    if (shotsDir) await enp.screenshot({ path: `${shotsDir}/about-390-en-light.png`, fullPage: true });
    await enCtx.close();
  });

  await check('about page: failed catalog fetch shows aboutStatusCopy error and retries in place', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const rp = await ctx.newPage();
    // Ignore only Chromium's own network-error log for our intentional HTTP 500; any other console error fails the suite.
    rp.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(`console (about retry): ${m.text()}`));
    rp.on('pageerror', (e) => errors.push(`pageerror (about retry): ${e.message}`));
    await rp.addInitScript(SEEN_TOURS, ALL_TOURS_SEEN);
    await rp.addInitScript(() => {
      window.LFB_REMOTE_RUNNER_URL = '';
      window.LFB_SUPABASE_URL = '';
      localStorage.setItem('lfb:site-lang', 'en');
    });
    const pattern = '**/company-sets.json';
    await rp.route(pattern, (route) => route.fulfill({ status: 500, body: 'fail' }));
    await rp.goto(`${BASE}#/about`);
    await rp.waitForSelector('.state.state-error .state-title', { timeout: 15000 });
    const statusCopy = aboutStatusCopy('en');
    const errState = await rp.evaluate(() => {
      window.__aboutSameDoc = true;
      return {
        title: document.querySelector('.state-title')?.textContent?.trim(),
        body: document.querySelector('.state-body')?.textContent?.trim(),
        retry: document.querySelector('.state-action .btn-primary')?.textContent?.trim(),
        back: document.querySelector('.state-action .btn-ghost')?.textContent?.trim(),
      };
    });
    if (errState.title !== statusCopy.errorTitle || errState.body !== statusCopy.errorBody || errState.retry !== statusCopy.retry || errState.back !== statusCopy.back) {
      throw new Error(`about error state mismatch: ${JSON.stringify(errState)}`);
    }
    await rp.unroute(pattern);
    await rp.click('.state-action .btn-primary');
    await rp.waitForSelector('#builder', { timeout: 15000 });
    const recovered = await rp.evaluate(async () => {
      const [{ availableEntries }, { TOPICS }, { loadSets }] = await Promise.all([
        import('./src/js/problems/index.js'),
        import('./src/js/data/taxonomy.js'),
        import('./src/js/data/company-loader.js'),
      ]);
      const sets = await loadSets();
      return {
        sameDoc: Boolean(window.__aboutSameDoc),
        facts: [...document.querySelectorAll('#about-facts-grid .about-fact-val')].map((el) => el.dataset.final ?? el.textContent),
        expected: [String(availableEntries().length), '8', '15', String(TOPICS.length), String(sets.companies.length), '$0'],
      };
    });
    if (!recovered.sameDoc || JSON.stringify(recovered.facts) !== JSON.stringify(recovered.expected)) {
      throw new Error(`about retry failed: ${JSON.stringify(recovered)}`);
    }
    await ctx.close();
  });

  await check('zero console errors across the whole session', async () => {
    if (errors.length) throw new Error(errors.join(' | '));
  });
  console.log('\nAll smoke checks passed.');
} catch {
  process.exitCode = 1;
  if (errors.length) console.log('Console errors:\n' + errors.map((e) => `  ${e}`).join('\n'));
} finally {
  await browser.close();
  server.close();
}
