/**
 * Classic list collections (docs/GAP_PLAN.md part 5, owner's decision D5): "Blind 75", "NeetCode
 * 150" and the like shown as collections of our own problems, with the classic name in small type
 * beside our title. Pure: built at content time by scripts/content/build-meta.mjs into
 * collections.json, read by the Problems page through collection-loader.js. Unit-tested in
 * tests/collections.test.js.
 *
 * A classic problem is on the site when the index links it to one of our problems (contentId), or
 * when it is the same problem on another platform (equivalent). It counts as a close version when
 * a sibling in its family is on the site instead (content/families.json): same core idea, one
 * twist apart. Anything else is not here yet, and the page says so by name.
 */

/** The collections the Problems page offers, in menu order. Names are proper nouns: not translated. */
export const COLLECTIONS = Object.freeze([
  { id: 'blind75', title: 'Blind 75' },
  { id: 'neetcode150', title: 'NeetCode 150' },
  { id: 'top-interview-150', title: 'Top Interview 150' },
  { id: 'codility-lessons', title: 'Codility Lessons' },
]);

/**
 * @typedef {{ number: number|null, title: string, close: boolean }} ClassicName
 * @typedef {{ id: string, classic: ClassicName[] }} CollectionRow one of our problems and the classic problems it covers
 * @typedef {{ number: number|null, title: string, url: string|null }} MissingProblem
 * @typedef {{ total: number, rows: CollectionRow[], missing: MissingProblem[] }} Collection
 */

const byNumber = (a, b) => (a.number ?? Infinity) - (b.number ?? Infinity) || a.title.localeCompare(b.title);
const classicNumber = (r) => (r.platform === 'leetcode' ? r.number ?? null : null);

/**
 * Builds every collection from the problem index.
 * @param {object[]} records index records (content/index/problems.json)
 * @param {{ members: { slug: string }[] }[]} families content/families.json, canonical member first
 * @param {Set<string>|null} [shipped] ids of problems a visitor can open; a planned problem does not count
 * @param {readonly { id: string }[]} [collections] which lists to build
 * @returns {Record<string, Collection>}
 */
export function buildCollections(records, families, shipped = null, collections = COLLECTIONS) {
  const onSite = (r) => Boolean(r?.contentId) && (!shipped || shipped.has(r.contentId));
  const bySlug = new Map(records.map((r) => [r.slug, r]));
  const familyOf = new Map();
  for (const f of families) for (const m of f.members) familyOf.set(m.slug, f);

  /** Our problem for a classic one: [contentId, close] or null. */
  const coverOf = (r) => {
    if (onSite(r)) return [r.contentId, false];
    const eq = r.equivalent ? bySlug.get(r.equivalent) : null;
    if (onSite(eq)) return [eq.contentId, false];
    // The canonical member first, so every version of a family points at the same problem.
    const sibling = familyOf.get(r.slug)?.members.map((m) => bySlug.get(m.slug)).find(onSite);
    return sibling ? [sibling.contentId, true] : null;
  };

  /** @type {Record<string, Collection>} */
  const out = {};
  for (const { id } of collections) {
    const members = records.filter((r) => r.lists?.includes(id));
    const rows = new Map();
    const missing = [];
    for (const r of members) {
      const cover = coverOf(r);
      const name = { number: classicNumber(r), title: r.title };
      if (!cover) {
        missing.push({ ...name, url: r.url ?? null });
        continue;
      }
      const [contentId, close] = cover;
      if (!rows.has(contentId)) rows.set(contentId, { id: contentId, classic: [] });
      rows.get(contentId).classic.push({ ...name, close });
    }
    for (const row of rows.values()) row.classic.sort(byNumber);
    out[id] = {
      total: members.length,
      // In the classic list's numbering, the way people who know the list look for a problem.
      rows: [...rows.values()].sort((a, b) => byNumber(a.classic[0], b.classic[0])),
      missing: missing.sort(byNumber),
    };
  }
  return out;
}

/**
 * The counts a collection's summary line shows. Each classic problem counts once: on the site,
 * as a close version, or not here yet.
 * @param {Collection} c
 * @returns {{ total: number, here: number, close: number, missing: number }}
 */
export function collectionSummary(c) {
  let here = 0;
  let close = 0;
  for (const row of c.rows) for (const n of row.classic) n.close ? close++ : here++;
  return { total: c.total, here, close, missing: c.missing.length };
}

/**
 * The summary line, in the page's language: "52 of 75 here, 10 more as a close version".
 * @param {string} title the collection's name
 * @param {{ total: number, here: number, close: number }} s from collectionSummary
 * @param {'en'|'he'} lang
 * @returns {string}
 */
export function summaryText(title, s, lang) {
  if (lang === 'he') {
    const close = s.close ? (s.close === 1 ? ', ועוד אחת כגרסה קרובה' : `, ועוד ${s.close} כגרסה קרובה`) : '';
    return `${title}: ${s.here} מתוך ${s.total} באתר${close}`;
  }
  const close = s.close ? `, ${s.close} more as a close version` : '';
  return `${title}: ${s.here} of ${s.total} here${close}`;
}

/**
 * A classic problem's name as the row shows it: "1. Two Sum", or the bare title off LeetCode.
 * @param {ClassicName|MissingProblem} n
 * @returns {string}
 */
export function classicLabel(n) {
  return n.number ? `${n.number}. ${n.title}` : n.title;
}
