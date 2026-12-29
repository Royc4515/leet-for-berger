import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NUDGE_RULES, NUDGE_COPY, NUDGE_COPY_HE, nudgeOnArrival, nudgeOnProblemStart, emptyNudgeState, normalizeNudgeState, nudgeAfterPractice, nudgeAfterSignIn, reminderOnResults, homeBanner, recordNudge, hideBanner } from '../src/js/data/nudges.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 10, 26, 12);
const ready = { support: 'ready', on: false, permission: 'default' };
const guest = { accounts: true, signedIn: false, push: ready };
const member = { accounts: true, signedIn: true, push: ready };
const fresh = emptyNudgeState();

test('nothing at all when accounts are not configured', () => {
  assert.equal(nudgeAfterPractice({ ...guest, accounts: false, state: fresh, now: NOW }), null);
  assert.equal(nudgeAfterPractice({ ...member, accounts: false, state: fresh, now: NOW }), null);
  assert.equal(nudgeAfterSignIn({ ...member, accounts: false, state: fresh }), null);
  assert.equal(homeBanner({ ...guest, accounts: false, hasProgress: true, state: fresh, now: NOW }), null);
});

test('after practice: a guest is asked to sign in, a member without reminders to turn them on', () => {
  assert.equal(nudgeAfterPractice({ ...guest, state: fresh, now: NOW }), 'signin');
  assert.equal(nudgeAfterPractice({ ...member, state: fresh, now: NOW }), 'push');
});

test('after practice a guest is asked at most 6 times, a day apart', () => {
  let s = recordNudge(fresh, 'signin', NOW);
  assert.equal(nudgeAfterPractice({ ...guest, state: s, now: NOW + 12 * HOUR }), null, 'not the same day');
  assert.equal(nudgeAfterPractice({ ...guest, state: s, now: NOW + DAY }), 'signin', 'again the next day');
  for (let i = 1; i < NUDGE_RULES.signin.max; i++) s = recordNudge(s, 'signin', NOW + i * DAY);
  assert.equal(s.signin.count, 6);
  assert.equal(nudgeAfterPractice({ ...guest, state: s, now: NOW + 60 * DAY }), null, 'never after the sixth');
});

test('on arrival a guest gets the corner card, at most once every 12 hours; never on a problem', () => {
  assert.equal(nudgeOnArrival({ ...guest, onProblem: false, state: fresh, now: NOW }), 'welcome', 'the very first visit');
  assert.equal(nudgeOnArrival({ ...guest, onProblem: true, state: fresh, now: NOW }), null, 'the problem dialog speaks there');
  assert.equal(nudgeOnArrival({ ...member, onProblem: false, state: fresh, now: NOW }), null, 'a member is never asked');
  assert.equal(nudgeOnArrival({ ...guest, accounts: false, onProblem: false, state: fresh, now: NOW }), null);
  const s = recordNudge(fresh, 'welcome', NOW);
  assert.equal(nudgeOnArrival({ ...guest, onProblem: false, state: s, now: NOW + 11 * HOUR }), null);
  assert.equal(nudgeOnArrival({ ...guest, onProblem: false, state: s, now: NOW + 12 * HOUR }), 'welcome');
  // No limit on the count: a guest who keeps coming back keeps being asked, twice a day at most.
  let many = fresh;
  for (let i = 0; i < 50; i++) many = recordNudge(many, 'welcome', NOW - 30 * DAY);
  assert.equal(nudgeOnArrival({ ...guest, onProblem: false, state: many, now: NOW }), 'welcome');
});

test('opening a problem asks a guest to sign in first, at most once every 4 hours', () => {
  assert.equal(nudgeOnProblemStart({ ...guest, state: fresh, now: NOW }), 'problem');
  assert.equal(nudgeOnProblemStart({ ...member, state: fresh, now: NOW }), null);
  assert.equal(nudgeOnProblemStart({ ...guest, accounts: false, state: fresh, now: NOW }), null);
  const s = recordNudge(fresh, 'problem', NOW);
  assert.equal(nudgeOnProblemStart({ ...guest, state: s, now: NOW + 3 * HOUR }), null, 'not on the next problem');
  assert.equal(nudgeOnProblemStart({ ...guest, state: s, now: NOW + 4 * HOUR }), 'problem');
  // The offers keep separate logs: the arrival card does not use up the problem dialog.
  assert.equal(nudgeOnProblemStart({ ...guest, state: recordNudge(fresh, 'welcome', NOW), now: NOW }), 'problem');
});

test('a member without reminders is asked at most 4 times, a week apart', () => {
  let s = recordNudge(fresh, 'push', NOW);
  assert.equal(nudgeAfterPractice({ ...member, state: s, now: NOW + 6 * DAY }), null);
  assert.equal(nudgeAfterPractice({ ...member, state: s, now: NOW + 7 * DAY }), 'push');
  for (let i = 1; i < NUDGE_RULES.push.max; i++) s = recordNudge(s, 'push', NOW + 7 * i * DAY);
  assert.equal(nudgeAfterPractice({ ...member, state: s, now: NOW + 365 * DAY }), null);
});

test('reminders are never offered once on, once the browser refused, or where push cannot work', () => {
  for (const push of [{ ...ready, on: true }, { ...ready, permission: 'denied' }, { ...ready, support: 'unsupported' }]) {
    assert.equal(nudgeAfterPractice({ ...member, push, state: fresh, now: NOW }), null, JSON.stringify(push));
    assert.equal(nudgeAfterSignIn({ ...member, push, state: fresh }), null);
    assert.equal(homeBanner({ ...member, push, hasProgress: true, state: fresh, now: NOW }), null);
  }
  // An iPhone in Safari: offered, the dialog shows how to add the site to the Home Screen.
  assert.equal(nudgeAfterPractice({ ...member, push: { ...ready, support: 'install' }, state: fresh, now: NOW }), 'push');
});

test('right after a sign-in the dialog offered, reminders come at once, gap or not, within the count', () => {
  const s = recordNudge(fresh, 'push', NOW);
  assert.equal(nudgeAfterSignIn({ ...member, state: s }), 'push');
  assert.equal(nudgeAfterSignIn({ ...guest, state: fresh }), null, 'still signed out: nothing');
  let full = fresh;
  for (let i = 0; i < NUDGE_RULES.push.max; i++) full = recordNudge(full, 'push', NOW);
  assert.equal(nudgeAfterSignIn({ ...member, state: full }), null);
});

test('the home banner: reminders for a member, sign-in for a guest with something to save; its X hides it a week', () => {
  assert.equal(homeBanner({ ...member, hasProgress: false, state: fresh, now: NOW }), 'push');
  assert.equal(homeBanner({ ...guest, hasProgress: false, state: fresh, now: NOW }), null, 'a first visit gets no banner');
  assert.equal(homeBanner({ ...guest, hasProgress: true, state: fresh, now: NOW }), 'signin');
  const hidden = hideBanner(fresh, 'push', NOW);
  assert.equal(homeBanner({ ...member, hasProgress: true, state: hidden, now: NOW + 6 * DAY }), null);
  assert.equal(homeBanner({ ...member, hasProgress: true, state: hidden, now: NOW + 7 * DAY }), 'push');
  // Hiding one banner leaves the other.
  assert.equal(homeBanner({ ...guest, hasProgress: true, state: hidden, now: NOW }), 'signin');
  // The banner is not limited by the dialogs' counts: it is the always-there way in.
  let full = fresh;
  for (let i = 0; i < NUDGE_RULES.push.max; i++) full = recordNudge(full, 'push', NOW);
  assert.equal(homeBanner({ ...member, hasProgress: true, state: full, now: NOW }), 'push');
});

test('stored state: malformed values become an empty state; nothing is mutated', () => {
  assert.deepEqual(normalizeNudgeState(null), fresh);
  assert.deepEqual(normalizeNudgeState('x'), fresh);
  assert.deepEqual(normalizeNudgeState({ signin: { count: -2, at: 'x' }, push: { count: 2, at: 5 }, bannerHiddenUntil: { push: 9 } }), { signin: { count: 0, at: 0 }, push: { count: 2, at: 5 }, welcome: { count: 0, at: 0 }, problem: { count: 0, at: 0 }, bannerHiddenUntil: { signin: 0, push: 9 } });
  const before = JSON.stringify(fresh);
  recordNudge(fresh, 'signin', NOW);
  hideBanner(fresh, 'push', NOW);
  assert.equal(JSON.stringify(fresh), before);
});

test('copy follows the voice: no em dashes, no exclamation marks', () => {
  const walk = (o) => Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : walk(v)));
  for (const s of [...walk(NUDGE_COPY), ...walk(NUDGE_COPY_HE)]) {
    assert.ok(!/[—–]/.test(s), s);
    assert.ok(!s.includes('!'), s);
  }
});

test('every offer is written in both languages, key for key, the perks in the same order', () => {
  const shape = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? 'string' : Array.isArray(v) ? v.map((x) => x.id) : shape(v)]));
  assert.deepEqual(shape(NUDGE_COPY_HE), shape(NUDGE_COPY));
  assert.deepEqual(NUDGE_COPY.auth.perks.map((p) => p.id), ['sync', 'mentor', 'board', 'github']);
});

test('after the daily quiz, the results offer reminders in place: no push dialog on top, a guest still gets the sign-in one', () => {
  assert.equal(nudgeAfterPractice({ ...member, state: fresh, now: NOW, offeredInline: true }), null);
  assert.equal(nudgeAfterPractice({ ...guest, state: fresh, now: NOW, offeredInline: true }), 'signin');
});

test('reminderOnResults: a one-tap offer for a signed-in player whose device can take push', () => {
  assert.equal(reminderOnResults(member), 'offer');
  assert.equal(reminderOnResults({ ...member, push: { ...ready, on: true } }), 'on', 'already on: say so, offer nothing');
  assert.equal(reminderOnResults({ ...member, push: { ...ready, support: 'install' } }), 'install', 'an iPhone in Safari: the Home Screen guide first');
  assert.equal(reminderOnResults({ ...member, push: { ...ready, permission: 'denied' } }), null, 'a refusal is final');
  assert.equal(reminderOnResults({ ...member, push: { ...ready, support: 'unsupported' } }), null);
  assert.equal(reminderOnResults({ ...member, push: { ...ready, support: 'update' } }), null);
  assert.equal(reminderOnResults(guest), null, 'a guest is asked to sign in first');
  assert.equal(reminderOnResults({ ...member, accounts: false }), null);
});
