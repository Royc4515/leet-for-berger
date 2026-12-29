import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { USER_KEYS, USER_KEY_PREFIXES, isUserKey, clearUserData } from '../src/js/state/user-data.js';
import { createStore, emptyState, recordSubmission } from '../src/js/state/progress.js';

function fakeStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    keys: () => [...m.keys()],
  };
}

test('clearUserData removes progress, last sessions, every draft with its edit time and notifications, and nothing else', () => {
  const st = fakeStorage({
    'lfb:progress:v1': '{}',
    'lfb:last-sessions:v1': '{"interview":null,"battle":null}',
    'lfb:draft:v1:two-sum:js': 'a',
    'lfb:draft:v1:two-sum:python': 'b',
    'lfb:draft:v1:other:go': 'c',
    'lfb:draft-at:v1:two-sum:js': '2026-11-20T10:00:00.000Z',
    'lfb:notifications:v1': '{"version":1,"settings":{},"dismissed":{"unfinished:two-sum:2026-11-20":"2026-11-23"}}',
    'lfb:lang': 'python',
    'lfb:split:x': '0.4',
    unrelated: '1',
  });
  const removed = clearUserData(st);
  assert.equal(removed.length, 7);
  assert.deepEqual(st.keys().sort(), ['lfb:lang', 'lfb:split:x', 'unrelated']);
});

test('clearUserData tolerates a missing or throwing storage', () => {
  assert.deepEqual(clearUserData(null), []);
  assert.deepEqual(
    clearUserData({
      get length() {
        throw new Error('blocked');
      },
    }),
    [],
  );
});

test('store.reset returns to an empty guest state and notifies subscribers', () => {
  const store = createStore(recordSubmission(emptyState(), { problemId: 'p', accepted: true, now: new Date('2026-01-01T00:00:00Z') }));
  let seen = null;
  store.subscribe((s) => (seen = s));
  store.reset();
  assert.deepEqual(store.get(), emptyState());
  assert.deepEqual(seen, emptyState());
});

// Guard against a forgotten store: every localStorage key literal in src/js must be either listed
// as user data or named here as a device preference.
test('every persisted lfb: key is user data or a known device preference', () => {
  // lfb:tours:v1 records which guided tours this device has shown (state/tours.js).
  // lfb:quiz-lang is the language the quiz is shown in; lfb:theme and lfb:code-theme are the site and
  // code themes (theme-boot.js, ui/theme.js).
  // lfb:map-view (Map or List) is a layout choice; lfb:counted:v1 is a sessionStorage memory of
  // the numbers browse pages counted up this session (ui/count-once.js), gone when the tab closes.
  // lfb:celebrated:v1 is which completions this device has already burst for (ui/celebrate.js).
  // lfb:return-to is the route a sign-in started from, read once when the provider sends the user back.
  // lfb:nudges:v1 is which sign-in and reminders offers this device has shown (ui/nudges.js);
  // lfb:nudge-signin a per-tab flag for a sign-in such an offer started. lfb:site-lang is the site's
  // language (lang-boot.js), a device choice like the theme. lfb:feedback-after-signin is a per-tab
  // flag for a sign-in the feedback dialog started (ui/feedback.js), so the form opens on return.
  // lfb:site-lang-at is when the site language was chosen: the account keeps the choice made last (state/site-lang.js).
  const DEVICE_PREFS = ['lfb:site-lang-at', 'lfb:lang', 'lfb:theme', 'lfb:code-theme', 'lfb:split:x', 'lfb:split:y', 'lfb:about-open', 'lfb:map-view', 'lfb:counted:v1', 'lfb:celebrated:v1', 'lfb:tours:v1', 'lfb:quiz-lang', 'lfb:return-to', 'lfb:nudges:v1', 'lfb:nudge-signin', 'lfb:site-lang', 'lfb:feedback-after-signin', 'lfb:guide-code'];
  const files = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (f === 'problems') continue; // problem content, no storage
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.js')) files.push(p);
    }
  };
  walk('src/js');
  const found = new Set();
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/['"`](lfb:[\w:.-]*)/g)) found.add(m[1]);
  assert.ok(found.size >= 4, 'scan found the known keys');
  for (const k of found) {
    const ok = DEVICE_PREFS.includes(k) || USER_KEYS.includes(k) || USER_KEY_PREFIXES.some((p) => k.startsWith(p) || p.startsWith(k));
    assert.ok(ok, `${k} is persisted but not in state/user-data.js (add it there, or to DEVICE_PREFS if it is not about the user)`);
  }
  assert.ok(isUserKey('lfb:progress:v1') && isUserKey('lfb:draft:v1:a:b') && !isUserKey('lfb:lang'));
});
