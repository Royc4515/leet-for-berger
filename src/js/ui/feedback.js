/**
 * The feedback dialog, opened from the shared footer (ui/footer.js) and loaded only then: a kind,
 * a message, an optional contact, and the page it was written on. Anyone may send it, signed in or
 * not; the server caps how often (deploy/supabase/functions/feedback/core.js).
 */
import { h, pageLang, toast } from './dom.js';
import { services } from '../auth/services.js';
import { createFeedbackClient } from '../auth/feedback-client.js';
import { FEEDBACK_KINDS, FEEDBACK_MAX, CONTACT_MAX, checkFeedback, feedbackRoute } from '../data/feedback.js';

let open = null;

/**
 * Opens the dialog (once: a second click focuses the open one). Resolves when it closes.
 * @param {{ client?: ReturnType<typeof createFeedbackClient> }} [opts] client: injected in tests
 * @returns {Promise<void>}
 */
export function openFeedback({ client } = {}) {
  if (open) {
    open.querySelector('textarea')?.focus();
    return Promise.resolve();
  }
  const account = services.account;
  client ??= account?.config?.enabled ? createFeedbackClient({ account }) : null;
  const lang = pageLang();
  const say = (en, he) => (lang === 'he' ? he : en);
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  return new Promise((resolve) => {
    let kind = 'idea';
    let sending = false;
    const close = () => {
      dlg.close();
      dlg.remove();
      open = null;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      resolve();
    };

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
    // The honeypot: hidden from people and screen readers, filled only by bots (the server drops those).
    const trap = h('input.feedback-trap', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
    const error = h('p.feedback-error', { role: 'alert', hidden: true });
    const sendBtn = h('button.btn.btn-primary', { type: 'submit' }, say('Send', 'לשלוח'));

    const form = h(
      'form.modal-card.feedback-card',
      { novalidate: true },
      h('h3#feedback-title', {}, say('Send feedback', 'לשלוח פידבק')),
      h('p#feedback-hint', {}, say('I read every message once a week. The page you are on is sent along; nothing else about you.', 'אני קורא כל הודעה פעם בשבוע. העמוד שבו נכתבה ההודעה נשלח איתה, ושום דבר אחר עליך.')),
      kinds,
      h('label.quiz-label', { for: 'feedback-message' }, say('Message', 'הודעה')),
      message,
      h('label.quiz-label', { for: 'feedback-contact' }, say('Contact (optional)', 'פרטי קשר (לא חובה)')),
      contact,
      trap,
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
        await client.send({ kind, message: message.value, contact: contact.value, route: feedbackRoute(location.hash), lang, website: trap.value });
        close();
        toast(say('Thanks. Your feedback was sent.', 'תודה, הפידבק נשלח.'), 'success');
      } catch (err) {
        sending = false;
        sendBtn.disabled = false;
        sendBtn.textContent = say('Send', 'לשלוח');
        showError(err?.status === 429 ? say('Too many messages for now. Try again in an hour.', 'נשלחו יותר מדי הודעות. אפשר לנסות שוב בעוד שעה.') : say('Could not send. Check the connection and try again.', 'השליחה נכשלה. כדאי לבדוק את החיבור ולנסות שוב.'));
      }
    });

    function showError(text, focus) {
      error.textContent = text;
      error.hidden = false;
      focus?.focus();
    }

    const dlg = h('dialog.modal.feedback', { 'aria-labelledby': 'feedback-title', 'aria-describedby': 'feedback-hint', dir: lang === 'he' ? 'rtl' : 'ltr', lang }, form);
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg && !sending) close();
    });
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      if (!sending) close();
    });
    open = dlg;
    document.body.append(dlg);
    dlg.showModal();
    message.focus();
  });
}
