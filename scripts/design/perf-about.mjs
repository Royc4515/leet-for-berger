#!/usr/bin/env node
/**
 * About page performance probe: frame rate, slow frames and long tasks while the hero's hex field
 * idles, while the pointer sweeps it, and while the whole page scrolls; at 1440 px (2x pixels)
 * with normal CPU and with 4x CPU throttling (a mid laptop). Headless Chrome rasterises in
 * software, so the throttled numbers are a pessimistic floor, not what a GPU-backed Chrome shows.
 * Usage: node scripts/design/perf-about.mjs
 */
import { chromium } from 'playwright';
import { startServer } from '../serve.mjs';

const server = await startServer(5234);
// Same browser overrides as e2e/smoke.mjs: a machine with Chrome but no Playwright browsers
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined, executablePath: process.env.PW_EXECUTABLE || undefined });

try {
  for (const [label, rate] of [['desktop 1x', 1], ['desktop 4x CPU', 4]]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await page.addInitScript(() => {
      localStorage.setItem('lfb:tours:v1', JSON.stringify({ site: '2026-01-01' }));
      // No sign-in service: the probe measures the page, not a network round trip
      window.LFB_SUPABASE_URL = '';
    });
    await page.goto('http://localhost:5234/#/about', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#builder', { timeout: 30000 });
    // Throttle only once the page is up: loading under 4x CPU timed out, and load is not what this measures
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    // let the entry animations finish so they are not billed to the idle hero
    await page.waitForTimeout(1500);

    /** Frames for one scenario: run `action` while counting rAF intervals and long tasks. */
    const measure = (action) =>
      page.evaluate(async (act) => {
        const frames = [];
        let long = 0;
        const po = new PerformanceObserver((l) => (long += l.getEntries().length));
        po.observe({ type: 'longtask' });
        let last = performance.now();
        let run = true;
        const tick = (t) => {
          frames.push(t - last);
          last = t;
          if (run) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        const t0 = performance.now();
        if (act === 'idle') await new Promise((r) => setTimeout(r, 3000));
        if (act === 'scroll') {
          for (let y = 0; y < document.body.scrollHeight; y += 40) {
            scrollTo(0, y);
            await new Promise((r) => requestAnimationFrame(r));
          }
        }
        run = false;
        po.disconnect();
        const ms = performance.now() - t0;
        frames.shift();
        const sorted = [...frames].sort((a, b) => a - b);
        return { fps: Math.round((frames.length / ms) * 10000) / 10, p95: Math.round(sorted[Math.floor(sorted.length * 0.95)] ?? 0), slow: frames.filter((f) => f > 25).length, frames: frames.length, longTasks: long };
      }, action);

    const idle = await measure('idle');
    // sweep the pointer over the hero, then measure while the heat fades
    for (let i = 0; i < 30; i++) await page.mouse.move(400 + i * 20, 300 + (i % 5) * 20);
    const afterPointer = await measure('idle');
    await page.evaluate(() => scrollTo(0, 0));
    const scroll = await measure('scroll');
    console.log(label, JSON.stringify({ heroIdle: idle, heroAfterPointer: afterPointer, scroll }));
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
