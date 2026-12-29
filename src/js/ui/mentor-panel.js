/**
 * AI Mentor side panel (chat UI). Which mentor answers is decided in src/js/mentor/mentor.js
 * (MentorRouter): the AI mentor for a signed-in user (ADR 0013), the hint ladder otherwise.
 * Its own copy is English only: it lives in the exam room (docs/I18N.md). The AI mentor answers
 * in the language the user writes in, so messages and the input take their direction from their text,
 * and code names inside Hebrew keep their brackets in place (data/bidi.js).
 */
import { h } from './dom.js';
import { bidiSegments } from '../data/bidi.js';
import { MentorRouter } from '../mentor/mentor.js';
import { createMentorClient } from '../auth/mentor-client.js';
import { services } from '../auth/services.js';

/**
 * A message as text nodes, its left-to-right runs isolated when it holds Hebrew: in a Hebrew reply
 * "next()" would otherwise show as "()next". dir="auto" on the message skips the isolates, so its
 * direction comes from the first Hebrew letter.
 * @param {string} text
 */
const messageText = (text) => bidiSegments(text).map((seg) => (seg.ltr ? h('bdi', { dir: 'ltr' }, seg.text) : seg.text));

/** One router for the page's lifetime: the daily limit and each problem's context survive a reopen. */
let router = null;
function mentorRouter() {
  if (router) return router;
  const account = services.account;
  router = new MentorRouter({
    client: account?.config?.enabled ? createMentorClient({ account }) : null,
    isSignedIn: () => account?.get?.().status === 'signed-in',
    ready: () => (account?.get?.().status === 'loading' ? account.start() : null),
  });
  return router;
}

const NOTICES = {
  'sign-in': 'Sign in (top right) and I can read your code and answer in my own words. Until then, I walk you through the hints.',
  limit: "That was today's last AI reply. Until midnight UTC I am back to the prepared hints.",
  unavailable: 'The AI mentor could not answer just now, so here is a prepared hint instead.',
};

/**
 * @param {{ getContext: () => object, onClose: () => void, onHelp?: () => void }} opts
 *   onHelp: replays the mentor's guided tour (data/tours.js); no button without it
 */
export function createMentorPanel({ getContext, onClose, onHelp }) {
  const log = h('div.mentor-log', { role: 'log', 'aria-live': 'polite' });
  const input = h('textarea.mentor-input', { rows: 2, dir: 'auto', placeholder: 'Where are you stuck? (Enter to send)', 'aria-label': 'Message the mentor' });
  const send = h('button.btn.btn-primary.btn-sm', { type: 'button' }, 'Send');

  const provider = mentorRouter();
  const mode = h('span.tag.tag-muted.mentor-mode', {});
  const caution = h('p.mentor-caution', { hidden: true }, "AI hints can be wrong. Don't paste passwords or keys.");
  const showMode = (remaining) => {
    const ai = provider.aiActive;
    mode.textContent = ai ? (Number.isInteger(remaining) ? `AI · ${remaining} left today` : 'AI') : 'Socratic · offline';
    mode.title = ai ? 'Replies come from an AI model; your code and question are sent to answer them, not stored by this site' : 'Prepared hints from this problem';
    caution.hidden = !ai;
  };
  showMode();

  const add = (who, text, note = false) => {
    const label = who === 'user' ? 'You' : 'Mentor';
    log.append(h(`div.msg.msg-${who}${note ? '.msg-note' : ''}`, {}, h('div.msg-who', {}, label), h('div.msg-text', { dir: 'auto' }, messageText(text))));
    log.scrollTop = log.scrollHeight;
  };
  add('mentor', "I ask questions, I don't hand out answers. Tell me what you tried, or ask for a hint.");

  async function submit() {
    const message = input.value.trim();
    // Enter must wait for the reply like the button does: parallel sends spend replies and mix the history.
    if (!message || send.disabled) return;
    input.value = '';
    add('user', message);
    send.disabled = true;
    // An AI reply takes a few seconds; the ladder answers at once and needs no placeholder.
    const pending = provider.aiActive ? h('div.msg.msg-mentor.msg-pending', { 'aria-hidden': 'true' }, h('div.msg-who', {}, 'Mentor'), h('div.msg-text', {}, 'Thinking...')) : null;
    if (pending) {
      log.append(pending);
      log.scrollTop = log.scrollHeight;
    }
    try {
      const reply = await provider.reply({ message, ...getContext() });
      pending?.remove();
      const { text, notice, remaining } = reply;
      if (notice) add('mentor', NOTICES[notice], true);
      add('mentor', text);
      showMode(remaining);
    } catch (err) {
      pending?.remove();
      add('mentor', `Mentor unavailable: ${err.message}`);
    } finally {
      send.disabled = false;
      input.focus();
    }
  }
  send.addEventListener('click', submit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  });

  const el = h(
    'aside.mentor',
    { 'aria-label': 'AI Mentor' },
    h(
      'div.mentor-head',
      {},
      h('div', {}, h('strong', {}, 'AI Mentor'), mode),
      h(
        'div.mentor-head-actions',
        {},
        onHelp ? h('button.btn.btn-ghost.btn-icon', { type: 'button', 'aria-label': 'How the mentor works', 'aria-haspopup': 'dialog', title: 'How the mentor works', onClick: onHelp }, '?') : null,
        h('button.btn.btn-ghost.btn-icon', { type: 'button', 'aria-label': 'Close mentor', onClick: onClose }, '×'),
      ),
    ),
    log,
    caution,
    h('div.mentor-compose', {}, input, send),
  );
  return {
    el,
    focus: () => {
      showMode(); // the user may have signed in since the panel was built
      input.focus();
    },
  };
}
