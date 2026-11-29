/**
 * The feedback dialog, opened from the shared footer (ui/footer.js) and loaded only then: a kind,
 * a message, an optional contact, and the page it was written on. Feedback needs a signed-in
 * account (owner's decision, 2026-11-29): a visitor gets a sign-in dialog instead, and back from
 * the provider the footer opens the form (RESUME_KEY). The server checks the session and caps how
 * often (deploy/supabase/functions/feedback/core.js).
 */
import { h, pageLang, toast } from './dom.js';
import { services } from '../auth/services.js';
import { createFeedbackClient } from '../auth/feedback-client.js';
import { FEEDBACK_KINDS, FEEDBACK_MAX, CONTACT_MAX, checkFeedback, feedbackRoute } from '../data/feedback.js';

/** Set when a sign-in starts from this dialog: back from the provider, the footer opens the form. */
export const RESUME_KEY = 'lfb:feedback-after-signin';

let open = null;

/**
 * Opens the form for a signed-in user, else the sign-in dialog (once: a second click focuses the
 * open one). Resolves when it closes.
 * @param {{ client?: ReturnType<typeof createFeedbackClient> }} [opts] client: injected in tests
 * @returns {Promise<void>}
 */
export async function openFeedback({ client } = {}) {
  if (open) {
    (open.querySelector('textarea') ?? open.querySelector('.btn-primary'))?.focus();
    return;
  }
  const account = services.account;
  // A stored session is still being restored: wait for it rather than ask a signed-in user to sign in.
  if (account?.get().status === 'loading') await account.start();
  if (account?.config?.enabled && account.get().status !== 'signed-in') return signInFirst(account);
  return feedbackForm({ client: client ?? (account?.config?.enabled ? createFeedbackClient({ account }) : null) });
}

/** A modal shell shared by both dialogs: focus returns to the opener, Escape and the backdrop close it. */
function modal(className, { labelledBy, describedBy, lang, canClose = () => true }) {
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let done;
  const closed = new Promise((r) => (done = r));
  const dlg = h(`dialog.modal.${className}`, { 'aria-labelledby': labelledBy, 'aria-describedby': describedBy, dir: lang === 'he' ? 'rtl' : 'ltr', lang });
  const close = () => {
    if (!dlg.open) return;
    dlg.close();
    dlg.remove();
    open = null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    done();
  };
  dlg.addEventListener('click', (e) => e.target === dlg && canClose() && close());
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (canClose()) close();
  });
  const show = (card) => {
    dlg.append(card);
    open = dlg;
    document.body.append(dlg);
    dlg.showModal();
  };
  return { dlg, close, show, closed };
}

/** The visitor's dialog: feedback comes from an account, so sign in first and come back to the form. */
function signInFirst(account) {
  const lang = pageLang();
  const say = (en, he) => (lang === 'he' ? he : en);
  const m = modal('feedback-signin', { labelledBy: 'feedback-signin-title', describedBy: 'feedback-signin-body', lang });
  const start = (provider) => {
    try {
      sessionStorage.setItem(RESUME_KEY, '1');
    } catch {
      /* storage blocked: after signing in, the link opens the form on the next click */
    }
    account.signIn(provider);
  };
  const google = h('button.btn.btn-primary', { type: 'button', onClick: () => start('google') }, say('Continue with Google', 'להמשיך עם Google'));
  m.show(
    h(
      'div.modal-card',
      {},
      h('h3#feedback-signin-title', {}, say('Sign in to send feedback', 'כדי לשלוח פידבק צריך להתחבר')),
      h('p#feedback-signin-body', {}, say('Feedback comes from an account, so every message is from a real person. After signing in you are back on this page with the form open.', 'פידבק נשלח מחשבון, כך שכל הודעה מגיעה מאדם אמיתי. אחרי ההתחברות חוזרים לעמוד הזה והטופס פתוח.')),
      h(
        'div.modal-actions.feedback-signin-actions',
        {},
        h('button.btn.btn-ghost', { type: 'button', onClick: () => m.close() }, say('Cancel', 'ביטול')),
        h('button.btn.btn-secondary', { type: 'button', onClick: () => start('github') }, say('Continue with GitHub', 'להמשיך עם GitHub')),
        google,
      ),
    ),
  );
  google.focus();
  return m.closed;
}

/** The form itself, for a signed-in user. */
function feedbackForm({ client }) {
  const lang = pageLang();
  const say = (en, he) => (lang === 'he' ? he : en);

  let kind = 'idea';
  let sending = false;
  const m = modal('feedback', { labelledBy: 'feedback-title', describedBy: 'feedback-hint', lang, canClose: () => !sending });
  const close = m.close;

  const kinds = h(
    'div.chip-group.feedback-kinds',
    { role: 'radiogroup', 'aria-label': say('Kind', 'סוג') },
    FEEDBACK_KINDS.map((k) =>
      h('button.chip', { type: 'button', role: 'radio', 'aria-checked': String(k.id === kind), dataset: { kind: k.id }, onClick: () => pick(k.id) }, say(k.en, k.he)),
    ),
  );
  function pick(id) {
    kind = id;
    for (const b of kinds.querySelectorAll('button')) b.setAttribute('aria-checked', String(b.dataset.kind === id));
  }

  const message = h('textarea.feedback-message#feedback-message', { rows: '5', maxlength: String(FEEDBACK_MAX), dir: 'auto', required: true, placeholder: say('What works, what does not, what is missing', 'מה עובד, מה לא, מה חסר'), 'aria-describedby': 'feedback-hint' });
  const contact = h('input.feedback-contact#feedback-contact', { type: 'text', maxlength: String(CONTACT_MAX), autocomplete: 'email', dir: 'auto', placeholder: say('Email, only if you want a reply', 'אימייל, רק אם רוצים תשובה') });
  const error = h('p.feedback-error', { role: 'alert', hidden: true });
  const sendBtn = h('button.btn.btn-primary', { type: 'submit' }, say('Send', 'לשלוח'));

  const form = h(
    'form.modal-card.feedback-card',
    { novalidate: true },
    h('h3#feedback-title', {}, say('Send feedback', 'לשלוח פידבק')),
    h('p#feedback-hint', {}, say('I read every message once a week. Your account and the page you are on are sent along.', 'אני קורא כל הודעה פעם בשבוע. ההודעה נשלחת עם החשבון שלך ועם העמוד שבו נכתבה.')),
    kinds,
    h('label.quiz-label', { for: 'feedback-message' }, say('Message', 'הודעה')),
    message,
    h('label.quiz-label', { for: 'feedback-contact' }, say('Contact (optional)', 'פרטי קשר (לא חובה)')),
    contact,
    error,
    h('div.modal-actions', {}, h('button.btn.btn-ghost', { type: 'button', onClick: () => close() }, say('Cancel', 'ביטול')), sendBtn),
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    const checked = checkFeedback({ message: message.value, contact: contact.value }, lang);
    if (!checked.ok) return showError(checked.error, message);
    if (!client) return showError(say('Feedback is not available on this copy of the site.', 'אי אפשר לשלוח פידבק מהעותק הזה של האתר.'));
    sending = true;
    sendBtn.disabled = true;
    sendBtn.textContent = say('Sending...', 'שולח…');
    try {
      await client.send({ kind, message: message.value, contact: contact.value, route: feedbackRoute(location.hash), lang });
      close();
      toast(say('Thanks. Your feedback was sent.', 'תודה, הפידבק נשלח.'), 'success');
    } catch (err) {
      sending = false;
      sendBtn.disabled = false;
      sendBtn.textContent = say('Send', 'לשלוח');
      showError(err?.status === 401 ? say('Your session ended. Sign in again, then send.', 'החיבור הסתיים. צריך להתחבר שוב ואז לשלוח.') : err?.status === 429 ? say('Too many messages for now. Try again in an hour.', 'נשלחו יותר מדי הודעות. אפשר לנסות שוב בעוד שעה.') : say('Could not send. Check the connection and try again.', 'השליחה נכשלה. כדאי לבדוק את החיבור ולנסות שוב.'));
    }
  });

  function showError(text, focus) {
    error.textContent = text;
    error.hidden = false;
    focus?.focus();
  }

  m.show(form);
  message.focus();
  return m.closed;
}
