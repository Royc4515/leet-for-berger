/**
 * Fetch loader for topic guides: one JSON file per topic (src/js/data/guides/<topic>.json, both
 * languages; data/guides.js says what it holds). A guide loads when its page opens, once per page
 * load, as the quiz loads its topics (quiz-loader.js).
 */

const cache = new Map();

/**
 * One topic's guide.
 * @param {string} topic
 * @returns {Promise<object>} rejects when the fetch fails
 */
export function loadGuide(topic) {
  if (!cache.has(topic)) {
    const p = fetch(new URL(`./guides/${topic}.json`, import.meta.url)).then((r) => {
      if (!r.ok) throw new Error(`guide ${topic}: HTTP ${r.status}`);
      return r.json();
    });
    // A failed fetch must not stay cached: the next attempt (after reconnecting) retries.
    p.catch(() => cache.delete(topic));
    cache.set(topic, p);
  }
  return cache.get(topic);
}
