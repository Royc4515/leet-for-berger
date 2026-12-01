#!/usr/bin/env node
/**
 * Browse-page performance probe for the sitewide About look (docs/archive/SITEWIDE_LOOK_PLAN.md
 * once finished, docs/archive/SITEWIDE_LOOK_PLAN.md while it runs). For each page: animation frames the
 * page itself requests while idle and CSS or Web Animations still running (budget 0 for both once
 * entrance motion has settled), and the median and 95th percentile frame time, slow frames and
 * long tasks while the page scrolls down and back up (real scroll positions only); at 1440 px
 * (2x pixels) with normal CPU and with 4x CPU throttling (a mid laptop). Headless Chrome
 * rasterises in software, so the throttled numbers are a pessimistic floor.
 * Usage: node scripts/design/perf-pages.mjs [--json out.json] [pageFilterRegex]
 */
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { startServer } from '../serve.mjs';

const args = process.argv.slice(2);
const jsonAt = args.indexOf('--json');
const jsonOut = jsonAt >= 0 ? args.splice(jsonAt, 2)[1] : null;
const filter = args[0] ? new RegExp(args[0]) : null;

const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  return d.toISOString().slice(0, 10);
};
// Same returning-user seed as scripts/design/capture-screens.mjs, so numbers and shots agree
const returning = {
  version: 1,
  problems: {
    'pair-sum-target': { status: 'solved', submissions: 2, accepted: 1, revealed: false },
    'isomorphic-strings': { status: 'solved', submissions: 1, accepted: 1, revealed: false },
    'doubled-array': { status: 'solved', submissions: 3, accepted: 1, revealed: true },
    'ticket-queue': { status: 'attempted', submissions: 2, accepted: 0, revealed: false },
    'reverse-list': { status: 'solved', submissions: 1, accepted: 1, revealed: false },
    'level-order': { status: 'solved', submissions: 1, accepted: 1, revealed: false },
  },
  activeDays: [day(0), day(1), day(2), day(4)],
  totals: { submissions: 10, accepted: 5 },
  drafts: {},
};
const TOURS = Object.fromEntries(['site', 'welcome', 'problems', 'map', 'path', 'daily', 'companies', 'company', 'modes', 'quiz', 'workspace', 'interview', 'battle', 'mentor'].map((k) => [k, '2026-01-01']));
const PAGES = [
  { name: 'problems-guest', hash: '#/' },
  { name: 'problems', hash: '#/', state: returning },
  { name: 'path', hash: '#/path', state: returning },
  { name: 'companies', hash: '#/companies', state: returning },
  { name: 'company', hash: '#/companies/google', state: returning },
  { name: 'daily', hash: '#/daily', state: returning },
  { name: 'quiz', hash: '#/quiz' },
  { name: 'profile', hash: '#/me', state: returning },
];

const PORT = 5235;
const server = await startServer(PORT);
// Same browser overrides as e2e/smoke.mjs: a machine with Chrome but no Playwright browsers
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined, executablePath: process.env.PW_EXECUTABLE || undefined });
const results = [];

try {
  for (const [label, rate] of [['1x', 1], ['4x', 4]]) {
    for (const p of PAGES) {
      if (filter && !filter.test(p.name)) continue;
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await page.addInitScript(([tours, state]) => {
        localStorage.setItem('lfb:tours:v1', JSON.stringify(tours));
        if (state) localStorage.setItem('lfb:progress:v1', JSON.stringify(state));
        window.LFB_SUPABASE_URL = '';
        window.LFB_REMOTE_RUNNER_URL = '';
        // Count the frames the page asks for; the probe's own loop uses the saved original
        const raf = window.requestAnimationFrame.bind(window);
        window.__probeRaf = raf;
        window.__pageRaf = 0;
        window.requestAnimationFrame = (cb) => {
          window.__pageRaf++;
          return raf(cb);
        };
      }, [TOURS, p.state ?? null]);
      await page.goto(`http://localhost:${PORT}/${p.hash}`, { waitUntil: 'load' });
      // Not the loading skeleton: throttling must start once the page has rendered
      await page.waitForSelector('.page-head, .state:not(.state-loading)', { timeout: 30000 });
      // Throttle only once the page is up: load is not what this measures
      await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      // Let entrance motion (count-ups, the guest hero) settle so it is not billed to idle
      await page.waitForTimeout(2500);
      const r = await page.evaluate(async () => {
        const raf = window.__probeRaf;
        const before = window.__pageRaf;
        await new Promise((res) => setTimeout(res, 2000));
        const idleRaf = window.__pageRaf - before;
        // A runaway CSS @keyframes or Web Animation asks for no rAF: count what is still running
        // Scroll-driven ones (animation-timeline: view()) also read as running but only move with
        // the scroll, so they are left out; what remains ticks on the clock while nothing happens.
        const clockLoops = document.getAnimations().filter((a) => a.playState === 'running' && a.timeline === document.timeline);
        const idleAnimations = clockLoops.length;
        const idleAnimationNames = [...new Set(clockLoops.map((a) => a.animationName ?? a.id ?? 'script'))];
        const frames = [];
        let long = 0;
        const po = new PerformanceObserver((l) => (long += l.getEntries().length));
        po.observe({ type: 'longtask' });
        let last = performance.now();
        let run = true;
        const tick = (t) => {
          frames.push(t - last);
          last = t;
          if (run) raf(tick);
        };
        raf(tick);
        // Only positions the page can reach: past maxY scrollTo clamps and the frames stand still,
        // which would pull the median toward an idle 16.7 ms
        const maxY = Math.max(0, document.documentElement.scrollHeight - innerHeight);
        const stops = [];
        for (let y = 0; y <= maxY; y += 40) stops.push(y);
        stops.push(maxY);
        for (const y of [...stops, ...stops.slice().reverse()]) {
          scrollTo(0, y);
          await new Promise((res) => raf(res));
        }
        run = false;
        // A long task on the last frame may not have reached the callback yet
        long += po.takeRecords().length;
        po.disconnect();
        frames.shift();
        const sorted = [...frames].sort((a, b) => a - b);
        const at = (q) => Math.round((sorted[Math.floor(sorted.length * q)] ?? 0) * 10) / 10;
        return { idleRaf, idleAnimations, idleAnimationNames, scrollable: maxY > 0, p50: at(0.5), p95: at(0.95), slow: frames.filter((f) => f > 25).length, frames: frames.length, longTasks: long };
      });
      const row = { cpu: label, page: p.name, ...r };
      results.push(row);
      console.log(JSON.stringify(row));
      await ctx.close();
    }
  }
  if (jsonOut) await writeFile(jsonOut, JSON.stringify(results, null, 2));
} finally {
  await browser.close();
  server.close();
}
