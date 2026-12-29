/**
 * About page (#/about, docs/archive/ABOUT_PLAN.md): tells the Berger origin story, the forward vision,
 * and the $0 engineering behind the site, with a self-aware corporate satire toggle
 * (`Plain talk` / `Enterprise 360°`).
 *
 * Copy comes exclusively from `aboutContent()`, `aboutStatusCopy()`, `buildAboutMetrics()`,
 * `heroProgressLine()` and `emSegments()` in `src/js/data/about.js`; live catalog counts are
 * fetched on mount rather than hardcoded. Every animation uses Atlas motion helpers (`ui/motion.js`)
 * and stops cleanly under `prefers-reduced-motion`, coarse pointers, off-screen scrolling, hidden
 * tabs, and view cleanup.
 */
import { h, mount, segmented, stateBlock, loadingState, pageLang } from '../dom.js';
import { siteFooter } from '../footer.js';
import { reducedMotion, countUp, burst, installSpotlight, glide, DUR } from '../motion.js';
import { aboutContent, aboutStatusCopy, buildAboutMetrics, heroProgressLine, emSegments } from '../../data/about.js';
import { AUTHOR_LINKS, EXTERNAL_LINK, creditLinkName, creditLinkLabel } from '../../data/credit.js';
import { availableEntries } from '../../problems/index.js';
import { TOPICS } from '../../data/taxonomy.js';
import { loadSets } from '../../data/company-loader.js';
import { loadPath } from '../../data/path-loader.js';
import { stats } from '../../state/progress.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const GLYPHS = {
  en: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789%$#',
  he: 'אבגדהוזחטיכלמנסעפצקרשת0123456789%$#',
};

/** Reads a computed CSS token from the active document theme. */
const readToken = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** True when the primary input cannot hover (phones/tablets): skip pointer-driven canvas & tilt. */
const isCoarsePointer = () => typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;

/** Renders `emSegments()` output as plain text nodes and `<em>` highlights (zero innerHTML). */
const richText = (text) => emSegments(text).map((seg) => (seg.em ? h('em', {}, seg.text) : seg.text));

/** Decorative directional arrow; CSS mirrors it in RTL. */
const arrowIcon = () => h('span.about-arrow', { 'aria-hidden': 'true' }, '→');

/**
 * Splits a headline sentence into word spans for the kinetic hero reveal. The parent `<h1>` carries
 * the full `aria-label` so screen readers read one continuous sentence, not fragmented spans.
 */
function kineticWords(text, startIndex = 0) {
  const words = text.split(/\s+/).filter(Boolean);
  return words.flatMap((word, i) => [
    h('span.about-word', {}, h('span', { style: { '--i': String(startIndex + i) } }, word)),
    i < words.length - 1 ? ' ' : null,
  ]);
}

/** Monochrome SVG mark for an author credit link (same 24x24 Simple Icons paths as `footer.js`). */
function creditIcon(d) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'about-credit-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}

/** Draws a pointy-top hex path on a 2D canvas context. */
function traceHex(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    const vx = x + r * Math.cos(a);
    const vy = y + r * Math.sin(a);
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

/**
 * Hero background hex field: a sparse deterministic territory that warms under the pointer.
 * Static (single frame, no rAF loop) under reduced motion or coarse pointers; pauses off-screen
 * and when the tab is hidden; repaints automatically when `data-theme` changes.
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} host
 * @returns {() => void} cleanup
 */
function mountHexField(canvas, host) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const still = reducedMotion() || isCoarsePointer();
  const R = 22;
  const GAP = 3;
  // Alpha is quantised into this many steps so a frame is a handful of batched fills, not one per hex
  const LEVELS = 12;
  let w = 0;
  let hPx = 0;
  let dpr = 1;
  let cells = [];
  let raf = 0;
  let visible = true;
  let px = -9999;
  let py = -9999;
  let lastPaint = 0;
  let warm = false;
  const t0 = performance.now();
  // The headline's word reveal and the judge card's entrance own the first second; the field shows
  // its first frame at once but starts its idle wave after them, so the three do not compete
  const settleAt = t0 + 900;
  // The idle grid never changes between frames: drawn once per layout or theme into this layer,
  // then copied in one call per frame (measured faster than stacking two full-size canvases)
  const base = document.createElement('canvas');
  const baseCtx = base.getContext('2d');
  // don't touch / reading tokens costs a style recalculation; once per theme, never per frame
  let colors = readColors();

  function readColors() {
    return { accent: readToken('--accent'), ok: readToken('--ok'), idle: readToken('--hex-new') };
  }

  /** Each hex's outline as a reusable path, so a frame only fills, never rebuilds geometry. */
  function hexPath(x, y, r) {
    const path = new Path2D();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      if (i === 0) path.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
      else path.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    path.closePath();
    return path;
  }

  function paintBase() {
    if (!baseCtx || !w || !hPx) return;
    base.width = canvas.width;
    base.height = canvas.height;
    baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const all = new Path2D();
    for (const c of cells) all.addPath(c.path);
    baseCtx.globalAlpha = 0.52;
    baseCtx.fillStyle = colors.idle;
    baseCtx.fill(all);
  }

  function layout() {
    // A decorative field behind a vignette: 1.5x is sharp enough and draws ~44% fewer pixels than 2x
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    w = host.clientWidth;
    hPx = host.clientHeight;
    if (!w || !hPx) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hPx * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cells = [];
    const hw = Math.sqrt(3) * R;
    const vh = 1.5 * R;
    for (let r = -1, y = -vh; y < hPx + R * 2; r++, y = r * vh) {
      for (let c = -1, x = -hw; x < w + hw; c++, x = c * hw + (r & 1 ? hw / 2 : 0)) {
        // Deterministic pseudo-random seed so the territory reads as a stable map, not flickering noise.
        const seed = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
        const s = seed - Math.floor(seed);
        cells.push({ x, y, base: s > 0.93 ? 1 : s > 0.86 ? 0.55 : 0, heat: 0, ok: s > 0.975, path: hexPath(x, y, R - GAP) });
      }
    }
    paintBase();
    // A resize cleared the canvas: the next frame must paint, whatever the idle gate says
    lastPaint = 0;
  }

  function schedule() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw);
  }

  function draw(now) {
    raf = 0;
    if (!visible || document.hidden || !w || !hPx) return;
    // With no pointer heat, only the slow ambient wave moves (one cycle in ~4.5 s): 30 fps is smooth
    // for it and halves the drawing; under the pointer the field paints every frame
    if (!still && !warm && px < -9000 && lastPaint && (now < settleAt || now - lastPaint < 30)) {
      schedule();
      return;
    }
    lastPaint = now;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = (now - t0) / 1000;
    // One path per colour and alpha step: about 2 x LEVELS fills a frame instead of one per lit hex
    const buckets = new Map();
    warm = false;
    const pointerOn = !still && px > -9000;
    for (const c of cells) {
      // Only hexes inside the pointer's box need a distance; the rest just cool down
      const near = pointerOn && Math.abs(c.x - px) < 150 && Math.abs(c.y - py) < 150;
      const d = near ? Math.hypot(c.x - px, c.y - py) : Infinity;
      const target = d < 150 ? 1 - d / 150 : 0;
      c.heat += (target - c.heat) * (target > c.heat ? 0.35 : 0.04);
      if (c.heat < 0.005) c.heat = 0;
      else warm = true;
      if (!c.base && !c.heat) continue;
      const wave = still ? 0.5 : (Math.sin(t * 1.4 + c.x * 0.012 + c.y * 0.018) + 1) / 2;
      const lit = Math.max(c.heat, c.base * (0.35 + 0.65 * wave));
      if (lit <= 0.02) continue;
      const alpha = Math.min(1, lit) * (c.ok && !c.heat ? 0.78 : 0.92);
      const level = Math.max(1, Math.round(alpha * LEVELS));
      const key = (c.ok ? 'o' : 'a') + level;
      let bucket = buckets.get(key);
      if (!bucket) buckets.set(key, (bucket = { ok: c.ok, level, path: new Path2D() }));
      bucket.path.addPath(c.path);
    }
    for (const b of buckets.values()) {
      ctx.globalAlpha = b.level / LEVELS;
      ctx.fillStyle = b.ok ? colors.ok : colors.accent;
      ctx.fill(b.path);
    }
    ctx.globalAlpha = 1;
    if (!still) schedule();
  }

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const b = host.getBoundingClientRect();
    px = e.clientX - b.left;
    py = e.clientY - b.top;
    schedule();
  };
  const onLeave = () => {
    px = -9999;
    py = -9999;
  };
  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      schedule();
    }
  };

  const ro = new ResizeObserver(() => {
    layout();
    schedule();
  });
  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    if (!visible) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      schedule();
    }
  });
  // Repaint on site theme toggles so static frames never stay in the previous palette.
  const mo = new MutationObserver(() => {
    colors = readColors();
    paintBase();
    // Repaint in the new palette on the very next frame, past the idle gate
    lastPaint = 0;
    schedule();
  });

  ro.observe(host);
  io.observe(host);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', onVisibility);
  if (!still) {
    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerleave', onLeave);
  }
  layout();
  schedule();

  return () => {
    cancelAnimationFrame(raf);
    // The layer is never attached to the page: release its bitmap explicitly
    base.width = 0;
    base.height = 0;
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    if (!still) {
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    }
  };
}

/**
 * Builder portrait: a circular hex mosaic that assembles as it scrolls into view.
 * Always draws its finished state at rest (via reduced-motion check and fallback timer) so
 * full-page captures or fast scrolls never leave a blank portrait.
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} host
 * @returns {() => void} cleanup
 */
function mountMosaic(canvas, host) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let raf = 0;
  let start = 0;
  let cells = [];
  let size = 0;
  let dpr = 1;
  let played = false;
  let settled = false;

  function layout() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    size = host.clientWidth;
    if (!size) return;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cells = [];
    const R = size / 22;
    const hw = Math.sqrt(3) * R;
    const vh = 1.5 * R;
    const cx = size / 2;
    const cy = size / 2;
    for (let r = -8; r <= 8; r++) {
      for (let c = -8; c <= 8; c++) {
        const x = cx + c * hw + (r & 1 ? hw / 2 : 0);
        const y = cy + r * vh;
        const d = Math.hypot(x - cx, y - cy);
        if (d > size * 0.44) continue;
        const a = Math.atan2(y - cy, x - cx);
        cells.push({ x, y, d, a, R: R - 2, delay: (d / size) * 780 + Math.abs((r * 7 + c * 13) % 9) * 24 });
      }
    }
  }

  let flyColors = null;

  /** The finished portrait, without ending the fly-in: resizes and theme switches use this. */
  function paintFinal() {
    if (!size) return;
    const accent = readToken('--accent');
    const dim = readToken('--accent-dim');
    ctx.clearRect(0, 0, size, size);
    for (const c of cells) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = c.d < size * 0.3 ? accent : dim;
      traceHex(ctx, c.x, c.y, c.R);
      ctx.fill();
    }
  }

  /** The finished portrait, and the fly-in is over (reduced motion, or it never got to run). */
  function drawFinal() {
    settled = true;
    played = true;
    paintFinal();
  }

  function draw(now) {
    raf = 0;
    if (!size) return;
    if (!start) start = now;
    const t = now - start;
    // don't touch / read once when the fly-in starts: a style recalculation per frame made it stutter
    if (!flyColors) flyColors = { accent: readToken('--accent'), dim: readToken('--accent-dim') };
    const { accent, dim } = flyColors;
    ctx.clearRect(0, 0, size, size);
    let done = true;
    for (const c of cells) {
      const p = Math.min(1, Math.max(0, (t - c.delay) / 680));
      if (p < 1) done = false;
      const e = 1 - (1 - p) ** 4;
      const fly = (1 - e) * size * 0.55;
      const x = c.x + Math.cos(c.a) * fly;
      const y = c.y + Math.sin(c.a) * fly;
      ctx.globalAlpha = e;
      ctx.fillStyle = c.d < size * 0.3 ? accent : dim;
      traceHex(ctx, x, y, c.R * (0.4 + 0.6 * e));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (done) settled = true;
    else raf = requestAnimationFrame(draw);
  }

  layout();
  // Always draw the complete portrait first so it is visible at rest in captures or static loads.
  paintFinal();

  const io = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting && !played) {
        played = true;
        if (reducedMotion()) {
          drawFinal();
        } else {
          start = 0;
          raf = requestAnimationFrame(draw);
        }
        io.disconnect();
      }
    },
    // don't touch / start while the portrait is still below the fold: the fly-in begins from an
    // empty canvas, and starting it on screen made the finished portrait vanish, then rebuild
    { rootMargin: '0px 0px 20% 0px' },
  );

  if (reducedMotion()) {
    drawFinal();
  } else {
    io.observe(host);
  }

  // don't touch / paintFinal, not drawFinal: ResizeObserver fires once on mount, and marking the
  // fly-in as played there used to swallow it on every normal load
  const ro = new ResizeObserver(() => {
    layout();
    if (settled || !played || reducedMotion()) paintFinal();
  });
  const mo = new MutationObserver(() => {
    // A fly-in in progress re-reads the palette on its next frame
    flyColors = null;
    if (settled || !played || reducedMotion()) paintFinal();
  });
  ro.observe(host);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // Safety net: if the observer never triggers, keep the complete frame visible.
  const fallback = setTimeout(() => {
    if (!played) paintFinal();
  }, 4000);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(fallback);
    io.disconnect();
    ro.disconnect();
    mo.disconnect();
  };
}

/**
 * Subtle decorative SVG art for the Bento principle cards: purely Atlas geometry (hexes, roads,
 * matrix, zero-ring, arc) drawn with CSS tokens and hidden from assistive tech.
 */
function bentoArt(index) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const hexPoints = (cx, cy, r) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(' ');

  if (index === 0) {
    // Card 1 (big): miniature prerequisite graph, echoing the continuous Atlas map.
    svg.setAttribute('viewBox', '0 0 340 340');
    svg.setAttribute('class', 'about-card-art is-map');
    const pts = [
      [60, 80],
      [170, 50],
      [280, 90],
      [110, 190],
      [230, 200],
      [170, 300],
    ];
    const roads = [
      [0, 3],
      [1, 3],
      [1, 4],
      [2, 4],
      [3, 5],
      [4, 5],
    ];
    for (const [a, b] of roads) {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', String(pts[a][0]));
      line.setAttribute('y1', String(pts[a][1]));
      line.setAttribute('x2', String(pts[b][0]));
      line.setAttribute('y2', String(pts[b][1]));
      line.setAttribute('stroke', 'var(--border-control)');
      line.setAttribute('stroke-width', '2');
      line.setAttribute('stroke-dasharray', '4 6');
      svg.append(line);
    }
    pts.forEach(([x, y], i) => {
      const poly = document.createElementNS(SVG_NS, 'polygon');
      poly.setAttribute('points', hexPoints(x, y, 26));
      poly.setAttribute('fill', i < 3 ? 'var(--accent)' : i === 5 ? 'var(--hex-new)' : 'var(--accent-dim)');
      svg.append(poly);
    });
    return svg;
  }

  // Cards 2 to 4: quiet geometric corner watermarks (inspired by EternaCloud's card texture).
  svg.setAttribute('viewBox', '0 0 180 180');
  svg.setAttribute('class', 'about-card-art is-corner');
  if (index === 1) {
    // 15-case 5x3 hex grid watermark for the judge belief.
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const poly = document.createElementNS(SVG_NS, 'polygon');
        poly.setAttribute('points', hexPoints(34 + c * 28 + (r & 1 ? 14 : 0), 34 + r * 26, 11));
        poly.setAttribute('fill', 'none');
        poly.setAttribute('stroke', r === 0 ? 'var(--ok)' : 'var(--border-strong)');
        poly.setAttribute('stroke-width', '1.5');
        svg.append(poly);
      }
    }
  } else if (index === 2) {
    // Concentric hex rings for $0 infrastructure.
    for (const r of [24, 48, 72]) {
      const poly = document.createElementNS(SVG_NS, 'polygon');
      poly.setAttribute('points', hexPoints(126, 54, r));
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', r === 24 ? 'var(--accent-dim)' : 'var(--border-strong)');
      poly.setAttribute('stroke-width', '1.5');
      svg.append(poly);
    }
  } else {
    // Quiet calendar arc for the built-in rest day belief.
    const arc = document.createElementNS(SVG_NS, 'circle');
    arc.setAttribute('cx', '130');
    arc.setAttribute('cy', '90');
    arc.setAttribute('r', '56');
    arc.setAttribute('fill', 'none');
    arc.setAttribute('stroke', 'var(--border-strong)');
    arc.setAttribute('stroke-width', '1.5');
    arc.setAttribute('stroke-dasharray', '6 6');
    svg.append(arc);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
      const poly = document.createElementNS(SVG_NS, 'polygon');
      poly.setAttribute('points', hexPoints(130 + Math.cos(a) * 56, 90 + Math.sin(a) * 56, 9));
      poly.setAttribute('fill', i === 6 ? 'var(--accent-dim)' : 'var(--hex-new)');
      svg.append(poly);
    }
  }
  return svg;
}

/**
 * Counts a metric string like `225`, `$0`, or `100%` up from 0 using the shared `countUp()` helper.
 * @param {HTMLElement} el
 * @returns {() => void} cancel handle
 */
function animateMetricValue(el) {
  const final = el.dataset.final ?? '';
  const m = final.match(/^(\D*)(\d+)(\D*)$/);
  if (!m) return () => {};
  const to = Number(m[2]);
  return countUp(el, to, {
    from: 0,
    duration: DUR.slow * 3,
    format: (n) => `${m[1]}${n}${m[3]}`,
  });
}

/**
 * Renders the About page (`#/about`), fetching live company and core-path counts in parallel so
 * every metric matches the shipped catalog.
 * @param {HTMLElement} root
 * @param {{ store: any }} opts
 * @returns {() => void} cleanup
 */
export function renderAbout(root, { store }) {
  let alive = true;
  const cleanups = [];
  const timers = new Set();
  const rafs = new Set();

  const addTimer = (fn, ms) => {
    const id = setTimeout(() => {
      timers.delete(id);
      if (alive) fn();
    }, ms);
    timers.add(id);
    return id;
  };

  const lang = pageLang();
  const status = aboutStatusCopy(lang);
  let attempt = 0;
  let skeletonTimer = null;

  function clearSkeletonTimer() {
    if (skeletonTimer !== null) {
      clearTimeout(skeletonTimer);
      timers.delete(skeletonTimer);
      skeletonTimer = null;
    }
  }

  function load() {
    const run = ++attempt;
    clearSkeletonTimer();
    // Show a loading skeleton only if the parallel JSON fetches take > 160 ms (docs/DESIGN.md).
    skeletonTimer = addTimer(() => {
      skeletonTimer = null;
      if (run === attempt) mount(root, h('div.page.page-narrow', {}, loadingState({ label: status.loading, rows: 4 })));
    }, 160);

    Promise.all([loadSets(), loadPath()]).then(([sets, path]) => {
      if (run === attempt) clearSkeletonTimer();
      if (!alive || run !== attempt) return;
      if (!sets || !path) {
        mount(
          root,
          h(
            'div.page.page-narrow',
            {},
            stateBlock({
              title: status.errorTitle,
              body: status.errorBody,
              kind: 'error',
              headingTag: 'h1',
              action: { label: status.retry, onClick: load },
              secondary: { label: status.back, href: '#/' },
            }),
            siteFooter(),
          ),
        );
        return;
      }

      const pathCount = path.reduce((sum, tier) => sum + tier.topics.reduce((tSum, topic) => tSum + topic.problems.length, 0), 0);
      const counts = {
        problems: availableEntries().length,
        topics: TOPICS.length,
        companies: sets.companies.length,
        path: pathCount,
      };
      buildPage(counts);
    });
  }

  load();

  function buildPage(counts) {
    const c = aboutContent(lang, counts);
    let mode = 'plain';
    const judgeTimers = new Set();
    let activeCountUps = [];
    let activeDecodes = [];

    const clearJudgeTimers = () => {
      for (const id of judgeTimers) {
        clearTimeout(id);
        timers.delete(id);
      }
      judgeTimers.clear();
    };

    const cancelCountUps = () => {
      for (const stop of activeCountUps) stop();
      activeCountUps = [];
    };

    const cancelDecodes = () => {
      for (const stop of activeDecodes) stop();
      activeDecodes = [];
    };

    /** Short glyph-decode effect when flipping between Plain talk and Enterprise 360°. */
    function decodeText(node, text, ms = 480) {
      if (reducedMotion()) {
        node.textContent = text;
        return () => {};
      }
      const alphabet = GLYPHS[lang] ?? GLYPHS.en;
      const start = performance.now();
      let rafId = 0;
      const step = (now) => {
        rafs.delete(rafId);
        if (!alive) return;
        const p = Math.min(1, (now - start) / ms);
        const fixed = Math.floor(text.length * p);
        let out = text.slice(0, fixed);
        for (let i = fixed; i < text.length; i++) {
          out += text[i] === ' ' ? ' ' : alphabet[Math.floor(Math.random() * alphabet.length)];
        }
        node.textContent = out;
        if (p < 1) {
          rafId = requestAnimationFrame(step);
          rafs.add(rafId);
        } else {
          node.textContent = text;
        }
      };
      rafId = requestAnimationFrame(step);
      rafs.add(rafId);
      return () => {
        cancelAnimationFrame(rafId);
        rafs.delete(rafId);
        node.textContent = text;
      };
    }

    const page = h('div.about-page');
    const modeGroups = [];

    const makeModeControl = () => {
      const group = segmented({
        label: c.principles.toggleLabel,
        options: [
          { value: 'plain', label: c.principles.modes.plain.label },
          { value: 'corporate', label: c.principles.modes.corporate.label },
        ],
        value: mode,
        onChange: (next) => setMode(next),
      });
      modeGroups.push(group);
      return group;
    };

    /* ---------- 1. Hero ---------- */
    const heroParts = emSegments(c.hero.title);
    const plainHeroTitle = heroParts.map((s) => s.text).join('');
    let wordOffset = 0;
    const heroHeadingChildren = heroParts.map((part) => {
      const text = part.text.trim();
      const words = kineticWords(text, wordOffset);
      wordOffset += text.split(/\s+/).filter(Boolean).length;
      return part.em ? h('span.about-h1-sub', {}, words) : words;
    });
    const w = c.hero.widget;
    const visRow = h('div.about-judge-row');
    const hidRow = h('div.about-judge-row.is-hidden');
    const hexCells = [];
    for (let i = 0; i < 15; i++) {
      const cell = h('span.about-hx', {}, i < 5 ? String(i + 1) : '');
      hexCells.push(cell);
      (i < 5 ? visRow : hidRow).append(cell);
    }

    const verdictEl = h('div.about-verdict', { 'aria-live': 'polite' });
    const playBtn = h('button.btn.btn-secondary.btn-sm.about-play-btn', { type: 'button' }, w.idle);
    const currentSolved = () => stats(store.get()).solved;
    const progressHex = h('span.about-hx.about-progress-hx', { 'aria-hidden': 'true' });
    const progressText = h('span', {}, heroProgressLine(currentSolved(), lang));
    const progressEl = h('span.about-progress', { class: currentSolved() ? '' : 'is-zero' }, progressHex, progressText);

    const judgeCard = h(
      'div.about-judge',
      {},
      // A masked frame with a rotating sweep inside: turning a transform runs on the compositor,
      // where the old animated conic-gradient angle repainted the whole card every frame
      h('span.about-judge-ring', { 'aria-hidden': 'true' }),
      h('div.about-judge-top', {}, h('span.about-judge-title', {}, w.header), h('span.about-judge-split', {}, w.split)),
      h('div.about-hexes', { 'aria-hidden': 'true' }, visRow, hidRow),
      verdictEl,
      h('p.about-judge-cap', {}, w.caption),
      h('div.about-judge-foot', {}, progressEl, playBtn),
    );

    const runJudge = () => {
      clearJudgeTimers();
      playBtn.disabled = true;
      playBtn.textContent = w.running;
      judgeCard.classList.add('is-running');
      verdictEl.textContent = '';
      verdictEl.classList.remove('is-ok');
      for (const cell of hexCells) cell.className = 'about-hx';

      const finish = () => {
        for (const cell of hexCells) cell.className = 'about-hx is-pass';
        judgeCard.classList.remove('is-running');
        verdictEl.textContent = w.verdict;
        verdictEl.classList.add('is-ok');
        playBtn.disabled = false;
        playBtn.textContent = w.replay;
        burst(verdictEl, { count: 22, colors: ['var(--ok)', 'var(--accent)', 'var(--text)'], spread: 105 });
      };

      if (reducedMotion()) {
        finish();
        return;
      }
      hexCells.forEach((cell, i) => {
        judgeTimers.add(addTimer(() => (cell.className = 'about-hx is-run'), 85 * i));
        judgeTimers.add(addTimer(() => (cell.className = 'about-hx is-pass'), 85 * i + 170));
      });
      judgeTimers.add(addTimer(finish, 85 * 15 + 260));
    };
    playBtn.addEventListener('click', runJudge);

    const heroCanvas = h('canvas.about-hero-canvas', { 'aria-hidden': 'true' });
    const primaryCta = h('a.btn.btn-primary.btn-lg.about-cta-primary', { href: c.hero.primary.href }, c.hero.primary.label, arrowIcon());
    const secondaryCta = h('a.btn.btn-secondary.btn-lg.about-cta-secondary', { href: c.hero.secondary.href }, c.hero.secondary.label);

    const heroSection = h(
      'section#hero.about-section.about-hero',
      { 'aria-labelledby': 'about-hero-title' },
      heroCanvas,
      h(
        'div.about-wrap.about-hero-in',
        {},
        h('div.about-eyebrow', {}, c.hero.eyebrow),
        h('h1#about-hero-title.about-h1', { 'aria-label': plainHeroTitle }, h('span', { 'aria-hidden': 'true' }, heroHeadingChildren)),
        h(
          'div.about-hero-low',
          {},
          h('div.about-hero-copy', {}, h('p.about-lead', {}, c.hero.lead), h('div.about-ctas', {}, primaryCta, secondaryCta)),
          judgeCard,
        ),
      ),
      h('div.about-scroll-cue', { 'aria-hidden': 'true' }, status.scrollCue, h('i')),
    );

    // Live-update hero progress if account sync finishes while the visitor reads About.
    const unsubStore = store.subscribe(() => {
      const solved = currentSolved();
      progressText.textContent = heroProgressLine(solved, lang);
      progressEl.classList.toggle('is-zero', solved === 0);
    });
    cleanups.push(unsubStore);

    // Pointer tilt on the floating Judge card (fine pointers + motion allowed only).
    if (!reducedMotion() && !isCoarsePointer()) {
      const onJudgeMove = (e) => {
        if (e.pointerType === 'touch') return;
        const r = judgeCard.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        judgeCard.style.transform = `perspective(900px) rotateY(${(x * 9).toFixed(2)}deg) rotateX(${(-y * 9).toFixed(2)}deg) translateZ(0)`;
      };
      const onJudgeLeave = () => {
        judgeCard.style.transform = '';
      };
      judgeCard.addEventListener('pointermove', onJudgeMove, { passive: true });
      judgeCard.addEventListener('pointerleave', onJudgeLeave);
      cleanups.push(() => {
        judgeCard.removeEventListener('pointermove', onJudgeMove);
        judgeCard.removeEventListener('pointerleave', onJudgeLeave);
      });

      // Gentle magnetic pull on the single primary CTA.
      const onCtaMove = (e) => {
        if (e.pointerType === 'touch') return;
        const r = primaryCta.getBoundingClientRect();
        const dx = ((e.clientX - r.left - r.width / 2) * 0.2).toFixed(1);
        const dy = ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1);
        primaryCta.style.transform = `translate(${dx}px, ${dy}px)`;
      };
      const onCtaLeave = () => {
        primaryCta.style.transform = '';
      };
      primaryCta.addEventListener('pointermove', onCtaMove, { passive: true });
      primaryCta.addEventListener('pointerleave', onCtaLeave);
      cleanups.push(() => {
        primaryCta.removeEventListener('pointermove', onCtaMove);
        primaryCta.removeEventListener('pointerleave', onCtaLeave);
      });
    }

    /* ---------- 2. Fast Facts ---------- */
    const factsCue = h('span.about-facts-cue', {}, c.principles.modes.plain.caption);
    const initialMetrics = buildAboutMetrics(counts, mode, lang);
    const factItems = initialMetrics.map((m, i) => {
      const valEl = h('span.about-fact-val', { dataset: { final: m.value } }, m.value);
      const labelEl = h('span.about-fact-label', {}, m.label);
      const cell = h(
        'div.about-fact',
        { style: { '--i': String(i) } },
        h('span.about-fact-idx', { 'aria-hidden': 'true' }, `0${i + 1}`),
        valEl,
        labelEl,
      );
      return { cell, valEl, labelEl };
    });
    const factsGrid = h('div#about-facts-grid.about-facts', {}, factItems.map((f) => f.cell));
    const factsSection = h(
      'section#facts.about-section.about-facts-band',
      { 'aria-label': c.principles.toggleLabel },
      h('div.about-wrap', {}, h('div.about-facts-top', {}, factsCue, makeModeControl()), factsGrid),
    );

    const factsIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            cancelCountUps();
            activeCountUps = factItems.map((f) => animateMetricValue(f.valEl));
            factsIo.disconnect();
            break;
          }
        }
      },
      { threshold: 0.35 },
    );
    factsIo.observe(factsGrid);
    cleanups.push(() => {
      factsIo.disconnect();
      cancelCountUps();
    });

    /* ---------- 3. Story (Origin + Vision) ---------- */
    const { origin, vision } = c.story;
    const storySection = h(
      'section#story.about-section.about-band',
      { 'aria-labelledby': 'about-origin-title' },
      h(
        'div.about-wrap',
        {},
        h(
          'div.about-story-grid',
          {},
          h('div.about-sticky.about-rv', {}, h('div.about-eyebrow', {}, origin.eyebrow), h('h2#about-origin-title.about-h2', {}, origin.heading)),
          h('div.about-prose', {}, origin.paragraphs.map((p) => h('p.about-rv', {}, richText(p)))),
        ),
        h(
          'div.about-vision.about-rv',
          {},
          h('div.about-head', {}, h('div.about-eyebrow', {}, vision.eyebrow), h('h2.about-h2', {}, vision.heading)),
          h('div.about-prose', {}, vision.paragraphs.map((p) => h('p', {}, richText(p)))),
        ),
      ),
    );

    /* ---------- 4. Principles Bento + Comparison ---------- */
    const pr = c.principles;
    const principlesCap = h('span.about-principles-cap', {}, pr.modes.plain.caption);
    const cardSizes = ['is-big', '', '', 'is-wide'];
    const beliefCards = pr.beliefs.map((b, i) => {
      const mark = h('span.about-card-mark', { 'aria-hidden': 'true' });
      const titleEl = h('h3.about-h3.about-scramble', {}, b.plain.title);
      const bodyEl = h('p.about-card-body.about-scramble', {}, b.plain.body);
      const card = h(
        `article.about-card.about-rv${cardSizes[i] ? `.${cardSizes[i]}` : ''}`,
        { style: { '--d': String(i) } },
        mark,
        bentoArt(i),
        titleEl,
        bodyEl,
      );
      return { card, mark, titleEl, bodyEl };
    });

    const principlesSection = h(
      'section#principles.about-section.about-band',
      { 'aria-labelledby': 'about-principles-title' },
      h(
        'div.about-wrap',
        {},
        h(
          'div.about-principles-head',
          {},
          h(
            'div.about-head',
            {},
            h('div.about-eyebrow', {}, pr.eyebrow),
            h('h2#about-principles-title.about-h2', {}, pr.heading),
            h('p.about-sub', {}, pr.subhead),
          ),
          h('div.about-principles-ctl', {}, makeModeControl(), principlesCap),
        ),
        h('div.about-bento', {}, beliefCards.map((b) => b.card)),
        h(
          'div.about-compare.about-rv',
          {},
          h(
            'div.about-compare-head',
            {},
            h('h3.about-h3', {}, pr.comparison.heading),
            h('span.about-compare-col', {}, pr.comparison.usualLabel),
            h('span.about-compare-col', {}, pr.comparison.oursLabel),
          ),
          pr.comparison.rows.map((row) =>
            h(
              'div.about-compare-row',
              {},
              h('div.about-compare-usual', {}, h('span.about-compare-ic', { 'aria-hidden': 'true' }), row.usual),
              h('div.about-compare-ours', {}, h('span.about-compare-ic', { 'aria-hidden': 'true' }), row.ours),
            ),
          ),
        ),
      ),
    );

    /* ---------- 5. Backing (Series $0 marquee + Under the hood) ---------- */
    const { investors, hood } = c.backing;
    const renderTileSet = (tiles, hidden) =>
      tiles.map((tile) =>
        h(
          'div.about-investor-tile',
          { 'aria-hidden': hidden ? 'true' : null },
          h(
            'span.about-investor-plates',
            { 'aria-hidden': 'true' },
            tile.marks.map((src) =>
              h(
                `span.about-investor-plate${src.endsWith('.webp') ? '.is-fill' : ''}`,
                {},
                h('img', { src, alt: '', decoding: 'async', draggable: 'false' }),
              ),
            ),
          ),
          h('span.about-investor-name', { lang: 'en', dir: 'ltr' }, tile.name),
          h('span.about-investor-note', {}, tile.note),
        ),
      );
    const half = Math.ceil(investors.tiles.length / 2);
    const makeBand = (tiles, reverse) =>
      h(
        `div.about-marquee${reverse ? '.is-rev' : ''}`,
        {},
        h('div.about-marquee-track', {}, renderTileSet(tiles, false), renderTileSet(tiles, true), renderTileSet(tiles, true), renderTileSet(tiles, true)),
      );
    const bandA = makeBand(investors.tiles.slice(0, half), false);
    const bandB = makeBand(investors.tiles.slice(half), true);

    // Pause CSS marquees whenever they scroll out of view so idle sections burn zero compositor work.
    const marqueeIo = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle('is-paused', !entry.isIntersecting);
      }
    });
    marqueeIo.observe(bandA);
    marqueeIo.observe(bandB);
    cleanups.push(() => marqueeIo.disconnect());

    const backingSection = h(
      'section#backing.about-section.about-band',
      { 'aria-labelledby': 'about-investors-title' },
      h(
        'div.about-wrap.about-head.about-rv',
        {},
        h('div.about-eyebrow', {}, investors.eyebrow),
        h('h2#about-investors-title.about-h2', {}, investors.heading),
        h('p.about-sub', {}, investors.subhead),
      ),
      h(
        'div.about-wrap.about-series-wrap',
        { 'aria-hidden': 'true' },
        h('div.about-series', { dir: 'ltr' }, 'Series ', h('span', {}, '$0')),
      ),
      bandA,
      bandB,
      h(
        'div.about-wrap.about-hood',
        {},
        h(
          'div.about-head.about-rv',
          {},
          h('div.about-eyebrow', {}, hood.eyebrow),
          h('h2.about-h2', {}, hood.heading),
          h('p.about-sub', {}, hood.subhead),
        ),
        h(
          'div.about-hood-list',
          {},
          hood.rows.map((row, i) =>
            h(
              'details.about-hood-row',
              i === 0 ? { open: true } : {},
              h(
                'summary.about-hood-summary',
                {},
                h('span.about-hood-no', { 'aria-hidden': 'true' }, `0${i + 1}`),
                h('span.about-hood-name', {}, row.summary),
                h('span.about-hood-tag', {}, row.tag),
                h('span.about-hood-plus', { 'aria-hidden': 'true' }, '+'),
              ),
              h('p.about-hood-body', {}, row.body),
            ),
          ),
        ),
      ),
    );

    /* ---------- 6. History (Timeline + Easter eggs) ---------- */
    const { timeline, eggs } = c.history;
    // Shuvat Light Pink cover uses its real Atlas code-theme token block (`data-code-theme`), zero literal hexes.
    const eggCovers = [
      h(
        'div.about-egg-cover.is-pink',
        { 'data-code-theme': 'shuvat-light-pink', 'aria-hidden': 'true' },
        h('div.about-egg-hexrow', {}, h('i.is-swatch-1'), h('i.is-swatch-2'), h('i.is-swatch-3')),
      ),
      // Livia Ghost: the same hex row fading out, a score the board never sees.
      h(
        'div.about-egg-cover.is-ghost',
        { 'aria-hidden': 'true' },
        h('div.about-egg-hexrow', {}, h('i.is-swatch-1'), h('i.is-swatch-2'), h('i.is-swatch-3')),
      ),
      h(
        'div.about-egg-cover.is-berger',
        { 'aria-hidden': 'true' },
        h('div.about-egg-hexrow', {}, h('i.is-swatch-1'), h('i.is-swatch-2'), h('i.is-swatch-3')),
      ),
      h(
        'div.about-egg-cover.is-cookie',
        { 'aria-hidden': 'true' },
        h('span.about-egg-crumb', { lang: 'en', dir: 'ltr' }, 'Accept all cookies'),
      ),
    ];

    const historySection = h(
      'section#history.about-section.about-band',
      { 'aria-labelledby': 'about-timeline-title' },
      h(
        'div.about-wrap',
        {},
        h('div.about-head.about-rv', {}, h('div.about-eyebrow', {}, timeline.eyebrow), h('h2#about-timeline-title.about-h2', {}, timeline.heading)),
        h(
          'ol.about-tl.about-rvl',
          {},
          timeline.stops.map((stop, i) =>
            h(
              'li.about-stop.about-rv',
              { style: { '--d': String(i) } },
              h('span.about-stop-num', { 'aria-hidden': 'true' }, `0${i + 1}`),
              h('span.about-stop-node', { 'aria-hidden': 'true' }),
              h('h3.about-h3.about-stop-title', {}, stop.label),
              h('p.about-stop-body', {}, stop.body),
            ),
          ),
        ),
        h('div.about-head.about-rv.about-eggs-head', {}, h('div.about-eyebrow', {}, eggs.eyebrow), h('h2.about-h2', {}, eggs.heading)),
        h(
          'div.about-eggs',
          {},
          eggs.cards.map((card, i) =>
            h(
              'article.about-egg.about-rv',
              { style: { '--d': String(i) } },
              eggCovers[i] ?? null,
              h('div.about-egg-in', {}, h('h3.about-h3', {}, card.title), h('p.about-egg-body', {}, card.body)),
            ),
          ),
        ),
      ),
    );

    /* ---------- 7. Builder + Closing rows + Shared Footer ---------- */
    const b = c.builder;
    const mosaicCanvas = h('canvas.about-mosaic-canvas', { 'aria-hidden': 'true' });
    const mosaicHost = h('div.about-mosaic', {}, mosaicCanvas, h('span.about-mosaic-rc', { 'aria-hidden': 'true' }, 'RC'));
    const [portfolioLink] = AUTHOR_LINKS;

    const builderSection = h(
      'section#builder.about-section.about-band',
      { 'aria-labelledby': 'about-builder-eyebrow' },
      h(
        'div.about-wrap',
        {},
        h(
          'div.about-builder',
          {},
          mosaicHost,
          h(
            'div.about-head',
            {},
            h('div#about-builder-eyebrow.about-eyebrow', {}, b.eyebrow),
            h(
              'a.about-builder-name',
              {
                href: portfolioLink.href,
                ...EXTERNAL_LINK,
                'aria-label': creditLinkName(portfolioLink, lang),
                lang: 'en',
                dir: 'ltr',
              },
              b.name,
            ),
            h('div', {}, h('span.about-badge', {}, b.badge)),
            h('div.about-builder-aff', {}, b.affiliation),
            h('p.about-builder-bio', {}, b.bio),
            h(
              'div.about-builder-links',
              {},
              AUTHOR_LINKS.map((link) =>
                h(
                  'a.btn.btn-secondary.btn-sm.about-credit-btn',
                  {
                    href: link.href,
                    ...EXTERNAL_LINK,
                    'aria-label': creditLinkName(link, lang),
                  },
                  link.icon ? creditIcon(link.icon) : null,
                  creditLinkLabel(link, lang),
                  arrowIcon(),
                ),
              ),
            ),
          ),
        ),
        h(
          'div.about-closing',
          {},
          b.closing.map((row) =>
            h(
              'a.about-close-row',
              {
                href: row.href,
                ...(row.external ? { ...EXTERNAL_LINK, 'aria-label': `${row.prompt} ${row.label} (${b.newTab})` } : {}),
              },
              h('span.about-close-q', {}, row.prompt),
              h('span.about-close-a', {}, h('span.about-close-lbl', {}, row.label), h('span.about-close-circ', {}, arrowIcon())),
            ),
          ),
        ),
        siteFooter({ note: investors.trademark }),
      ),
    );

    /* ---------- Satire mode switcher (syncs #facts and #principles) ---------- */
    function setMode(next) {
      if (next === mode) return;
      mode = next;
      const corporate = mode === 'corporate';
      page.classList.toggle('is-corporate', corporate);
      for (const group of modeGroups) {
        group.querySelectorAll('.segmented-btn').forEach((btn) => {
          btn.setAttribute('aria-pressed', String(btn.dataset.value === mode));
        });
        glide(group, '[aria-pressed="true"]');
      }
      const modeInfo = c.principles.modes[mode];
      factsCue.textContent = modeInfo.caption;
      principlesCap.textContent = modeInfo.caption;

      factsIo.disconnect();
      cancelCountUps();
      const metrics = buildAboutMetrics(counts, mode, lang);
      // Remove every replay class first and force a single reflow, then restart them all: one
      // layout per click instead of one per fact and per card
      for (const f of factItems) f.cell.classList.remove('is-flip');
      for (const card of beliefCards) {
        card.mark.classList.remove('is-spin');
        card.bodyEl.classList.remove('is-swap');
      }
      void page.offsetWidth;
      factItems.forEach((f, i) => {
        const m = metrics[i];
        f.cell.classList.add('is-flip');
        f.valEl.textContent = m.value;
        f.valEl.dataset.final = m.value;
        f.labelEl.textContent = m.label;
      });

      cancelDecodes();
      activeDecodes = beliefCards.map((card, i) => {
        const copy = c.principles.beliefs[i][mode];
        if (corporate) card.mark.classList.add('is-spin');
        // Scrambling a whole paragraph re-flowed its lines every frame; the body cross-fades instead
        // and only the short title decodes
        card.bodyEl.textContent = copy.body;
        card.bodyEl.classList.add('is-swap');
        return decodeText(card.titleEl, copy.title, 480);
      });
    }

    page.append(heroSection, factsSection, storySection, principlesSection, backingSection, historySection, builderSection);
    mount(root, page);

    // Mount canvas scenes and scroll reveals after the DOM has layout geometry.
    installSpotlight();
    cleanups.push(mountHexField(heroCanvas, heroSection));
    const mosaicRaf = requestAnimationFrame(() => {
      rafs.delete(mosaicRaf);
      if (alive) cleanups.push(mountMosaic(mosaicCanvas, mosaicHost));
    });
    rafs.add(mosaicRaf);

    // Scroll reveals: content rests fully visible; only elements below the fold animate. The
    // observer fires while an element is still up to 20% of a screen below the fold, so its fade
    // starts out of sight: firing inside the viewport made visible cards blink out, then back in.
    if (!reducedMotion()) {
      const revealIo = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-reveal');
              revealIo.unobserve(entry.target);
            }
          }
        },
        // don't touch / a positive bottom margin is what keeps the start of the fade off screen
        { rootMargin: '0px 0px 20% 0px' },
      );
      page.querySelectorAll('.about-rv, .about-rvl').forEach((el) => {
        if (el.getBoundingClientRect().top > window.innerHeight) revealIo.observe(el);
      });
      cleanups.push(() => revealIo.disconnect());
    }

    // Looping decorations (scroll cue, progress pulse, vision glow, badge blink) pause while their
    // section is off screen, so scrolling the rest of the page does not keep them compositing
    const offscreenIo = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
    });
    page.querySelectorAll('section').forEach((sec) => offscreenIo.observe(sec));
    cleanups.push(() => offscreenIo.disconnect());

    cleanups.push(() => {
      clearJudgeTimers();
      cancelCountUps();
      cancelDecodes();
    });
  }

  return () => {
    alive = false;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    for (const id of rafs) cancelAnimationFrame(id);
    rafs.clear();
    for (const fn of cleanups) fn();
    cleanups.length = 0;
  };
}
