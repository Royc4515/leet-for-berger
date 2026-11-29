/**
 * User feedback, browser side and pure: the kinds, the limits and the check the form runs before
 * sending. The server (deploy/supabase/functions/feedback/core.js) checks again and is the
 * authority; tests/feedback.test.js keeps the two in step.
 */

/** The kinds a message can be filed under, in the form's order, with their labels. */
export const FEEDBACK_KINDS = [
  { id: 'bug', en: 'Bug', he: 'באג' },
  { id: 'idea', en: 'Idea', he: 'רעיון' },
  { id: 'content', en: 'Problem or quiz', he: 'בעיה או חידון' },
  { id: 'other', en: 'Other', he: 'אחר' },
];
/** Message length in characters (the server and the table check the same bounds). */
export const FEEDBACK_MIN = 3;
export const FEEDBACK_MAX = 2000;
/** Optional contact (an email, a handle), in characters. */
export const CONTACT_MAX = 200;

/**
 * Whether the form may be sent, and what to say when not.
 * @param {{ message: string, contact?: string }} input
 * @param {'en'|'he'} [lang]
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function checkFeedback({ message, contact = '' }, lang = 'en') {
  const say = (en, he) => (lang === 'he' ? he : en);
  const length = [...String(message ?? '').trim()].length;
  if (length < FEEDBACK_MIN) return { ok: false, error: say('Write a few words first.', 'כדאי לכתוב כמה מילים קודם.') };
  if (length > FEEDBACK_MAX) return { ok: false, error: say(`Keep it under ${FEEDBACK_MAX} characters.`, `עד ${FEEDBACK_MAX} תווים.`) };
  if ([...String(contact ?? '').trim()].length > CONTACT_MAX) return { ok: false, error: say(`Contact is limited to ${CONTACT_MAX} characters.`, `פרטי הקשר מוגבלים ל-${CONTACT_MAX} תווים.`) };
  return { ok: true };
}

/**
 * The context sent with a message: the hash route only (never the query string, which can carry a
 * sign-in code), cut to the server's limit.
 * @param {string} hash location.hash
 * @returns {string}
 */
export function feedbackRoute(hash) {
  const route = String(hash ?? '').split('?')[0];
  return route.startsWith('#/') ? route.slice(0, 200) : '#/';
}
