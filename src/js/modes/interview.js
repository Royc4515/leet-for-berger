/**
 * Interview Simulator: pure session logic (timer, lockdown counters, analytics).
 * The view layer (ui/views/interview.js) owns DOM and lockdown side effects; this file
 * stays pure so the scoring rules are unit-testable.
 */

export const DEFAULT_DURATION_MS = 45 * 60 * 1000;
export const WARNING_MS = 5 * 60 * 1000;

/**
 * @param {{ problemIds: string[], durationMs?: number, now?: number }} opts
 */
export function createSession({ problemIds, durationMs = DEFAULT_DURATION_MS, now = Date.now() }) {
  if (!problemIds.length) throw new Error('An interview needs at least one problem.');
  return {
    problemIds,
    durationMs,
    startedAt: now,
    endedAt: null,
    tabSwitches: 0,
    runs: 0,
    submissions: 0,
    perProblem: Object.fromEntries(problemIds.map((id) => [id, { bestPassed: 0, total: 15, attempts: 0, acceptedAtMs: null, hints: 0 }])),
  };
}

/**
 * Time left in the session, frozen at `endedAt` once the session is finished.
 * @param {ReturnType<typeof createSession>} session
 * @param {number} [now]
 * @returns {number} milliseconds, never negative
 */
export function remainingMs(session, now = Date.now()) {
  const end = session.endedAt ?? now;
  return Math.max(0, session.durationMs - (end - session.startedAt));
}

/**
 * Whether the session was finished or its time ran out.
 * @param {ReturnType<typeof createSession>} session
 * @param {number} [now]
 * @returns {boolean}
 */
export function isOver(session, now = Date.now()) {
  return session.endedAt !== null || remainingMs(session, now) === 0;
}

/**
 * Pure timer snapshot for the session banner: time left, whether we are in the final 5-minute
 * warning window, and whether time has expired. `now` stays a parameter (invariant 6).
 * @param {ReturnType<typeof createSession>} session
 * @param {number} [now]
 * @returns {{ ms: number, warning: boolean, expired: boolean }}
 */
export function timerState(session, now = Date.now()) {
  const ms = remainingMs(session, now);
  return { ms, warning: ms > 0 && ms <= WARNING_MS, expired: ms === 0 };
}

/**
 * Per-problem status for the session problem switcher and report.
 * @param {ReturnType<typeof createSession>} session
 * @param {string} problemId
 * @returns {'solved' | 'tried' | 'todo'}
 */
export function problemStatus(session, problemId) {
  const p = session.perProblem[problemId];
  if (!p) return 'todo';
  if (p.acceptedAtMs !== null) return 'solved';
  if ((p.attempts ?? 0) > 0 || p.bestPassed > 0) return 'tried';
  return 'todo';
}

const BAND_LABELS = {
  en: { strong: 'Strong', mid: 'Developing', low: 'Needs work' },
  he: { strong: 'חזק', mid: 'מתפתח', low: 'דורש עוד עבודה' },
};

/**
 * Plain-text label of a score band in the page language (docs/I18N.md).
 * @param {'strong' | 'mid' | 'low' | string} band
 * @param {'en' | 'he'} [lang]
 * @returns {string} the label, or '' for an unknown band
 */
export function bandLabel(band, lang = 'en') {
  return (BAND_LABELS[lang] ?? BAND_LABELS.en)[band] ?? '';
}

/**
 * Score colour band and plain-text label (never colour alone, docs/DESIGN.md rule 6).
 * @param {number} score
 * @param {'en' | 'he'} [lang]
 * @returns {{ band: 'strong' | 'mid' | 'low', label: string }}
 */
export function scoreBand(score, lang = 'en') {
  const band = score >= 75 ? 'strong' : score >= 45 ? 'mid' : 'low';
  return { band, label: bandLabel(band, lang) };
}

/**
 * @param {ReturnType<typeof createSession>} session
 * @param {{ problemId: string, passed: number, total: number, accepted: boolean, kind: 'run'|'submit', now?: number }} ev
 */
export function recordAttempt(session, { problemId, passed, total, accepted, kind, now = Date.now() }) {
  if (isOver(session, now)) return session;
  const prev = session.perProblem[problemId];
  if (!prev) return session;
  const acceptedAtMs = prev.acceptedAtMs ?? (accepted && kind === 'submit' ? now - session.startedAt : null);
  return {
    ...session,
    runs: session.runs + (kind === 'run' ? 1 : 0),
    submissions: session.submissions + (kind === 'submit' ? 1 : 0),
    perProblem: {
      ...session.perProblem,
      // ...prev keeps fields other steps own (the hint count).
      [problemId]: { ...prev, bestPassed: Math.max(prev.bestPassed, passed), total, attempts: (prev.attempts ?? 0) + 1, acceptedAtMs },
    },
  };
}

/**
 * Counts one switch away from the tab (lockdown integrity signal). Ignored once the session is
 * over, so leaving the tab to read the report never costs points.
 * @param {ReturnType<typeof createSession>} session
 * @param {number} [now]
 * @returns {ReturnType<typeof createSession>} a new session object
 */
export function recordTabSwitch(session, now = Date.now()) {
  return isOver(session, now) ? session : { ...session, tabSwitches: session.tabSwitches + 1 };
}

/**
 * Counts one hint opened on a problem (its topic or one of its hints). Ignored once the session
 * is over, and for a problem outside the session.
 * @param {ReturnType<typeof createSession>} session
 * @param {string} problemId
 * @param {number} [now]
 * @returns {ReturnType<typeof createSession>} a new session object
 */
export function recordHint(session, problemId, now = Date.now()) {
  const p = session.perProblem[problemId];
  if (!p || isOver(session, now)) return session;
  return { ...session, perProblem: { ...session.perProblem, [problemId]: { ...p, hints: (p.hints ?? 0) + 1 } } };
}

/** Points one opened hint costs, and the most hints can cost in one session. */
export const HINT_COST = 3;
export const HINT_COST_MAX = 15;

/**
 * Ends the session. Idempotent; `endedAt` is capped at the deadline so finishing late never
 * reports more time used than the session allowed.
 * @param {ReturnType<typeof createSession>} session
 * @param {number} [now]
 * @returns {ReturnType<typeof createSession>} a new session object
 */
export function finish(session, now = Date.now()) {
  return session.endedAt ? session : { ...session, endedAt: Math.min(now, session.startedAt + session.durationMs) };
}

/**
 * Score: test coverage dominates, speed is a tiebreaker-sized bonus, and integrity
 * violations and opened hints cost points (an interviewer notes a hint too, but it is not
 * cheating, so it costs less than a tab switch). Weights are intentionally simple so a candidate
 * can predict them.
 * @param {ReturnType<typeof createSession>} session
 * @param {number} [now] used only while the session is still running; a finished one uses endedAt
 * @param {'en' | 'he'} [lang] language of the band label
 * @returns {{ score: number, band: ReturnType<typeof scoreBand>, usedMs: number, solved: number, problems: object[], runs: number, submissions: number, tabSwitches: number, hints: number }}
 */
export function analytics(session, now = Date.now(), lang = 'en') {
  const problems = Object.entries(session.perProblem).map(([id, p]) => ({
    id,
    coverage: p.total ? p.bestPassed / p.total : 0,
    attempts: p.attempts ?? 0,
    status: problemStatus(session, id),
    solved: p.acceptedAtMs !== null,
    solveTimeMs: p.acceptedAtMs,
    // Sessions saved before hints existed have no count.
    hints: p.hints ?? 0,
  }));
  const usedMs = (session.endedAt ?? now) - session.startedAt;
  const coverage = problems.reduce((a, p) => a + p.coverage, 0) / problems.length;
  const speedBonus = problems.filter((p) => p.solved).length ? Math.max(0, 1 - usedMs / session.durationMs) * 10 : 0;
  const integrityPenalty = Math.min(20, session.tabSwitches * 5);
  const hints = problems.reduce((a, p) => a + p.hints, 0);
  const hintPenalty = Math.min(HINT_COST_MAX, hints * HINT_COST);
  const score = Math.max(0, Math.round(coverage * 90 + speedBonus - integrityPenalty - hintPenalty));
  return {
    score,
    band: scoreBand(score, lang),
    usedMs,
    solved: problems.filter((p) => p.solved).length,
    problems,
    runs: session.runs,
    submissions: session.submissions,
    tabSwitches: session.tabSwitches,
    hints,
  };
}

export function formatClock(ms) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
