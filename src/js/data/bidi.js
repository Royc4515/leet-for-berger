/**
 * Bidi runs for Hebrew text that quotes code, numbers and English terms.
 *
 * In a right-to-left paragraph the Unicode bidi algorithm reorders the neutral characters
 * (spaces, brackets, minus signs, operators) between left-to-right words: "-4 -1" shows as
 * "-4 1-" and "new ArrayList<>()" as "()<>new ArrayList". Wrapping each such run in its own
 * left-to-right isolate (<bdi dir="ltr">) keeps it in source order while the sentence around it
 * still reads right to left. Pure: the view turns the segments into elements.
 */

const HEBREW = /[֐-׿יִ-ﭏ]/;
// A run: everything between Hebrew letters, starting at a non-space character.
const RUN = /[^\s֐-׿יִ-ﭏ][^֐-׿יִ-ﭏ]*/g;
// Sentence punctuation and spacing after a run belong to the Hebrew sentence, not to the code; so
// does an opening bracket whose words are Hebrew ("index (איפה זה היה)"), or it lands on the wrong side.
const TRAIL = /[\s,.;:!?([{]+$/;
const STRONG_LTR = /[A-Za-z0-9]/;

/**
 * Splits text into Hebrew and left-to-right segments. Text with no Hebrew is one ltr segment
 * (an answer like "1 2 3" or "O(n^2)").
 * @param {string} text
 * @returns {{ text: string, ltr: boolean }[]} segments in source order; joined they equal `text`
 */
export function bidiSegments(text) {
  const s = String(text ?? '');
  if (!s) return [];
  if (!HEBREW.test(s)) return [{ text: s, ltr: STRONG_LTR.test(s) }];
  const out = [];
  let at = 0;
  const push = (t, ltr) => {
    if (!t) return;
    const last = out[out.length - 1];
    if (last && last.ltr === ltr && !ltr) last.text += t;
    else out.push({ text: t, ltr });
  };
  // Part of a run: its code in an isolate, the spaces at its edges left to the sentence.
  const pushRun = (t) => {
    // "). post-order": punctuation that ends the Hebrew sentence before the run is the sentence's.
    const m = t.match(/^((?:\s|[.,;:!?]+(?=\s))*)([\s\S]*?)(\s*)$/);
    push(m[1], false);
    if (STRONG_LTR.test(m[2])) push(m[2], true);
    else push(m[2], false);
    push(m[3], false);
  };
  for (const [start0, run0] of runs(s)) {
    let start = start0;
    let run = run0;
    // "ב-Java": the hyphen joins a Hebrew prefix to the word, so it stays with the Hebrew.
    // "הוא -4": after a space it is a minus sign and belongs to the number.
    if (run[0] === '-' && start > 0 && HEBREW.test(s[start - 1])) {
      start += 1;
      run = run.slice(1);
    }
    // "הפוך. undo": the full stop ends the Hebrew sentence before it; a "..." glued to a word is code.
    const lead = run.match(/^[.,;:!?]+(?=\s)/);
    if (lead) {
      start += lead[0].length;
      run = run.slice(lead[0].length);
    }
    const body = run.replace(TRAIL, '');
    if (!body || !STRONG_LTR.test(body)) continue;
    push(s.slice(at, start), false);
    // A bracket the run does not close encloses Hebrew words too ("ב-Python) ו-"), so it belongs to
    // the sentence: drawn inside the isolate it would face the wrong way.
    let from = 0;
    for (const cut of unbalanced(body)) {
      pushRun(body.slice(from, cut));
      push(body[cut], false);
      from = cut + 1;
    }
    pushRun(body.slice(from));
    at = start + body.length;
  }
  push(s.slice(at), false);
  return out;
}

/**
 * The non-Hebrew runs of `s` as [index, text], cut at a ", " or ": " outside brackets: there it
 * separates clauses of the Hebrew sentence ("ב-Java, -16 >> 2 הוא", "fake: repository בזיכרון"),
 * while inside brackets it is part of the code ("[10, 20, 30]", "{a: 1}"). "; " is not a cut:
 * it ends a statement inside quoted code ('String a = "x"; String b = a;').
 * @param {string} s
 * @returns {[number, string][]}
 */
function runs(s) {
  const out = [];
  for (const m of s.matchAll(RUN)) {
    let depth = 0;
    let from = 0;
    const r = m[0];
    for (let i = 0; i < r.length; i++) {
      const c = r[i];
      if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) depth = Math.max(0, depth - 1);
      else if (depth === 0 && (c === ',' || c === ':') && /\s/.test(r[i + 1] ?? '')) {
        out.push([m.index + from, r.slice(from, i + 1)]);
        from = i + 1;
        while (from < r.length && /\s/.test(r[from])) from++;
        i = from - 1;
      }
    }
    if (from < r.length) out.push([m.index + from, r.slice(from)]);
  }
  return out;
}

const OPEN = '([{';
const CLOSE = ')]}';

/**
 * Positions of the brackets in `run` that it does not close itself: a closer with no opener before
 * it, an opener with no closer after it.
 * @param {string} run
 * @returns {number[]} ascending
 */
function unbalanced(run) {
  const open = [];
  const lone = [];
  for (let i = 0; i < run.length; i++) {
    if (OPEN.includes(run[i])) open.push(i);
    else if (CLOSE.includes(run[i])) {
      const top = open.length ? open[open.length - 1] : -1;
      if (top >= 0 && OPEN.indexOf(run[top]) === CLOSE.indexOf(run[i])) open.pop();
      else lone.push(i);
    }
  }
  // An odd quote mark opens or closes a Hebrew quotation ('"dp[i] הוא', 'ב-array"'): the one at
  // the run's start if there is one there, else the last.
  const quotes = [...run].flatMap((ch, i) => (ch === '"' ? [i] : []));
  if (quotes.length % 2 === 1) lone.push(quotes[0] === 0 ? 0 : quotes[quotes.length - 1]);
  return [...lone, ...open].sort((a, b) => a - b);
}
