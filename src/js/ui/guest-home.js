/**
 * The guest home (docs/archive/SITEWIDE_LOOK_PLAN.md D7): a display headline that rises word by word, the
 * learning path as the one primary step, and the 15-case judge preview lighting once. Copy and
 * timing are pure (data/guest-home.js); this module only draws them. Loaded with the Problems page,
 * so it stays out of the startup graph.
 */
import { h, pageLang } from './dom.js';
import { reducedMotion } from './motion.js';
import { firstThisSession } from './count-once.js';
import { guestCopy, judgeCells } from '../data/guest-home.js';

/**
 * The guest home block. Its entrance plays the first time this browser session draws it, never
 * under reduced motion; afterwards the block appears already settled.
 * @returns {HTMLElement}
 */
export function guestHome() {
  const copy = guestCopy(pageLang());
  // Ask the memory only when motion is allowed, so reduced motion does not use up the entrance.
  const entering = !reducedMotion() && firstThisSession('entrance:guest-home');
  const words = copy.title.split(/\s+/);
  const cells = judgeCells();
  return h(
    `section.guest-home${entering ? '.is-entering' : ''}`,
    { 'aria-labelledby': 'guest-home-title' },
    h(
      'div.guest-copy',
      {},
      h(
        'h2.guest-title',
        { id: 'guest-home-title' },
        words.map((word, i) => [i ? ' ' : '', h('span.guest-word', {}, h('span', { style: { '--i': String(i) } }, word))]),
      ),
      h('p.guest-sub', {}, copy.sub),
      h(
        'div.guest-actions',
        {},
        h('a.btn.btn-primary', { href: '#/path' }, copy.primary),
        h('a.btn.btn-secondary', { href: '#/map' }, copy.secondary),
      ),
    ),
    h(
      'figure.judge-preview',
      {},
      h(
        // A div, not a list: role="img" is not allowed on <ol> (ARIA in HTML).
        'div.judge-cells',
        { role: 'img', 'aria-label': copy.preview },
        cells.map((c) => h(`span.judge-cell.is-${c.kind}`, { style: { '--i': String(c.index) } })),
      ),
      h(
        'figcaption.judge-legend',
        {},
        h('span.judge-key.is-visible', {}, h('strong', {}, copy.visible), ` ${copy.visibleNote}`),
        h('span.judge-key.is-hidden', {}, h('strong', {}, copy.hidden), ` ${copy.hiddenNote}`),
      ),
    ),
  );
}
