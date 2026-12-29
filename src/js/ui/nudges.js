/**
 * The sign-in and reminders offers (owner's request: get guests into an account as early as
 * possible; rules and copy in data/nudges.js): a small card in the corner on arrival, a dialog in
 * the middle of the screen when a problem opens and after an Accepted solve or a finished quiz,
 * and the banner on the Problems page. Never inside a session, never over another dialog, and a
 * page's first-visit tour always goes first.
 *
 * Reminders are turned on from a button: the permission prompt must come from the tap itself
 * (auth/push-client.js `enable`), so the push client is loaded before the button can be pressed.
 * Loaded by main.js after the first page, so it is not a startup module.
 */
import { h, toast, tr, siteLang } from './dom.js';
import { providerButtons } from './auth-buttons.js';
import { nudgeCopy, emptyNudgeState, normalizeNudgeState, nudgeAfterPractice, nudgeAfterSignIn, nudgeOnArrival, nudgeOnProblemStart, homeBanner, recordNudge, hideBanner, reminderOnResults } from '../data/nudges.js';
import { tourForRoute } from '../data/tour-routes.js';
import { loadSeen, hasSeen } from '../state/tours.js';

/** Which offers this device has shown, and banners hidden (a device preference, like the tours). */
const STATE_KEY = 'lfb:nudges:v1';
/** Set when a sign-in starts from an offer: back from the provider, reminders are offered next. */
const AFTER_SIGNIN_KEY = 'lfb:nudge-signin';
/** Fired when an offer changes what the banner should show. */
const CHANGED = 'nudges:changed';
/** After an Accepted verdict the burst plays first; the dialog follows it. */
const AFTER_PRACTICE_MS = 1400;
/** The corner card waits for the page to settle; the problem dialog for the editor to appear. */
const ARRIVAL_MS = 1200;
const PROBLEM_MS = 700;
/** A due tour gets this long to open (tour.js waits up to 4 s for its targets) before an offer goes ahead. */
const TOUR_GRACE_MS = 6000;
const POLL_MS = 300;
const PROBLEM_ROUTE = /^#\/problem\/[\w-]+(?:\/company)?$/;
/** Pages that need no corner card: the profile has its own sign-in, and a session never shows one. */
const NO_WELCOME_ROUTE = /^#\/(?:me|interview|battle)$/;

function loadState() {
  try {
    return normalizeNudgeState(JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null'));
  } catch {
    return emptyNudgeState();
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    /* storage blocked: the offer may come again, which is harmless */
  }
  dispatchEvent(new CustomEvent(CHANGED));
}

const update = (fn) => saveState(fn(loadState()));

/** The offers' copy in the site language (shell copy: dialogs and the banner both follow it). */
const copyNow = () => nudgeCopy(siteLang());

/** The push client, loaded once; null when accounts are off. */
let clientPromise = null;
function pushClient(account) {
  if (!account?.config?.enabled) return Promise.resolve(null);
  clientPromise ??= import('../auth/push-client.js').then((m) => m.createPushClient({ account }));
  return clientPromise;
}

/** What the rules need to know about this device's reminders. */
async function pushFacts(client) {
  if (!client) return { support: 'unsupported', on: false, permission: 'default' };
  return { support: client.support(), on: await client.isOn(), permission: client.permission() };
}

async function facts(account) {
  const client = await pushClient(account);
  const s = account?.get() ?? { status: 'off' };
  return { client, accounts: Boolean(account?.config?.enabled) && s.status !== 'off', signedIn: s.status === 'signed-in', push: await pushFacts(client) };
}

/** No offer inside a session or a quiz in play, over another dialog, or while a tour explains the page. */
const busy = () => document.body.classList.contains('lockdown') || document.body.classList.contains('quiz-playing') || Boolean(document.querySelector('dialog[open]'));

/**
 * Turns reminders on from a tap. Must be called straight from the click handler (see top).
 * @returns {Promise<'on'|'denied'|'dismissed'|'error'>}
 */
async function turnOnReminders(client) {
  try {
    const res = await client.enable();
    if (!res.ok) return res.reason;
    toast(copyNow().push.done, 'success');
    // The whole way a reminder goes, as the profile's switch does: proof that it works.
    client.test().catch(() => {});
    dispatchEvent(new CustomEvent(CHANGED));
    return 'on';
  } catch (err) {
    toast(err?.message || tr('Reminders are unavailable right now.', 'התזכורות לא זמינות כרגע.'), 'error');
    return 'error';
  }
}

/** Opens the profile at its reminders, where the iPhone guide and the full settings live. */
function openReminderSettings() {
  location.hash = '#/me';
  // The profile renders on the next route; its reminders section is then in place.
  setTimeout(() => document.getElementById('profile-reminders')?.scrollIntoView({ block: 'start' }), 300);
}

/** Starts a sign-in from an offer; back from the provider, reminders are offered next. */
function startSignIn(account, provider) {
  try {
    sessionStorage.setItem(AFTER_SIGNIN_KEY, '1');
  } catch {
    /* storage blocked: reminders are offered after the next solve instead */
  }
  account.signIn(provider);
}

/** A small padlock before the trust line (decorative). */
function lockMark() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'auth-trust-mark');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('d', 'M12 1a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V11a2 2 0 0 0-2-2h-1V6a5 5 0 0 0-5-5Zm-3 8V6a3 3 0 1 1 6 0v3H9Zm3 4a2 2 0 0 1 1 3.73V19h-2v-2.27A2 2 0 0 1 12 13Z');
  svg.append(path);
  return svg;
}

/**
 * The sign-in body shared by the problem and after-practice dialogs: what an account gives, the
 * providers' own buttons, and why the step is safe.
 * @param {any} account
 */
function signInBody(account) {
  const auth = copyNow().auth;
  return [
    h('ul.auth-perks', {}, auth.perks.map((p) => h('li', { dataset: { perk: p.id } }, h('span.auth-perk-mark', { 'aria-hidden': 'true' }), h('span', {}, p.text)))),
    providerButtons({ onPick: (provider) => startSignIn(account, provider) }),
    h('p.auth-trust', {}, lockMark(), h('span', {}, auth.trust, ' ', h('a', { href: 'privacy.html' }, auth.privacy))),
  ];
}

/**
 * The dialog for one offer. Atlas keeps dialogs for decisions; this is the owner's one exception:
 * an offer at a natural pause, so it is seen (docs/DESIGN.md, Offer).
 * @param {'signin'|'problem'|'push'} kind
 * @param {{ account: any, client: any, support: string }} deps
 */
function openDialog(kind, { account, client, support }) {
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const copy = copyNow()[kind];
  const auth = kind === 'signin' || kind === 'problem';
  const body = h('p', { id: 'nudge-body' }, copy.body);
  const actions = h('div.modal-actions.nudge-actions');
  const dlg = h(
    `dialog.modal.nudge${auth ? '.nudge-auth' : ''}`,
    { 'aria-labelledby': 'nudge-title', 'aria-describedby': 'nudge-body', dataset: { nudge: kind } },
    h(
      'div.modal-card',
      {},
      auth ? h('div.nudge-head', {}, h('span.nudge-mark', { 'aria-hidden': 'true' }), h('span.nudge-eyebrow', {}, copy.eyebrow)) : h('span.nudge-mark', { 'aria-hidden': 'true' }),
      h('h2#nudge-title', {}, copy.title),
      body,
      auth ? signInBody(account) : null,
      actions,
    ),
  );
  const close = () => {
    if (!dlg.open) return;
    dlg.close();
    dlg.remove();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  };
  const later = h('button.btn.btn-ghost', { type: 'button', onClick: close }, copy.later);

  if (auth) {
    actions.append(later);
  } else if (support === 'ready') {
    const on = h(
      'button.btn.btn-primary',
      {
        type: 'button',
        onClick: async () => {
          on.disabled = true;
          const result = await turnOnReminders(client);
          if (result === 'denied') {
            body.textContent = copy.denied;
            on.remove();
            later.textContent = tr('OK', 'הבנתי');
            later.focus();
            return;
          }
          close();
        },
      },
      copy.action,
    );
    actions.append(later, on);
  } else {
    // An iPhone in Safari: reminders need the site on the Home Screen first; the profile shows how.
    actions.append(later, h('button.btn.btn-primary', { type: 'button', onClick: () => (close(), openReminderSettings()) }, copy.install));
  }

  // Clicks outside the card land on the dialog element itself (padding is on .modal-card).
  dlg.addEventListener('click', (e) => e.target === dlg && close());
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  closeWelcome();
  document.body.append(dlg);
  dlg.showModal();
  // The main action takes focus: Enter does what the dialog is for, Escape says not now.
  (auth ? dlg.querySelector('.btn-auth-google') : actions.lastElementChild)?.focus();
}

/* ---------- The corner card on arrival ---------- */

let welcomeEl = null;

function closeWelcome() {
  welcomeEl?.remove();
  welcomeEl = null;
}

/**
 * A small card in the corner (above the tab bar on a phone): not modal, takes no focus, so the page
 * stays usable; its X or Escape (from inside it) closes it.
 * @param {any} account
 */
function showWelcome(account) {
  closeWelcome();
  const copy = copyNow().welcome;
  const card = h(
    'aside.auth-card',
    { 'aria-labelledby': 'auth-card-title', dataset: { nudge: 'welcome' } },
    h(
      'div.auth-card-head',
      {},
      h('span.nudge-mark', { 'aria-hidden': 'true' }),
      h('div.auth-card-text', {}, h('h2#auth-card-title', {}, copy.title), h('p', {}, copy.body)),
      h('button.btn.btn-ghost.btn-icon.btn-sm.auth-card-close', { type: 'button', 'aria-label': copy.close, title: copy.close, onClick: closeWelcome }, h('span', { 'aria-hidden': 'true' }, '×')),
    ),
    providerButtons({ onPick: (provider) => startSignIn(account, provider), size: 'md', row: true, labels: { google: 'Google', github: 'GitHub' } }),
  );
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeWelcome();
  });
  welcomeEl = card;
  document.body.append(card);
}

/**
 * Shows the offer the rules pick for this moment, if any.
 * @param {any} account
 * @param {(f: any, state: any, now: number) => 'signin'|'push'|'welcome'|'problem'|null} pick
 * @param {string|null} [hash] the route the offer belongs to, if any
 */
async function offer(account, pick, hash = null) {
  const f = await facts(account);
  // The route may have moved on while the facts loaded: an offer for a page is shown on that page only.
  if (busy() || (hash !== null && location.hash !== hash)) return;
  const kind = pick(f, loadState(), Date.now());
  if (!kind) return;
  update((s) => recordNudge(s, kind, Date.now()));
  if (kind === 'welcome') showWelcome(account);
  else openDialog(kind, { account, client: f.client, support: f.push.support });
}

/** Whether this route's first-visit tour has yet to play (it goes before any offer). */
function tourPending(hash) {
  const id = tourForRoute(hash);
  return Boolean(id) && !hasSeen(loadSeen(), id);
}

/**
 * Runs `fn` once the page is free for an offer: the account knows who is here, no dialog or session
 * is on screen, and a due tour has played (or had its chance). Gives up if the route changes.
 * @returns {() => void} cancels
 */
function whenFree(account, hash, delay, fn) {
  const started = Date.now();
  let timer = 0;
  const attempt = () => {
    if (location.hash !== hash) return;
    const waiting = account.get().status === 'loading' || busy() || (tourPending(hash) && Date.now() - started < TOUR_GRACE_MS);
    if (waiting) {
      timer = setTimeout(attempt, POLL_MS);
      return;
    }
    fn();
  };
  timer = setTimeout(attempt, delay);
  return () => clearTimeout(timer);
}

let installed = false;

/**
 * Starts offering: on arrival and when a problem opens (a guest), after an Accepted solve or a
 * finished quiz (`practice:done`), and once right after a sign-in an offer started. Idempotent.
 * @param {{ account: any }} deps
 * @returns {void}
 */
export function installNudges({ account }) {
  if (installed || !account?.config?.enabled) return;
  installed = true;
  // A guest is asked on arrival (the corner card) and whenever a problem opens (the dialog).
  let cancel = () => {};
  let welcomed = false;
  const onRoute = () => {
    cancel();
    const hash = location.hash;
    if (account.get().status === 'signed-in' || NO_WELCOME_ROUTE.test(hash)) return closeWelcome();
    if (PROBLEM_ROUTE.test(hash)) {
      closeWelcome();
      cancel = whenFree(account, hash, PROBLEM_MS, () => offer(account, (f, state, now) => nudgeOnProblemStart({ ...f, state, now }), hash).catch(() => {}));
    } else if (!welcomed) {
      cancel = whenFree(account, hash, ARRIVAL_MS, () => {
        welcomed = true;
        offer(account, (f, state, now) => nudgeOnArrival({ ...f, onProblem: false, state, now }), hash).catch(() => {});
      });
    }
  };
  addEventListener('hashchange', onRoute);
  onRoute();
  account.subscribe((s) => s.status === 'signed-in' && closeWelcome());
  addEventListener('practice:done', (e) => {
    // The daily quiz results offer reminders in place (quizReminder): no push dialog over them.
    const offeredInline = Boolean(e?.detail?.daily);
    // The dialog after practice is the offer now: a corner card still waiting (or hidden while the
    // quiz played) would only stack under it.
    cancel();
    welcomed = true;
    closeWelcome();
    setTimeout(() => offer(account, (f, state, now) => nudgeAfterPractice({ ...f, state, now, offeredInline })).catch(() => {}), AFTER_PRACTICE_MS);
  });
  const afterSignIn = () => {
    let pending = false;
    try {
      pending = sessionStorage.getItem(AFTER_SIGNIN_KEY) === '1';
    } catch {
      /* storage blocked */
    }
    if (!pending || account.get().status !== 'signed-in') return;
    try {
      sessionStorage.removeItem(AFTER_SIGNIN_KEY);
    } catch {
      /* storage blocked */
    }
    offer(account, (f, state) => nudgeAfterSignIn({ ...f, state })).catch(() => {});
  };
  account.subscribe(afterSignIn);
  afterSignIn();
}

/**
 * The banner at the top of the Problems page: reminders for a signed-in user without them, sign-in
 * for a guest with progress to save. Empty until it knows, and whenever there is nothing to offer.
 * @param {{ account: any, hasProgress: () => boolean, signal: AbortSignal }} deps
 * @returns {HTMLElement}
 */
export function nudgeBanner({ account, hasProgress, signal }) {
  const host = h('div.nudge-banner-host');
  if (!account?.config?.enabled) return host;
  let token = 0;
  const render = async () => {
    const mine = ++token;
    const f = await facts(account).catch(() => null);
    if (mine !== token || signal.aborted || !f) return;
    const kind = homeBanner({ ...f, hasProgress: hasProgress(), state: loadState(), now: Date.now() });
    if (!kind) return void host.replaceChildren();
    const all = copyNow();
    const copy = all.banner[kind];
    // Secondary: the banner is an offer, and the page's one primary is the step to take now (Solve
    // today, or the guest home's path), per DESIGN.md screen rule 2.
    const action =
      kind === 'signin'
        ? h('button.btn.btn-secondary.nudge-action', { type: 'button', onClick: () => openDialog('signin', { account, client: f.client, support: f.push.support }) }, copy.action)
        : f.push.support === 'ready'
          ? h('button.btn.btn-secondary.nudge-action', { type: 'button', onClick: async (e) => { e.currentTarget.disabled = true; await turnOnReminders(f.client); render(); } }, copy.action)
          : h('button.btn.btn-secondary.nudge-action', { type: 'button', onClick: openReminderSettings }, all.push.install);
    host.replaceChildren(
      h(
        'section.nudge-banner',
        { 'aria-labelledby': 'nudge-banner-title', dataset: { nudge: kind } },
        h('span.nudge-mark', { 'aria-hidden': 'true' }),
        h('div.nudge-banner-text', {}, h('h2#nudge-banner-title', {}, copy.title), h('p', {}, copy.body)),
        h('div.nudge-banner-actions', {}, action, h('button.btn.btn-ghost.btn-icon.nudge-hide', { type: 'button', 'aria-label': all.banner.hide, title: all.banner.hide, onClick: () => update((s) => hideBanner(s, kind, Date.now())) }, h('span', { 'aria-hidden': 'true' }, '×'))),
      ),
    );
  };
  addEventListener(CHANGED, render, { signal });
  const unsubscribe = account.subscribe(render);
  signal.addEventListener('abort', unsubscribe);
  render();
  return host;
}

/**
 * Tomorrow's reminder on the daily quiz results (data/nudges.js reminderOnResults): a one-tap
 * "Remind me tomorrow" for a signed-in player, the Home Screen guide on an iPhone in Safari, or
 * "on" when this device already gets them. Hidden until the facts are known, and for a guest (the
 * board's sign-in speaks to them). The tap itself asks for the permission (ADR 0011).
 * @param {{ account: any }} deps
 * @returns {HTMLElement}
 */
export function quizReminder({ account }) {
  const box = h('div.quiz-remind', { hidden: true });
  facts(account)
    .then((f) => {
      const pick = reminderOnResults(f);
      if (!pick) return;
      const copy = copyNow().results;
      const on = () => h('p.quiz-remind-on', { role: 'status' }, copy.on);
      if (pick === 'on') box.append(on());
      else if (pick === 'install') box.append(h('p.hint-text', {}, copy.installNote), h('button.btn.btn-secondary.btn-sm.quiz-remind-btn', { type: 'button', onClick: openReminderSettings }, copy.install));
      else {
        const note = h('p.hint-text', {}, copy.offerNote);
        const btn = h(
          'button.btn.btn-secondary.quiz-remind-btn',
          {
            type: 'button',
            onClick: async () => {
              btn.disabled = true;
              // don't touch / called straight from the tap: the browser refuses a permission prompt that is not
              const result = await turnOnReminders(f.client);
              if (result === 'on') return box.replaceChildren(on());
              if (result === 'denied') {
                note.textContent = copyNow().push.denied;
                return btn.remove();
              }
              btn.disabled = false;
            },
          },
          copy.offer,
        );
        box.append(btn, note);
      }
      box.hidden = false;
    })
    .catch(() => {});
  return box;
}
