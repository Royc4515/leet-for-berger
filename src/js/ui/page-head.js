/**
 * The shared browse-page head (docs/DESIGN.md "Page head"): an eyebrow with a fact, the page name
 * set in the display face, one line of context and at most one row of actions. It brings the
 * About page's display type to every browse page while keeping the same `header.page-head`
 * markup, so the tours, the e2e test and the existing layout rules keep finding it.
 *
 * The context line may hold one `**...**` highlight, drawn as text nodes (never `innerHTML`). The
 * highlight is amber, and amber only ever means what to do now, so it marks your position or your
 * next step ("Next up: Ticket Queue"), never decoration; more than one throws.
 *
 * Loaded with the views that use it (dynamic imports), so it stays out of the startup graph.
 */
import { h } from './dom.js';
import { emSegments, emCount } from '../data/em-text.js';

/**
 * Draws a line of copy with its optional `**...**` highlight as text nodes and one `<mark>`.
 * The one-highlight rule lives here, so a view that re-renders a live context line keeps it too.
 * @param {string} text
 * @returns {Array<string|HTMLElement>}
 * @throws {Error} when the text holds more than one highlight
 */
export function highlightText(text) {
  if (emCount(text) > 1) throw new Error(`pageHead: at most one highlight in "${text}"`);
  return emSegments(text).map((seg) => (seg.em ? h('mark.head-mark', {}, seg.text) : seg.text));
}

/**
 * The context line: a string (with its highlight), a live `<p>` a view keeps updating (used as
 * it is, so a `<p>` never lands inside another), or any other node wrapped in `p.page-sub`.
 * @param {string|Node} sub
 * @returns {HTMLElement}
 */
function subLine(sub) {
  if (typeof sub === 'string') return h('p.page-sub', {}, highlightText(sub));
  if (sub instanceof HTMLElement && sub.tagName === 'P') {
    sub.classList.add('page-sub');
    return sub;
  }
  return h('p.page-sub', {}, sub);
}

/**
 * Builds a browse page's head.
 * @param {{
 *   eyebrow?: string|Node|null,
 *   title: string|Node|Array<string|Node|null>,
 *   sub?: string|Node|null,
 *   extras?: Array<Node|null>|Node|null,
 *   actions?: Array<Node|null>|Node|null,
 *   motif?: boolean,
 *   className?: string,
 * }} opts
 *   eyebrow: the fact above the title; title: the page name (the page's only h1), or its parts
 *   (a name and a mark); sub: the context line, a string may hold one `**...**` highlight, a `<p>`
 *   is used as it is;
 *   extras: nodes after the title inside the text block (a tour replay button);
 *   actions: the controls on the far side; motif: the static hex lattice behind the head (off on
 *   the map, which is all hexes already); className: extra classes, space separated.
 * @returns {HTMLElement}
 * @throws {Error} when the context line holds more than one highlight
 */
export function pageHead({ eyebrow = null, title, sub = null, extras = null, actions = null, motif = true, className = '' }) {
  const classes = ['page-head', 'page-head-display', motif ? 'has-motif' : '', ...className.split(/\s+/)].filter(Boolean);
  const actionList = [actions].flat().filter(Boolean);
  return h(
    `header.${classes.join('.')}`,
    {},
    h(
      'div.page-head-text',
      {},
      eyebrow ? h('span.eyebrow.head-eyebrow', {}, eyebrow) : null,
      h('h1.head-title', {}, title),
      extras,
      sub ? subLine(sub) : null,
    ),
    actionList.length ? h('div.page-head-actions', {}, actionList) : null,
  );
}
