/**
 * Fetch loader for collections.json (classic list collections, src/js/data/collections.js), read
 * by the Problems page only when a visitor picks a collection, so the page's first load stays as
 * it was (ADR 0008).
 */

let collectionsPromise = null;

/**
 * Every collection, fetched once per page load.
 * @returns {Promise<Record<string, import('./collections.js').Collection>|null>} null when the fetch fails
 */
export function loadCollections() {
  collectionsPromise ??= fetch(new URL('./collections.json', import.meta.url))
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((data) => {
      // Only cache a successful response, so picking the collection again retries the network.
      if (!data) collectionsPromise = null;
      return data;
    });
  return collectionsPromise;
}
