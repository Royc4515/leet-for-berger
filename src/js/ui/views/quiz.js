/**
 * Quiz (#/quiz, #/quiz/daily): multiple-choice questions on interview concepts, built for a
 * phone and a few spare minutes, in English or Hebrew (technical terms stay in English). The
 * screens read in the page language; the questions in the quiz language, the site's until the
 * player picks another. The hub picks that language, how to play and which topics; the same play
 * screen runs free play and the daily quiz. Session rules live in modes/quiz.js (pure); this file draws them, loads the
 * topics a session needs, and saves the result.
 */
import { h, mount, segmented, progressBar, confirmDialog, loadingState, stateBlock, toast, pageLang, siteLang } from '../dom.js';
import { pageHead } from '../page-head.js';
import { countFresh } from '../count-once.js';
import { quizSub, quizBoardSub } from '../../data/head-copy.js';
import { siteFooter } from '../footer.js';
import { QUIZ_TOPICS } from '../../data/quiz-topics.js';
import { QUIZ_INDEX } from '../../data/quiz-index.js';
import { loadQuizTopics } from '../../data/quiz-loader.js';
import { QUIZ_MODES, DAILY_QUIZ_SIZE, dailyQuizNumber, quizMode, pickIds, buildQuiz, startDailyQuiz, dailyQuizIds, topicsFor, currentQuestion, answerQuestion, showNext, endQuiz, isOver, timeLeft, quizSummary, authoredChoices, dailyQuizAccess, boardView } from '../../modes/quiz.js';
import { shareText } from '../../data/quiz-share.js';
import { shareUrl, SHARE_PAGES, quizShare, quizResultShare, quizDailyShare, quizBoardShare } from '../../data/share.js';
import { shareButton, shareIcon } from '../share.js';
import { SITE_URL } from '../../config.js';
import { services } from '../../auth/services.js';
import { createQuizBoard } from '../../auth/quiz-board.js';
import { dailyQuizNeedsSignIn, signInNote } from '../quiz-card.js';
import { loadQuizProgress, saveQuizProgress, recordSession, masteredIds, topicProgress, dailyQuizStreak } from '../../state/quiz-progress.js';
import { dayKey, load as loadProgress, restDayOf } from '../../state/progress.js';
import { msUntilNextDaily, formatCountdown } from '../../data/daily.js';
import { loadLiviaGhost, saveLiviaGhost } from '../../state/livia-ghost.js';
import { liviaQuip } from '../../data/livia-quips.js';
import { revealDelta } from '../../data/scroll-reveal.js';
import { reducedMotion, burst } from '../motion.js';
import { normalizeNickname } from '../../data/profile.js';
import { bidiSegments } from '../../data/bidi.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

/**
 * Device preference: which language the questions are shown in (not user data, see
 * state/user-data.js). The screens around them (headings, buttons, the board) follow the page
 * language instead; the question card, its counter and verdict follow this one.
 */
const LANG_KEY = 'lfb:quiz-lang';

/** Interface words of the quiz screens, per language. Questions bring their own text. */
const T = {
  en: {
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    modes: { practice: 'Practice', sprint: 'Sprint', survival: 'Survival' },
    notes: { practice: '10 questions, no clock, an explanation after each', sprint: '10 questions against a 2 minute clock', survival: 'Keep going until your third wrong answer' },
    question: (n, of) => (of ? `Question ${n} of ${of}` : `Question ${n}`),
    correct: 'Correct.',
    notQuite: (l) => `Not quite. The answer is ${l}.`,
    whyNot: (l) => `Why not ${l}:`,
    readMore: 'Read more',
    next: 'Next',
    seeResults: 'See results',
    leave: 'Leave',
    end: 'End',
    endTitle: 'End the quiz?',
    endBody: 'Your answers so far are scored and saved.',
    endConfirm: 'End quiz',
    answers: 'Answers',
    livesLeft: (n, of) => `${n} of ${of} lives left`,
    timeLeft: 'Time left',
    loading: 'Loading questions...',
    loadFailed: 'Could not load the questions',
    loadFailedBody: 'Check your connection and try again.',
    tryAgain: 'Try again',
    back: 'Back',
    none: 'No questions match this choice.',
    dailyTitle: (n) => `Daily quiz No. ${n}`,
    results: (m) => `${m} results`,
    accuracy: (p) => `${p}% correct`,
    duration: (m, s) => `${m} min ${s} s`,
    streak: (n) => `${n}-day quiz streak`,
    replay: 'Practice replay, your first score stands',
    newBest: 'New best for this mode',
    best: (n) => `Best: ${n}`,
    survivalHead: (n) => `${n} right before the third miss`,
    clean: 'A clean sheet.',
    solid: 'Solid.',
    again: 'Worth another round.',
    playAgain: 'Play again',
    playItAgain: 'Play it again',
    retryMissed: (n) => `Retry the ${n} missed`,
    changeSetup: 'Change setup',
    moreQuizzes: 'More quizzes',
    byTopic: 'By topic',
    reviewMissed: (n) => `Review the ${n} missed`,
    yourAnswer: 'Your answer: ',
    answer: 'Answer: ',
    share: 'Share result',
    shared: 'Copied. Paste it to your friends.',
    shareFailed: 'Could not share. Try again.',
    board: 'Leaderboard',
    today: 'Today',
    week: 'This week',
    boardEmpty: 'No one has played yet. Be the first.',
    boardLoading: 'Loading the leaderboard...',
    boardDown: 'The leaderboard is unavailable right now. Your result is saved on this device.',
    joinBoard: 'Sign in to join the leaderboard and keep your streak on every device.',
    gateTitle: 'Sign in to play',
    gateBody: 'The daily quiz counts on the leaderboard, so it is played signed in. Practice quizzes are open to everyone.',
    gateChecking: 'Checking your sign-in...',
    google: 'Continue with Google',
    github: 'Continue with GitHub',
    yourRank: (r, n) => `You are #${r} of ${n} today`,
    alreadyCounted: 'Only your first play today counts on the board.',
    shownAs: 'On the board as',
    changeName: 'Change name',
    nickname: 'Nickname',
    nameHint: '2 to 24 characters. Everyone sees it.',
    saveName: 'Save',
    cancel: 'Cancel',
    accountName: 'Use my account name',
    nameSaved: 'Name saved',
    nameInvalid: 'Use 2 to 24 characters.',
    nameFailed: 'Could not save the name. Try again.',
    players: (n) => `${n} played today`,
    days: (n) => `${n} day${n === 1 ? '' : 's'}`,
    you: 'you',
    howItWorks: 'How it works',
    eyebrow: 'Five spare minutes',
    title: 'Quiz',
    shareQuiz: 'Share the quiz',
    quizNo: (n) => `Quiz No. ${n}`,
    daily: 'Daily quiz',
    doneToday: (c, of, wait) => `Done today: ${c} / ${of}. A new one in ${wait}.`,
    dailyBlurb: (n) => `${n} questions from ${n} topics, the same for everyone today.`,
    quizStreak: (n) => `${n}-day quiz streak`,
    seeToday: "See today's result",
    playToday: "Play today's quiz",
    shareDaily: "Share today's daily quiz",
    language: 'Language',
    quizLanguage: 'Quiz language',
    langHint: 'Hebrew keeps technical terms in English, as interviewers say them.',
    freePlay: 'Free play',
    howToPlay: 'How to play',
    topics: 'Topics',
    topicsGroup: 'Topics, pick one or more',
    allTopics: 'All topics',
    scope: (n, pool) => `${n} topic${n === 1 ? '' : 's'}, ${pool} questions`,
    scopeAll: (n, pool) => `All ${n} topics mixed, ${pool} questions`,
    known: (k, of) => `${k} / ${of} known`,
    start: 'Start quiz',
    doneTitle: 'Done for today',
    squares: (c, of) => `${c} of ${of} correct`,
    newIn: (wait) => `A new quiz in ${wait}. Replaying today's does not change your score.`,
    shareBoard: 'Share the leaderboard',
    streakBadge: (n) => `${n}-day streak`,
    shareScore: 'Share your quiz score',
    // Livia Ghost: the name stays Latin in Hebrew too, like Shuvat Light Pink and Dark Berger.
    // The name alone does not say what it does (owner): a quiet line beside the switch does, asked while off, confirmed while on.
    ghostAsk: 'Want to stay off the leaderboard?',
    ghostOnNote: 'Your score stays off the leaderboard and still counts toward your streak.',
    ghostAfter: "Today's score is already on the board. Livia Ghost starts with tomorrow's quiz.",
    ghostKept: "Livia Ghost: the leaderboard didn't see this one.",
    ghostPlay: 'Play in Livia Ghost, off the board',
    ghostGate: 'Or go Livia Ghost: no sign-in, no leaderboard, no audience.',
    ghostBoard: 'Livia Ghost works both ways: you stay off the board, and you see only its podium.',
    ghostHidden: (n) => `${n} more ${n === 1 ? 'player' : 'players'} below the podium`,
    ghostOff: 'Turn off Livia Ghost',
  },
  he: {
    levels: { easy: 'קל', medium: 'בינוני', hard: 'קשה' },
    modes: { practice: 'תרגול', sprint: 'ספרינט', survival: 'הישרדות' },
    notes: { practice: '10 שאלות, בלי שעון, הסבר אחרי כל שאלה', sprint: '10 שאלות מול שעון של 2 דקות', survival: 'ממשיכים עד הטעות השלישית' },
    question: (n, of) => (of ? `שאלה ${n} מתוך ${of}` : `שאלה ${n}`),
    correct: 'נכון.',
    notQuite: (l) => `לא בדיוק. התשובה היא ${l}.`,
    whyNot: (l) => `למה לא ${l}:`,
    readMore: 'להרחבה',
    next: 'לשאלה הבאה',
    seeResults: 'לתוצאות',
    leave: 'לצאת',
    end: 'לסיים',
    endTitle: 'לסיים את החידון?',
    endBody: 'התשובות עד עכשיו נספרות ונשמרות.',
    endConfirm: 'לסיים',
    answers: 'תשובות',
    livesLeft: (n, of) => `נשארו ${n} מתוך ${of} חיים`,
    timeLeft: 'זמן שנותר',
    loading: 'טוען שאלות…',
    loadFailed: 'לא הצלחנו לטעון את השאלות',
    loadFailedBody: 'כדאי לבדוק את החיבור ולנסות שוב.',
    tryAgain: 'לנסות שוב',
    back: 'לחזור',
    none: 'אין שאלות שמתאימות לבחירה הזאת.',
    dailyTitle: (n) => `החידון היומי מס׳ ${n}`,
    results: (m) => `תוצאות: ${m}`,
    accuracy: (p) => `${p}% תשובות נכונות`,
    duration: (m, s) => `${m} דק׳ ${s} שנ׳`,
    streak: (n) => (n === 1 ? 'רצף של יום אחד' : `רצף של ${n} ימים`),
    replay: 'משחק חוזר לתרגול, התוצאה הראשונה נשארת',
    newBest: 'שיא חדש במצב הזה',
    best: (n) => `שיא: ${n}`,
    survivalHead: (n) => (n === 1 ? 'תשובה נכונה אחת לפני הטעות השלישית' : `${n} תשובות נכונות לפני הטעות השלישית`),
    clean: 'בלי אף טעות.',
    solid: 'יפה מאוד.',
    again: 'שווה עוד סיבוב.',
    playAgain: 'לשחק עוד סיבוב',
    playItAgain: 'לשחק שוב',
    retryMissed: (n) => (n === 1 ? 'לתרגל שוב את השאלה שפספסת' : `לתרגל שוב את ${n} השאלות שפספסת`),
    changeSetup: 'לשנות הגדרות',
    moreQuizzes: 'עוד חידונים',
    byTopic: 'לפי נושא',
    reviewMissed: (n) => (n === 1 ? 'השאלה שפספסת' : `${n} השאלות שפספסת`),
    yourAnswer: 'התשובה שלך: ',
    answer: 'התשובה: ',
    share: 'לשתף את התוצאה',
    shared: 'הועתק. אפשר להדביק ולשלוח.',
    shareFailed: 'השיתוף לא הצליח. כדאי לנסות שוב.',
    board: 'טבלת המובילים',
    today: 'היום',
    week: 'השבוע',
    boardEmpty: 'עוד אף אחד לא שיחק היום. המקום הראשון פנוי.',
    boardLoading: 'טוען את טבלת המובילים…',
    boardDown: 'טבלת המובילים לא זמינה כרגע. התוצאה נשמרה במכשיר.',
    joinBoard: 'אפשר להתחבר כדי להופיע בטבלה ולשמור על הרצף בכל מכשיר.',
    gateTitle: 'צריך להתחבר כדי לשחק',
    gateBody: 'החידון היומי נספר בטבלת המובילים, ולכן משחקים בו מחוברים. חידוני התרגול פתוחים לכולם.',
    gateChecking: 'בודק את ההתחברות…',
    google: 'להמשיך עם Google',
    github: 'להמשיך עם GitHub',
    yourRank: (r, n) => `מקום ${r} מתוך ${n} היום`,
    alreadyCounted: 'רק המשחק הראשון של היום נספר בטבלה.',
    shownAs: 'השם בטבלה:',
    changeName: 'לשנות את הכינוי',
    nickname: 'כינוי',
    nameHint: '2 עד 24 תווים. כולם רואים אותו.',
    saveName: 'לשמור',
    cancel: 'ביטול',
    accountName: 'להשתמש בשם מהחשבון',
    nameSaved: 'הכינוי נשמר',
    nameInvalid: 'צריך 2 עד 24 תווים.',
    nameFailed: 'לא הצלחנו לשמור את הכינוי. כדאי לנסות שוב.',
    players: (n) => (n === 1 ? 'שחקן אחד היום' : `${n} שחקנים היום`),
    days: (n) => (n === 1 ? 'יום אחד' : `${n} ימים`),
    you: 'אני',
    howItWorks: 'איך זה עובד',
    eyebrow: 'חמש דקות פנויות',
    title: 'חידון',
    shareQuiz: 'לשתף את החידון',
    quizNo: (n) => `חידון מס׳ ${n}`,
    daily: 'החידון היומי',
    doneToday: (c, of, wait) => `הושלם היום: ${c} / ${of}. חידון חדש בעוד ${wait}.`,
    dailyBlurb: (n) => `${n} שאלות מ-${n} נושאים, זהות לכולם היום.`,
    quizStreak: (n) => (n === 1 ? 'רצף חידון של יום אחד' : `רצף חידון של ${n} ימים`),
    seeToday: 'לתוצאה של היום',
    playToday: 'לשחק בחידון של היום',
    shareDaily: 'לשתף את החידון של היום',
    language: 'שפת החידון',
    quizLanguage: 'שפת החידון',
    langHint: 'בעברית, המונחים הטכניים נשארים באנגלית, כמו שאומרים אותם בראיון.',
    freePlay: 'משחק חופשי',
    howToPlay: 'סוג המשחק',
    topics: 'נושאים',
    topicsGroup: 'נושאים, אפשר לבחור אחד או יותר',
    allTopics: 'כל הנושאים',
    scope: (n, pool) => `${n === 1 ? 'נושא אחד' : `${n} נושאים`}, ${pool} שאלות`,
    scopeAll: (n, pool) => `כל ${n} הנושאים מעורבבים, ${pool} שאלות`,
    known: (k, of) => `${k} מתוך ${of} נענו נכון`,
    start: 'להתחיל את החידון',
    doneTitle: 'סיימת להיום',
    squares: (c, of) => `${c} מתוך ${of} נכונות`,
    newIn: (wait) => `חידון חדש בעוד ${wait}. משחק חוזר בחידון של היום לא משנה את התוצאה.`,
    shareBoard: 'לשתף את טבלת המובילים',
    streakBadge: (n) => (n === 1 ? 'רצף של יום אחד' : `רצף של ${n} ימים`),
    shareScore: 'לשתף את התוצאה בחידון',
    ghostAsk: 'רוצה להישאר מחוץ לטבלה?',
    ghostOnNote: 'התוצאה שלך לא מופיעה בטבלה, ועדיין נספרת לרצף.',
    ghostAfter: 'התוצאה של היום כבר בטבלה. Livia Ghost יתחיל מהחידון של מחר.',
    ghostKept: 'Livia Ghost: הטבלה לא ראתה את זה.',
    ghostPlay: 'לשחק ב-Livia Ghost, מחוץ לטבלה',
    ghostGate: 'או במצב Livia Ghost: בלי התחברות, בלי טבלה, בלי קהל.',
    ghostBoard: 'Livia Ghost עובד לשני הכיוונים: לא מופיעים בטבלה, ורואים רק את הפודיום.',
    ghostHidden: (n) => (n === 1 ? 'עוד שחקן אחד מתחת לפודיום' : `עוד ${n} שחקנים מתחת לפודיום`),
    ghostOff: 'לכבות את Livia Ghost',
  },
};

/** The mode's name: a product name, the same in both languages. */
const GHOST = 'Livia Ghost';
let lastGhostQuip = '';

/**
 * The Livia Ghost switch on the daily quiz card. Answers each switch with a line (data/livia-quips.js).
 * @param {{ playedOnBoard: boolean, onChange?: (on: boolean) => void }} opts playedOnBoard: today's
 *   score already went to the board, which the switch cannot take back
 * @returns {HTMLElement}
 */
function ghostSwitch({ playedOnBoard, onChange = () => {} }) {
  const t = ui();
  const input = h('input#quiz-ghost', { type: 'checkbox', role: 'switch', checked: loadLiviaGhost(), 'aria-describedby': 'quiz-ghost-note' });
  const note = h('span.quiz-ghost-note#quiz-ghost-note', {});
  const sync = () => {
    note.textContent = !input.checked ? t.ghostAsk : playedOnBoard ? t.ghostAfter : t.ghostOnNote;
  };
  input.addEventListener('change', () => {
    saveLiviaGhost(input.checked);
    sync();
    lastGhostQuip = liviaQuip(input.checked, Math.random, lastGhostQuip, pageLang());
    toast(lastGhostQuip, 'info', 4200);
    onChange(input.checked);
  });
  sync();
  return h('div.quiz-ghost', {}, h('label.switch.quiz-ghost-switch', { for: 'quiz-ghost' }, input, h('span.quiz-ghost-name', {}, GHOST)), note);
}

/** The saved question language, or the site language when the player never chose one. */
function loadLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'he') return saved;
  } catch {
    /* storage blocked: fall through to the site language */
  }
  return siteLang();
}

/** The words of the screens around the questions, in the page language. */
const ui = () => T[pageLang()];

function saveLang(lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
}

const topicTitle = (id, lang) => QUIZ_TOPICS.find((t) => t.id === id)?.title[lang] ?? id;

/**
 * Attributes for a block of quiz text: Hebrew reads right to left. Short labels that may start
 * with an English term (topic titles like "C ו-C++") use dir="auto" instead, or the trailing
 * "++" lands on the wrong side.
 */
const textDir = (lang) => (lang === 'he' ? { dir: 'rtl', lang: 'he' } : { dir: 'ltr', lang: 'en' });

/**
 * Quiz text as children: on the Hebrew side every run of code, numbers or English sits in its
 * own left-to-right isolate (data/bidi.js), or a right-to-left paragraph reorders it ("-4 -1"
 * read as "-4 1-").
 * @param {string} text
 * @param {string} lang
 * @returns {(string|HTMLElement)[]}
 */
const qText = (text, lang) => (lang === 'he' ? bidiSegments(text).map((seg) => (seg.ltr ? h('bdi', { dir: 'ltr' }, seg.text) : seg.text)) : [text]);

/**
 * "How it works": replays the page guide (data/tours.js); the first visit's guide is started by
 * the router, like every other page.
 * @returns {HTMLElement}
 */
function guideBtn() {
  const b = h('button.btn.btn-ghost.btn-sm.tour-replay', { type: 'button', 'aria-haspopup': 'dialog' }, ui().howItWorks);
  b.addEventListener('click', () => dispatchEvent(new CustomEvent('tour:open', { detail: 'quiz' })));
  return b;
}

/** "1:05" for a sprint clock. */
function clock(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Loads the topics `ids` need and builds the session, drawing a loading state meanwhile.
 * @param {HTMLElement} root
 * @param {{ ids: string[], lang: 'en'|'he', build: (questions: any[]) => any, onReady: (session: any) => void, onBack: () => void, isDisposed: () => boolean }} opts
 */
function loadAndStart(root, { ids, lang, build, onReady, onBack, isDisposed }) {
  const t = ui();
  mount(root, h('div.page.page-narrow.quiz-page', {}, loadingState({ label: t.loading, rows: 4 })));
  loadQuizTopics(topicsFor(QUIZ_INDEX, ids), lang).then(
    (questions) => {
      if (!isDisposed()) onReady(build(questions));
    },
    () => {
      if (isDisposed()) return;
      mount(
        root,
        h(
          'div.page.page-narrow.quiz-page',
          {},
          stateBlock({ title: t.loadFailed, body: t.loadFailedBody, kind: 'error', action: { label: t.tryAgain, onClick: () => loadAndStart(root, { ids, lang, build, onReady, onBack, isDisposed }) }, secondary: { label: t.back, onClick: onBack } }),
        ),
      );
    },
  );
}

/** The board client, or null while accounts are not configured. Built on use: views load per route. */
function quizBoard() {
  const account = services.account;
  if (!account?.config?.enabled) return null;
  return createQuizBoard({ account });
}

const signedIn = () => services.account?.get?.().status === 'signed-in';
/** The player's streak rest day. Read from the stored progress record, which the store writes on every change: these views get no store. */
const restDay = () => restDayOf(loadProgress());

/** "1:05" from milliseconds, for the board's time column. */
const mmss = (ms) => clock(Math.max(1000, ms));

/** Where a shared result points: the daily quiz's preview page, which forwards to the quiz. */
const dailyUrl = () => shareUrl(SHARE_PAGES.quizDaily, SITE_URL);

/**
 * Shares text through the phone's share sheet, or copies it where there is none.
 * @param {string} text
 */
async function shareResult(text) {
  const t = ui();
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
    await navigator.clipboard.writeText(text);
    toast(t.shared, 'success');
  } catch (err) {
    // The player closing the share sheet is not a failure.
    if (err?.name !== 'AbortError') toast(t.shareFailed, 'error');
  }
}

/**
 * Today's and this week's leaderboard. With `submit` (the stored first play of the day), a
 * signed-in player's play is sent when the server does not have it yet: right after playing, or
 * later after signing in or a failed send (choices only; the server scores them).
 * @param {{ day: string, submit?: { answers: { id: string, choice: number }[], ms: number }|null, onBoard?: (board: any, mine: any) => void }} opts
 * @returns {HTMLElement|null} null when accounts are not configured
 */
function boardBlock({ day, submit = null, onBoard = () => {} }) {
  const lang = pageLang();
  const t = T[lang];
  const client = quizBoard();
  // No accounts on this site (a fork, a local run): no board at all, rather than a broken one.
  if (!client) return null;
  const body = h('div.quiz-board-body', {}, h('p.hint-text', {}, t.boardLoading));
  const section = h('section.quiz-board', { 'aria-labelledby': 'quiz-board-title', ...textDir(lang) }, h('h2.section-title#quiz-board-title', {}, t.board), body);
  let view = 'daily';
  let editing = false;
  /** Saves a nickname (empty = back to the sign-in name), then reloads the board to show it. */
  const saveName = async (name, board, mine) => {
    try {
      await client.setName(name);
      toast(t.nameSaved, 'success');
      editing = false;
      draw(await client.board(day, { restDay: restDay() }), mine);
    } catch {
      toast(t.nameFailed, 'error');
      draw(board, mine);
    }
  };
  /** "On the board as X", or the nickname form while editing. Signed-in players only. */
  const nameRow = (board, mine) => {
    if (!board.me) return null;
    if (!editing) {
      return h(
        'div.quiz-board-me',
        {},
        h('span.hint-text', {}, `${t.shownAs} `, h('strong', { dir: 'auto' }, board.me.name)),
        h('button.btn.btn-ghost.btn-sm.quiz-board-rename', { type: 'button', onClick: () => { editing = true; draw(board, mine); } }, t.changeName),
      );
    }
    const input = h('input.quiz-name-input#quiz-name', { type: 'text', maxlength: '24', autocomplete: 'nickname', dir: 'auto', value: board.me.custom ? board.me.name : '', placeholder: board.me.name, 'aria-describedby': 'quiz-name-hint' });
    const form = h(
      'form.quiz-name-form',
      {
        onSubmit: (e) => {
          e.preventDefault();
          const { name, ok } = normalizeNickname(input.value);
          if (!ok) {
            toast(t.nameInvalid, 'error');
            input.focus();
            return;
          }
          saveName(name, board, mine);
        },
      },
      h('label.quiz-label', { for: 'quiz-name' }, t.nickname),
      input,
      h('p.hint-text#quiz-name-hint', {}, t.nameHint),
      h(
        'div.quiz-actions',
        {},
        h('button.btn.btn-primary.btn-sm', { type: 'submit' }, t.saveName),
        h('button.btn.btn-secondary.btn-sm', { type: 'button', onClick: () => { editing = false; draw(board, mine); } }, t.cancel),
        board.me.custom ? h('button.btn.btn-ghost.btn-sm', { type: 'button', onClick: () => saveName('', board, mine) }, t.accountName) : null,
      ),
    );
    queueMicrotask(() => input.focus());
    return form;
  };
  /** Rows the viewer may see; under Livia Ghost, the podium and blurred stand-ins for the rest. */
  const rows = (all, kind, ghost) => {
    const { shown: list, hidden } = boardView(all, { ghost });
    return list.length
      ? h(
          'ol.quiz-board-list',
          {},
          list.map((r) =>
            h(
              `li.quiz-board-row${r.you ? '.is-you' : ''}`,
              {},
              h('span.quiz-board-rank', {}, `${r.rank}`),
              h('span.quiz-board-name', { dir: 'auto' }, r.name, r.you ? h('span.quiz-board-you', {}, ` (${t.you})`) : null),
              h('span.quiz-board-score', { dir: 'ltr' }, kind === 'weekly' ? `${r.correct}/${r.days * DAILY_QUIZ_SIZE}` : `${r.correct}/${r.total ?? DAILY_QUIZ_SIZE}`),
              h('span.quiz-board-time', { dir: 'ltr' }, kind === 'weekly' ? t.days(r.days) : mmss(r.ms)),
            ),
          ),
          hidden ? ghostRows(hidden, list.length) : null,
        )
      : h('p.hint-text', {}, t.boardEmpty);
  };
  /**
   * Stand-ins for the places below the podium: rank and blurred bars, never a name (boardView
   * keeps those rows from the page). A few at most, then the count says the rest.
   */
  const ghostRows = (hidden, from) =>
    h(
      'li.quiz-board-ghost',
      {},
      h(
        'ol.quiz-board-locked',
        { 'aria-hidden': 'true', start: String(from + 1) },
        Array.from({ length: Math.min(hidden, 4) }, (_, i) =>
          h('li.quiz-board-locked-row', {}, h('span.quiz-board-rank', {}, `${from + i + 1}`), h('span.quiz-board-blur', { style: { '--w': `${[62, 48, 70, 54][i]}%` } }), h('span.quiz-board-blur.is-short'), h('span.quiz-board-blur.is-short')),
        ),
      ),
      h(
        'div.quiz-board-ghost-cta',
        {},
        h('p.quiz-board-ghost-count', {}, t.ghostHidden(hidden)),
        h('p.hint-text', {}, t.ghostBoard),
        h(
          'button.btn.btn-secondary.btn-sm.quiz-board-ghost-off',
          {
            type: 'button',
            onClick: () => {
              saveLiviaGhost(false);
              lastGhostQuip = liviaQuip(false, Math.random, lastGhostQuip, pageLang());
              toast(lastGhostQuip, 'info', 4200);
              if (shownBoard) draw(...shownBoard);
            },
          },
          t.ghostOff,
        ),
      ),
    );
  let shownBoard = null;
  const draw = (board, mine) => {
    shownBoard = [board, mine];
    const me = board.daily.find((r) => r.you);
    const toggle = segmented({ label: t.board, options: [{ value: 'daily', label: t.today }, { value: 'weekly', label: t.week }], value: view, onChange: (v) => { view = v; draw(board, mine); } });
    mount(
      body,
      h(
        'div.quiz-board-head',
        {},
        toggle,
        h('span.hint-text', {}, me ? t.yourRank(me.rank, board.players) : t.players(board.players)),
        board.me?.streak ? h('span.quiz-streak-badge', {}, t.streakBadge(board.me.streak)) : null,
      ),
      signedIn() ? nameRow(board, mine) : null,
      mine && !mine.recorded ? h('p.hint-text', {}, t.alreadyCounted) : null,
      // Read on every draw: the switch can change on this page (the button above) or another tab's sync.
      rows(view === 'daily' ? board.daily : board.weekly, view, loadLiviaGhost()),
      signedIn()
        ? null
        : h(
            'div.quiz-board-join',
            {},
            h('p.hint-text', {}, t.joinBoard),
            h('div.quiz-actions', {}, h('button.btn.btn-secondary.btn-sm', { type: 'button', onClick: () => services.account?.signIn('google') }, t.google), h('button.btn.btn-secondary.btn-sm', { type: 'button', onClick: () => services.account?.signIn('github') }, t.github)),
          ),
    );
  };
  const send = () => client.submit({ day, ...submit }, { restDay: restDay() }).then((mine) => [mine.board, mine]);
  const go = client.board(day, { restDay: restDay() }).then((board) => (submit && signedIn() && board.me && !board.me.played ? send() : [board, null]));
  go.then(
    ([board, mine]) => {
      draw(board, mine);
      onBoard(board, mine);
    },
    () => mount(body, h('p.hint-text', {}, t.boardDown)),
  );
  return section;
}

/**
 * The share button for a finished daily quiz; it reads the rank when the board has answered.
 * @param {{ number: number, results: boolean[], streak: () => number, rank: () => ({ rank: number, players: number }|null), lang: 'en'|'he' }} p
 */
function dailyResultButton({ number, results, streak, rank, lang }) {
  // The main action once the daily quiz is played: the squares are what brings friends in.
  return h(
    'button.btn.btn-primary.quiz-share-btn',
    { type: 'button', onClick: () => shareResult(shareText({ number, results, streak: streak(), rank: rank()?.rank ?? null, players: rank()?.players ?? null, lang, url: dailyUrl() })) },
    shareIcon(),
    h('span', {}, ui().share),
  );
}

/** The last hub setup, so "Play again" and coming back keep the player's choice (in memory only). */
let lastSetup = { mode: 'practice', topics: [] };

/**
 * Quiz hub: language, daily quiz, how to play, topic picker, start.
 * @param {HTMLElement} root
 * @returns {() => void} cleanup
 */
export function renderQuizHub(root) {
  let disposed = false;
  let stopPlay = () => {};
  let setup = { mode: lastSetup.mode, topics: [...lastSetup.topics] };
  let lang = loadLang();

  function renderSetup() {
    stopPlay();
    stopPlay = () => {};
    // The hub is the page around the questions: its words follow the page, not the question language.
    const pl = pageLang();
    const t = T[pl];
    const progress = loadQuizProgress();
    const perTopic = topicProgress(progress, QUIZ_INDEX);
    const today = dayKey(new Date());
    const todayResult = progress.daily[today];
    const quizStreak = dailyQuizStreak(progress, new Date(), restDay());

    const pool = () => QUIZ_INDEX.filter((q) => !setup.topics.length || setup.topics.includes(q.topic)).length;
    const scopeLine = h('p.quiz-scope', { 'aria-live': 'polite' });
    const modeNote = h('p.hint-text.quiz-mode-note', textDir(pl));
    const sync = () => {
      const n = setup.topics.length;
      scopeLine.textContent = n ? t.scope(n, pool()) : t.scopeAll(QUIZ_TOPICS.length, QUIZ_INDEX.length);
      modeNote.textContent = t.notes[setup.mode];
      allBtn.setAttribute('aria-pressed', String(n === 0));
      topicBtns.forEach((b) => b.setAttribute('aria-pressed', String(setup.topics.includes(b.dataset.topic))));
    };

    const allBtn = h('button.chip.quiz-all', { type: 'button', 'aria-pressed': 'true', onClick: () => { setup.topics = []; sync(); } }, t.allTopics);
    const topicBtns = QUIZ_TOPICS.map((tp) => {
      const p = perTopic.get(tp.id) ?? { total: 0, known: 0 };
      return h(
        'button.quiz-topic',
        {
          type: 'button',
          'data-topic': tp.id,
          'aria-pressed': 'false',
          onClick: () => {
            setup.topics = setup.topics.includes(tp.id) ? setup.topics.filter((x) => x !== tp.id) : [...setup.topics, tp.id];
            sync();
          },
        },
        h('span.quiz-topic-title', { dir: 'auto', lang: pl }, tp.title[pl]),
        h('span.quiz-topic-blurb', textDir(pl), tp.blurb[pl]),
        h('span.quiz-topic-meta', {}, progressBar(p.known, p.total), h('span', {}, t.known(p.known, p.total))),
      );
    });

    const start = () => {
      lastSetup = { mode: setup.mode, topics: [...setup.topics] };
      startFree({ mode: setup.mode, topics: setup.topics });
    };

    const langPicker = segmented({
      label: t.quizLanguage,
      options: [{ value: 'en', label: 'English' }, { value: 'he', label: 'עברית' }],
      value: lang,
      onChange: (v) => {
        lang = v;
        saveLang(v);
        renderSetup();
      },
    });

    const signNote = h('p.quiz-signin-note', { hidden: Boolean(todayResult) || !dailyQuizNeedsSignIn() }, signInNote());
    const dailyCard = h(
      'section.quiz-daily',
      { 'aria-labelledby': 'quiz-daily-title' },
      h(
        'div.quiz-daily-copy',
        {},
        h('span.eyebrow', {}, t.quizNo(dailyQuizNumber(today))),
        h('h2#quiz-daily-title', {}, t.daily),
        h('p.hint-text', {}, todayResult ? t.doneToday(todayResult.correct, todayResult.total, formatCountdown(msUntilNextDaily(new Date()), pl)) : t.dailyBlurb(DAILY_QUIZ_SIZE)),
        signNote,
        ghostSwitch({
          playedOnBoard: Boolean(todayResult && !todayResult.ghost),
          // A ghost play needs no sign-in, so the note beside Play follows the switch.
          onChange: () => (signNote.hidden = Boolean(todayResult) || !dailyQuizNeedsSignIn()),
        }),
      ),
      h(
        'div.quiz-daily-side',
        {},
        quizStreak ? h('span.quiz-streak', {}, t.quizStreak(quizStreak)) : null,
        h(`a.btn${todayResult ? '.btn-secondary' : '.btn-primary'}`, { href: '#/quiz/daily' }, todayResult ? t.seeToday : t.playToday),
        h('a.btn.btn-ghost', { href: '#/quiz/board' }, t.board),
        shareButton({ compact: true, name: t.shareDaily, get: (l) => quizDailyShare({ number: dailyQuizNumber(today), size: DAILY_QUIZ_SIZE, lang: l }) }),
      ),
    );

    mount(
      root,
      h(
        'div.page.quiz-page',
        {},
        pageHead({
          eyebrow: t.eyebrow,
          title: t.title,
          extras: guideBtn(),
          sub: quizSub({ playedToday: Boolean(todayResult), lang: pl }),
          actions: shareButton({ name: t.shareQuiz, get: (l) => quizShare({ lang: l }) }),
        }),
        dailyCard,
        h('div.quiz-field.quiz-lang', {}, h('span.quiz-label', {}, t.language), langPicker, h('p.hint-text', {}, t.langHint)),
        h(
          'section.quiz-setup',
          { 'aria-labelledby': 'quiz-setup-title' },
          h('h2.section-title#quiz-setup-title', {}, t.freePlay),
          h(
            'div.quiz-field',
            { 'data-tour': 'quiz-mode' },
            h('span.quiz-label', { id: 'quiz-mode-label' }, t.howToPlay),
            segmented({ label: t.howToPlay, options: QUIZ_MODES.map((m) => ({ value: m.id, label: t.modes[m.id] ?? m.label })), value: setup.mode, onChange: (v) => { setup.mode = v; sync(); } }),
            modeNote,
          ),
          h('div.quiz-field', {}, h('div.quiz-topics-head', {}, h('span.quiz-label', {}, t.topics), allBtn), h('div.quiz-topic-grid', { role: 'group', 'aria-label': t.topicsGroup }, topicBtns)),
          h('div.quiz-start', {}, scopeLine, h(`button.btn${todayResult ? '.btn-primary' : '.btn-secondary'}.quiz-start-btn`, { type: 'button', onClick: start }, t.start)),
        ),
        siteFooter(),
      ),
    );
    sync();
  }

  /** Picks ids from the index, loads their topics, then plays. */
  function startFree({ mode, topics, only = null }) {
    // Play again and Retry missed leave the results screen: end its count first
    stopPlay();
    stopPlay = () => {};
    const seed = Date.now() >>> 0;
    const ids = pickIds({ index: QUIZ_INDEX, topics, count: only ? null : quizMode(mode).count, seed, mastered: masteredIds(loadQuizProgress()), only });
    const playLang = lang;
    loadAndStart(root, {
      ids,
      lang: playLang,
      build: (questions) => buildQuiz({ questions, ids, mode, topics, seed, now: Date.now() }),
      onReady: (session) => play(session, playLang),
      onBack: renderSetup,
      isDisposed: () => disposed,
    });
  }

  function play(session, playLang) {
    stopPlay = renderPlay(root, {
      session,
      lang: playLang,
      onDone: (finished) => {
        const before = loadQuizProgress();
        saveQuizProgress(recordSession(before, finished));
        dispatchEvent(new CustomEvent('practice:done', { detail: { kind: 'quiz' } }));
        stopPlay = renderResults(root, {
          session: finished,
          lang: playLang,
          prevBest: before.best[finished.mode] ?? 0,
          onAgain: () => startFree({ mode: finished.mode, topics: finished.topics }),
          onRetryMissed: (ids) => startFree({ mode: 'practice', topics: [], only: ids }),
          onBack: renderSetup,
        });
      },
      onQuit: renderSetup,
    });
  }

  renderSetup();
  return () => {
    disposed = true;
    stopPlay();
  };
}

/**
 * Today's daily quiz. Played once for the record; once done, the page shows the result and can
 * replay it for practice without changing it. The same questions in either language.
 * @param {HTMLElement} root
 * @returns {() => void} cleanup
 */
export function renderDailyQuiz(root) {
  let disposed = false;
  let stop = () => {};
  const today = dayKey(new Date());
  const number = dailyQuizNumber(today);
  const lang = loadLang();
  const t = ui();

  function begin() {
    stop();
    stop = () => {};
    // Read when the quiz starts: the switch decides this play, not one made after it.
    const ghost = loadLiviaGhost();
    loadAndStart(root, {
      ids: dailyQuizIds(QUIZ_INDEX, today),
      lang,
      build: (questions) => startDailyQuiz({ index: QUIZ_INDEX, questions, day: today, now: Date.now() }),
      onReady: (session) => {
        stop = renderPlay(root, {
          session,
          lang,
          title: ghost ? `${t.dailyTitle(number)} · ${GHOST}` : t.dailyTitle(number),
          onDone: (finished) => {
            const before = loadQuizProgress();
            const first = !before.daily[today];
            const play = { answers: authoredChoices(finished), ms: Math.max(0, (finished.endedAt ?? Date.now()) - finished.startedAt) };
            saveQuizProgress(recordSession(before, finished, play, { ghost }));
            dispatchEvent(new CustomEvent('practice:done', { detail: { kind: 'quiz' } }));
            const results = finished.answers.map((a) => a.correct);
            // Only the first play of the day goes to the server; a replay is practice, but it still
            // delivers the stored first play if the server never got it.
            // don't touch / a ghost first play is never sent; a ghost replay still delivers a stored board play
            const submit = first ? (ghost ? null : play) : (before.daily[today]?.play ?? null);
            const kept = first ? ghost : Boolean(before.daily[today]?.ghost);
            stop = renderResults(root, { session: finished, lang, daily: { number, first, day: today, results, submit, ghost: kept, streak: dailyQuizStreak(loadQuizProgress(), new Date(), restDay()) }, onAgain: begin, onRetryMissed: null, onBack: () => (location.hash = '#/quiz') });
          },
          onQuit: () => (location.hash = '#/quiz'),
        });
      },
      onBack: () => (location.hash = '#/quiz'),
      isDisposed: () => disposed,
    });
  }

  /**
   * Today's first play needs an account where the site has them: plays at once when signed in,
   * waits while a stored session is checked, otherwise asks to sign in and starts on sign-in.
   */
  let unsubscribe = () => {};
  function gate() {
    const account = services.account;
    const state = account?.get?.();
    const access = dailyQuizAccess({ accounts: Boolean(account?.config?.enabled), status: state?.status, ghost: loadLiviaGhost() });
    if (access === 'play') {
      unsubscribe();
      unsubscribe = () => {};
      begin();
      return;
    }
    const card =
      access === 'wait'
        ? loadingState({ label: t.gateChecking, rows: 2 })
        : h(
            'section.quiz-result-card.quiz-gate',
            { 'aria-labelledby': 'quiz-gate-title', ...textDir(pageLang()) },
            h('span.eyebrow', {}, t.dailyTitle(number)),
            h('h1#quiz-gate-title', {}, t.gateTitle),
            h('p.hint-text', {}, t.gateBody),
            h('p.hint-text', {}, t.ghostGate),
            state?.error ? h('p.hint-text', { role: 'alert' }, state.error) : null,
            h(
              'div.quiz-actions',
              {},
              h('button.btn.btn-primary', { type: 'button', onClick: () => account.signIn('google') }, t.google),
              h('button.btn.btn-secondary', { type: 'button', onClick: () => account.signIn('github') }, t.github),
              h('button.btn.btn-secondary.quiz-ghost-play', { type: 'button', onClick: () => { saveLiviaGhost(true); gate(); } }, t.ghostPlay),
              h('a.btn.btn-ghost', { href: '#/quiz/board' }, t.board),
              h('a.btn.btn-ghost', { href: '#/quiz' }, t.moreQuizzes),
            ),
          );
    mount(root, h('div.page.page-narrow.quiz-page', {}, card, siteFooter()));
  }

  const done = loadQuizProgress().daily[today];
  let boardRank = null;
  let boardStreak = null;
  if (!done) {
    // Re-checked on every account change: the session check finishing, a sign-in, an error.
    if (services.account?.subscribe) unsubscribe = services.account.subscribe(() => !disposed && gate());
    gate();
  } else {
    mount(
      root,
      h(
        'div.page.page-narrow.quiz-page',
        {},
        h(
          'section.quiz-result-card',
          { 'aria-labelledby': 'quiz-done-title' },
          h('span.eyebrow', {}, t.dailyTitle(number)),
          h('h1#quiz-done-title', {}, t.doneTitle),
          h('p.quiz-big', {}, `${done.correct} / ${done.total}`),
          done.results ? h('ol.quiz-squares.quiz-squares-lg', { 'aria-label': t.squares(done.correct, done.total) }, done.results.map((ok) => h(`li.quiz-square${ok ? '.is-correct' : '.is-wrong'}`))) : null,
          h('p.hint-text', {}, t.newIn(formatCountdown(msUntilNextDaily(new Date()), pageLang()))),
          done.ghost ? h('p.quiz-ghost-kept', {}, t.ghostKept) : null,
          h(
            'div.quiz-actions',
            {},
            done.results ? dailyResultButton({ number, results: done.results, streak: () => boardStreak ?? dailyQuizStreak(loadQuizProgress(), new Date(), restDay()), rank: () => boardRank, lang }) : null,
            h(`button.btn${done.results ? '.btn-secondary' : '.btn-primary'}`, { type: 'button', onClick: begin }, t.playItAgain),
            h('a.btn.btn-ghost', { href: '#/quiz' }, t.moreQuizzes),
          ),
        ),
        boardBlock({ day: today, submit: done.play ?? null, onBoard: (board) => { const me = board.daily.find((r) => r.you); boardRank = me ? { rank: me.rank, players: board.players } : null; boardStreak = board.me?.streak ?? null; } }),
        siteFooter(),
      ),
    );
  }
  return () => {
    disposed = true;
    unsubscribe();
    stop();
  };
}

/**
 * The leaderboard page (#/quiz/board): today's and this week's board for the daily quiz, open to
 * everyone; signed-in players also see their synced streak.
 * @param {HTMLElement} root
 * @returns {() => void} cleanup
 */
export function renderQuizBoard(root) {
  const t = ui();
  const today = dayKey(new Date());
  const number = dailyQuizNumber(today);
  const done = loadQuizProgress().daily[today];
  // Filled in when the board answers, so a share names the sharer's place on it.
  let mine = null;
  let players = null;
  mount(
    root,
    h(
      'div.page.page-narrow.quiz-page',
      {},
      pageHead({
        eyebrow: t.dailyTitle(number),
        title: t.board,
        sub: quizBoardSub({ lang: pageLang() }),
        actions: shareButton({ name: t.shareBoard, get: (l) => quizBoardShare({ number, rank: mine?.rank ?? null, players, size: DAILY_QUIZ_SIZE, lang: l }) }),
      }),
      h('div.quiz-actions.quiz-board-cta', {}, h(`a.btn${done ? '.btn-secondary' : '.btn-primary'}`, { href: '#/quiz/daily' }, done ? t.seeToday : t.playToday), h('a.btn.btn-ghost', { href: '#/quiz' }, t.moreQuizzes)),
      boardBlock({ day: today, submit: done?.play ?? null, onBoard: (board) => { mine = board.daily.find((r) => r.you) ?? null; players = board.players ?? null; } }),
      siteFooter(),
    ),
  );
  return () => {};
}

/**
 * The play screen. Draws one question at a time; answering reveals the right option, why it is
 * right and, after a miss, why the chosen option is wrong; then Next (or Enter) moves on.
 * @param {HTMLElement} root
 * @param {{ session: import('../../modes/quiz.js').QuizSession, lang: 'en'|'he', title?: string, onDone: (s: any) => void, onQuit: () => void }} opts
 * @returns {() => void} cleanup
 */
function renderPlay(root, { session, lang, title = '', onDone, onQuit }) {
  // Two languages meet here: the question card, its counter and verdict read in the question
  // language (`q`); the screen around it (the HUD's title and buttons, Next) in the page's (`t`).
  const pl = pageLang();
  const t = T[pl];
  const q = T[lang];
  let s = session;
  let revealed = false;
  let finished = false;
  let timer = 0;
  const mode = quizMode(s.mode);
  const capped = s.mode === 'survival';

  const counter = h('span.quiz-counter', textDir(lang));
  const clockEl = h('span.quiz-clock', { role: 'timer', 'aria-label': t.timeLeft });
  const livesEl = h('span.quiz-lives');
  const bar = h('div.quiz-bar', { 'aria-hidden': 'true' }, h('span.quiz-bar-fill'));
  const body = h('div.quiz-body');
  const live = h('p.sr-only', { 'aria-live': 'assertive', ...textDir(lang) });
  const quitBtn = h('button.btn.btn-ghost.btn-sm', { type: 'button', onClick: () => quit() }, t.leave);

  const finish = () => {
    if (finished) return;
    finished = true;
    cleanup();
    onDone(endQuiz(s, Date.now()));
  };

  const quit = async () => {
    if (!s.answers.length) return (cleanup(), onQuit());
    const ok = await confirmDialog({ title: t.endTitle, body: t.endBody, confirmLabel: t.endConfirm });
    if (ok) finish();
  };

  function drawHud() {
    // Leaving before any answer saves nothing; after one, ending scores the session.
    quitBtn.textContent = s.answers.length ? t.end : t.leave;
    const n = Math.min(s.answers.length + (revealed ? 0 : 1), s.questions.length);
    counter.textContent = capped ? q.question(Math.max(1, n)) : q.question(n, s.questions.length);
    bar.firstChild.style.width = `${(s.answers.length / Math.max(1, s.questions.length)) * 100}%`;
    bar.hidden = capped;
    if (s.lives != null) {
      mount(livesEl, Array.from({ length: mode.lives }, (_, i) => h(`span.quiz-life${i < s.lives ? '.is-on' : ''}`, { 'aria-hidden': 'true' })), h('span.sr-only', {}, t.livesLeft(s.lives, mode.lives)));
    }
    const left = timeLeft(s, Date.now());
    if (left != null) {
      clockEl.textContent = clock(left);
      clockEl.classList.toggle('is-low', left <= 15000);
    }
  }

  function drawQuestion() {
    const item = s.questions[s.answers.length];
    if (!item) return finish();
    revealed = false;
    const optionBtns = item.options.map((text, i) =>
      h('li', {}, h('button.quiz-option', { type: 'button', 'data-index': String(i), 'aria-keyshortcuts': String(i + 1), onClick: () => choose(i) }, h('span.quiz-key', { 'aria-hidden': 'true' }, LETTERS[i]), h('span.quiz-option-text', {}, qText(text, lang)))),
    );
    mount(
      body,
      h(
        'article.quiz-card',
        { 'aria-labelledby': 'quiz-q', ...textDir(lang) },
        h('div.quiz-q-meta', {}, h('span.tag', { dir: 'auto' }, topicTitle(item.topic, lang)), h('span.quiz-level', {}, q.levels[item.level] ?? item.level)),
        h('h2.quiz-q#quiz-q', { tabindex: '-1' }, qText(item.q, lang)),
        // Code reads left to right in either language.
        item.code ? h('pre.quiz-code', { dir: 'ltr', lang: 'en' }, h('code', {}, item.code)) : null,
        h('ol.quiz-options', { 'aria-label': q.answers }, optionBtns),
        h('div.quiz-feedback'),
      ),
    );
    drawHud();
    body.querySelector('.quiz-q')?.focus({ preventScroll: true });
  }

  function choose(i) {
    if (revealed || finished) return;
    const item = currentQuestion(s);
    if (!item) return;
    s = answerQuestion(s, i, Date.now());
    revealed = true;
    const correct = i === item.answer;
    body.querySelectorAll('.quiz-option').forEach((b, k) => {
      b.disabled = true;
      if (k === item.answer) b.classList.add('is-correct');
      else if (k === i) b.classList.add('is-wrong');
      if (k === i) b.setAttribute('aria-describedby', 'quiz-verdict');
    });
    const over = isOver(s, Date.now());
    const nextBtn = h('button.btn.btn-primary.quiz-next', { type: 'button', onClick: next }, over ? t.seeResults : t.next);
    const whyNot = !correct && item.wrong?.[i];
    mount(
      body.querySelector('.quiz-feedback'),
      h(`p.quiz-verdict${correct ? '.is-correct' : '.is-wrong'}#quiz-verdict`, {}, correct ? q.correct : q.notQuite(LETTERS[item.answer])),
      h('p.quiz-why', {}, qText(item.why, lang)),
      whyNot ? h('p.quiz-why-not', {}, h('span.quiz-review-label', {}, q.whyNot(LETTERS[i])), ' ', qText(whyNot, lang)) : null,
      item.ref ? h('a.quiz-ref', { href: item.ref, target: '_blank', rel: 'noopener noreferrer' }, t.readMore) : null,
      nextBtn,
    );
    live.textContent = correct ? q.correct : `${q.notQuite(LETTERS[item.answer])} ${item.options[item.answer]}`;
    drawHud();
    nextBtn.focus({ preventScroll: true });
    revealFeedback();
  }

  /**
   * Brings the verdict, the explanation and Next into view. scrollIntoView cannot: it does not
   * know the sticky HUD above or a bottom bar, so on a phone Next landed under the tab bar.
   */
  function revealFeedback() {
    const fb = body.querySelector('.quiz-feedback');
    if (!fb) return;
    const hud = root.querySelector('.quiz-hud')?.getBoundingClientRect();
    const tab = document.querySelector('.tab-bar');
    const tabTop = tab && tab.getClientRects().length ? tab.getBoundingClientRect().top : window.innerHeight;
    const r = fb.getBoundingClientRect();
    const dy = revealDelta({ top: r.top, bottom: r.bottom, viewTop: (hud?.bottom ?? 0) + 8, viewBottom: Math.min(window.innerHeight, tabTop) - 12 });
    if (dy) window.scrollBy({ top: dy, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  function next() {
    if (!revealed || finished) return;
    if (isOver(s, Date.now())) return finish();
    s = showNext(s, Date.now());
    drawQuestion();
    // A new question starts at the top. Scrolling to the HUD did nothing: a sticky element is
    // always "in view", so the next question could start hidden under it.
    window.scrollTo(0, 0);
  }

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
    const k = e.key.toLowerCase();
    const idx = /^[1-5]$/.test(k) ? Number(k) - 1 : LETTERS.map((l) => l.toLowerCase()).indexOf(k);
    if (!revealed && idx >= 0 && idx < (currentQuestion(s)?.options.length ?? 0)) {
      e.preventDefault();
      choose(idx);
    } else if (revealed && e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      next();
    }
  };

  function cleanup() {
    clearInterval(timer);
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('quiz-playing');
  }

  if (!s.questions.length) {
    mount(root, h('div.page.page-narrow', {}, h('p', textDir(pl), t.none), h('button.btn.btn-secondary', { type: 'button', onClick: onQuit }, t.back)));
    return () => {};
  }

  mount(
    root,
    h(
      'div.page.page-narrow.quiz-page.quiz-play',
      {},
      h(
        'div.quiz-hud',
        textDir(pl),
        h('div.quiz-hud-row', {}, h('span.eyebrow', {}, title || `${t.modes[mode.id]}${s.topics.length === 1 ? `: ${topicTitle(s.topics[0], pl)}` : ''}`), quitBtn),
        h('div.quiz-hud-row', {}, counter, s.lives != null ? livesEl : null, s.deadline != null ? clockEl : null),
        bar,
      ),
      body,
      live,
    ),
  );
  document.addEventListener('keydown', onKey);
  // On a phone the bottom tab bar steps aside while a question is on screen (app.css), as it does
  // in a problem: the HUD has Leave / End.
  document.body.classList.add('quiz-playing');
  if (s.deadline != null) {
    timer = setInterval(() => {
      if (isOver(s, Date.now()) && !revealed) return finish();
      if (timeLeft(s, Date.now()) === 0) return finish();
      drawHud();
    }, 250);
  }
  drawQuestion();
  return cleanup;
}

/**
 * Results: score, a per-topic breakdown, and every missed question with its answer, why it is
 * right, and why the chosen option is wrong.
 * @param {HTMLElement} root
 * @param {{ session: any, lang: 'en'|'he', prevBest?: number, daily?: { number: number, first: boolean, streak: number, day: string, results: boolean[], submit: any, ghost?: boolean }|null, onAgain: () => void, onRetryMissed: ((ids: string[]) => void)|null, onBack: () => void }} opts
 * @returns {() => void}
 */
function renderResults(root, { session, lang, prevBest = 0, daily = null, onAgain, onRetryMissed, onBack }) {
  // The page in its language; each missed question, as it was asked, in the question language.
  const pl = pageLang();
  const t = T[pl];
  const q = T[lang];
  const asked = lang === pl ? {} : textDir(lang);
  let boardRank = null;
  let boardStreak = null;
  const sum = quizSummary(session, (id) => topicTitle(id, pl));
  const mode = quizMode(session.mode);
  const answerOf = new Map(session.answers.map((a) => [a.id, a.choice]));
  const newBest = !daily && sum.correct > prevBest && sum.correct > 0;
  const secs = Math.round(sum.ms / 1000);
  const lines = [
    t.accuracy(sum.accuracy),
    t.duration(Math.floor(secs / 60), secs % 60),
    daily ? (daily.first ? t.streak(daily.streak) : t.replay) : newBest ? t.newBest : prevBest ? t.best(prevBest) : null,
  ].filter(Boolean);
  const headline = session.mode === 'survival' ? t.survivalHead(sum.correct) : sum.correct === sum.total && sum.total ? t.clean : sum.accuracy >= 70 ? t.solid : t.again;

  // The score counts up from 0 (a fresh result every time); a clean sheet ends in a small burst
  // of green and amber hexes (docs/archive/SITEWIDE_LOOK_PLAN.md D6). Both finish inside 700 ms + the burst.
  const scoreText = (n) => (session.mode === 'survival' ? `${n}` : `${n} / ${sum.total}`);
  const big = h('p.quiz-big', { dir: 'ltr' }, scoreText(sum.correct));
  const clean = session.mode !== 'survival' && sum.total > 0 && sum.correct === sum.total;
  mount(
    root,
    h(
      'div.page.page-narrow.quiz-page.quiz-results',
      textDir(pl),
      h(
        'section.quiz-result-card',
        { 'aria-labelledby': 'quiz-result-title' },
        h('span.eyebrow', {}, daily ? t.dailyTitle(daily.number) : t.results(t.modes[mode.id])),
        h('h1#quiz-result-title', { tabindex: '-1' }, headline),
        big,
        daily ? h('ol.quiz-squares.quiz-squares-lg', { 'aria-hidden': 'true' }, daily.results.map((ok) => h(`li.quiz-square${ok ? '.is-correct' : '.is-wrong'}`))) : null,
        h('ul.quiz-result-facts', {}, lines.map((l) => h('li', {}, l))),
        daily?.ghost ? h('p.quiz-ghost-kept', {}, t.ghostKept) : null,
        h(
          'div.quiz-actions',
          {},
          daily ? dailyResultButton({ number: daily.number, results: daily.results, streak: () => boardStreak ?? daily.streak, rank: () => boardRank, lang }) : null,
          h(`button.btn${daily ? '.btn-secondary' : '.btn-primary'}`, { type: 'button', onClick: onAgain }, daily ? t.playItAgain : t.playAgain),
          onRetryMissed && sum.missed.length ? h('button.btn.btn-secondary', { type: 'button', onClick: () => onRetryMissed(sum.missed.map((q) => q.id)) }, t.retryMissed(sum.missed.length)) : null,
          h('button.btn.btn-ghost', { type: 'button', onClick: onBack }, daily ? t.moreQuizzes : t.changeSetup),
          daily ? null : shareButton({ name: t.shareScore, get: (l) => quizResultShare({ mode: session.mode, correct: sum.correct, total: sum.total, topic: session.topics.length === 1 ? topicTitle(session.topics[0], l) : null, lang: l }) }),
        ),
      ),
      daily
        ? boardBlock({
            day: daily.day,
            submit: daily.submit,
            onBoard: (board) => {
              const me = board.daily.find((r) => r.you);
              boardRank = me ? { rank: me.rank, players: board.players } : null;
              boardStreak = board.me?.streak ?? null;
            },
          })
        : null,
      sum.byTopic.length > 1
        ? h(
            'section.quiz-breakdown',
            { 'aria-labelledby': 'quiz-topics-title' },
            h('h2.section-title#quiz-topics-title', {}, t.byTopic),
            h('ul.quiz-topic-scores', {}, sum.byTopic.map((tp) => h('li', {}, h('span.quiz-ts-title', { dir: 'auto' }, tp.title), progressBar(tp.correct, tp.answered), h('span.quiz-ts-score', { dir: 'ltr' }, `${tp.correct} / ${tp.answered}`)))),
          )
        : null,
      sum.missed.length
        ? h(
            'section.quiz-review',
            { 'aria-labelledby': 'quiz-review-title' },
            h('h2.section-title#quiz-review-title', {}, t.reviewMissed(sum.missed.length)),
            h(
              'ol.quiz-review-list',
              {},
              sum.missed.map((item) => {
                const chosen = answerOf.get(item.id);
                return h(
                  'li.quiz-review-item',
                  asked,
                  h('div.quiz-q-meta', {}, h('span.tag', { dir: 'auto' }, topicTitle(item.topic, lang))),
                  h('p.quiz-review-q', {}, qText(item.q, lang)),
                  item.code ? h('pre.quiz-code', { dir: 'ltr', lang: 'en' }, h('code', {}, item.code)) : null,
                  h('p.quiz-review-line.is-wrong', {}, h('span.quiz-review-label', {}, q.yourAnswer), qText(item.options[chosen] ?? '-', lang)),
                  item.wrong?.[chosen] ? h('p.quiz-why-not', {}, qText(item.wrong[chosen], lang)) : null,
                  h('p.quiz-review-line.is-correct', {}, h('span.quiz-review-label', {}, q.answer), qText(item.options[item.answer], lang)),
                  h('p.quiz-why', {}, qText(item.why, lang)),
                );
              }),
            ),
          )
        : null,
      siteFooter(),
    ),
  );
  const stopCount = countFresh(big, sum.correct, scoreText, () => clean && big.isConnected && burst(big, { count: 18, colors: ['var(--ok)', 'var(--accent)'] }));
  root.querySelector('#quiz-result-title')?.focus({ preventScroll: true });
  window.scrollTo?.(0, 0);
  return () => stopCount();
}
