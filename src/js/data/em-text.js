/**
 * Highlight markup shared by every page head and the About page: a phrase wrapped in `**...**` is
 * drawn as a highlight (`<em>` on the About page, `<mark class="head-mark">` in a page head), the
 * rest as plain text nodes (never `innerHTML`). Pure: no DOM.
 * Unit-tested in tests/em-text.test.js and, through the re-export, tests/about.test.js.
 */

/** @typedef {{ text: string, em: boolean }} EmSegment */

/**
 * Splits a paragraph on its `**...**` markers into segments the view draws as text nodes, the
 * highlighted ones in a brighter span (Resend-style scanning, docs/research/ABOUT_REFERENCES.md).
 * @param {string} text
 * @returns {EmSegment[]} empty pieces are dropped
 * @throws {TypeError} when text is not a string (a missing paragraph must not render as "undefined")
 * @throws {Error} when a marker has no partner
 */
export function emSegments(text) {
  if (typeof text !== 'string') throw new TypeError(`emSegments needs a string, got ${typeof text}`);
  const parts = text.split('**');
  // An even number of markers splits into an odd number of parts
  if (parts.length % 2 === 0) throw new Error(`emSegments: unbalanced ** in "${text}"`);
  return parts.map((part, i) => ({ text: part, em: i % 2 === 1 })).filter((s) => s.text !== '');
}

/**
 * The same text with its markers removed: for an `aria-label`, a share text or a test.
 * @param {string} text
 * @returns {string}
 */
export function plainText(text) {
  return emSegments(text).map((s) => s.text).join('');
}

/**
 * How many highlighted phrases a text holds. A page head allows at most one (docs/DESIGN.md
 * "Page head": the highlight marks your position or your next step, never decoration).
 * @param {string} text
 * @returns {number}
 */
export function emCount(text) {
  return emSegments(text).filter((s) => s.em).length;
}
