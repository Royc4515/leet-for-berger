// The site language follows the account (owner's request): the choice made last wins, a device
// that never chose follows the account, and a language from the account reloads the page only on
// its first sync, never mid-work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSiteLang, mergeSiteLang, readSiteLang, writeSiteLang, reloadForLang, SITE_LANG_KEY, SITE_LANG_AT_KEY } from '../src/js/state/site-lang.js';

const memory = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
};
const T1 = '2026-12-01T08:00:00.000Z';
const T2 = '2026-12-01T09:00:00.000Z';

test('normalizeSiteLang keeps a real choice and drops junk', () => {
  assert.deepEqual(normalizeSiteLang({ lang: 'he', at: T1 }), { lang: 'he', at: T1 });
  for (const junk of [null, 'en', { lang: 'fr', at: T1 }, { lang: 'en' }, { lang: 'en', at: '' }, { lang: 'en', at: 5 }]) assert.equal(normalizeSiteLang(junk), null);
});

test('mergeSiteLang: the choice made last wins on either side; a tie keeps this device; idempotent', () => {
  const he = { lang: 'he', at: T1 };
  const en = { lang: 'en', at: T2 };
  assert.deepEqual(mergeSiteLang(he, en), en, 'the account chose later');
  assert.deepEqual(mergeSiteLang(en, he), en, 'this device chose later');
  assert.deepEqual(mergeSiteLang(null, he), he, 'a device that never chose follows the account');
  assert.deepEqual(mergeSiteLang(he, null), he, 'an account with no choice takes this device\'s');
  assert.equal(mergeSiteLang(null, null), null);
  assert.deepEqual(mergeSiteLang({ lang: 'en', at: T1 }, he), { lang: 'en', at: T1 }, 'a tie keeps this device');
  assert.deepEqual(mergeSiteLang(en, en), en);
  assert.deepEqual(mergeSiteLang(he, { lang: 'xx', at: T2 }), he, 'junk from the server is ignored');
});

test('readSiteLang: no choice is null; an undated old choice loses to any dated one', () => {
  assert.equal(readSiteLang(memory()), null);
  assert.deepEqual(readSiteLang(memory({ [SITE_LANG_KEY]: 'en', [SITE_LANG_AT_KEY]: T1 })), { lang: 'en', at: T1 });
  const old = readSiteLang(memory({ [SITE_LANG_KEY]: 'he' }));
  assert.equal(old.lang, 'he');
  assert.deepEqual(mergeSiteLang(old, { lang: 'en', at: T1 }), { lang: 'en', at: T1 });
  assert.equal(readSiteLang({ getItem: () => { throw new Error('blocked'); } }), null);
});

test('writeSiteLang stores the pair, and a read gives it back; null writes nothing', () => {
  const s = memory();
  writeSiteLang({ lang: 'he', at: T2 }, s);
  assert.deepEqual(readSiteLang(s), { lang: 'he', at: T2 });
  const empty = memory();
  writeSiteLang(null, empty);
  assert.equal(empty.map.size, 0);
});

test('reloadForLang: only on the first sync, only for another language, never in a session', () => {
  const v = { lang: 'en', at: T2 };
  assert.equal(reloadForLang({ value: v, shown: 'he', firstSync: true, inSession: false, stored: v }), true);
  assert.equal(reloadForLang({ value: v, shown: 'en', firstSync: true, inSession: false, stored: v }), false, 'already shown');
  assert.equal(reloadForLang({ value: v, shown: 'he', firstSync: false, inSession: false, stored: v }), false, 'mid-work: waits for the next page');
  assert.equal(reloadForLang({ value: v, shown: 'he', firstSync: true, inSession: true, stored: v }), false, 'never in a timed session');
  assert.equal(reloadForLang({ value: null, shown: 'he', firstSync: true, inSession: false, stored: v }), false);
  // Storage blocked: the write did not stick, so a reload would loop.
  assert.equal(reloadForLang({ value: v, shown: 'he', firstSync: true, inSession: false, stored: null }), false);
  assert.equal(reloadForLang({ value: v, shown: 'he', firstSync: true, inSession: false, stored: { lang: 'he', at: T1 } }), false);
});
