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
 * @param {string} text
 * @returns {Array<string|HTMLElement>}
 */
export function highlightText(text) {
  return emSegments(text).map((seg) => (seg.em ? h('mark.head-mark', {}, seg.text) : seg.text));
}

/**
 * Builds a browse page's head.
 * @param {{
 *   eyebrow?: string|Node|null,
 *   title: string|Node,
 *   sub?: string|Node|null,
 *   extras?: Array<Node|null>|Node|null,
 *   actions?: Array<Node|null>|Node|null,
 *   motif?: boolean,
 *   className?: string,
 * }} opts
 *   eyebrow: the fact above the title; title: the page name (the page's only h1);
 *   sub: the context line, a string may hold one `**...**` highlight;
 *   extras: nodes after the title inside the text block (a tour replay button);
 *   actions: the controls on the far side; motif: the static hex lattice behind the head (off on
 *   the map, which is all hexes already); className: extra classes, space separated.
 * @returns {HTMLElement}
 * @throws {Error} when the context line holds more than one highlight
 */
export function pageHead({ eyebrow = null, title, sub = null, extras = null, actions = null, motif = true, className = '' }) {
  if (typeof sub === 'string' && emCount(sub) > 1) throw new Error(`pageHead: at most one highlight in "${sub}"`);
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
      sub ? h('p.page-sub', {}, typeof sub === 'string' ? highlightText(sub) : sub) : null,
    ),
    actionList.length ? h('div.page-head-actions', {}, actionList) : null,
  );
}
