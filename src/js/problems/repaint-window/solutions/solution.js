// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0424.Longest%20Repeating%20Character%20Replacement/Solution.ts
/**
 * O(n) time - the window never shrinks, so its final length is the longest valid one seen.
 * @param {string} s
 * @param {number} k
 * @return {number}
 */
function characterReplacement(s, k) {
  const cnt = new Int32Array(26);
  const n = s.length;
  let l = 0;
  let mx = 0;
  for (let r = 0; r < n; r++) {
    mx = Math.max(mx, ++cnt[s.charCodeAt(r) - 65]);
    // Too many repaints: slide instead of shrinking. A stale mx is safe because the
    // window only grows again once some letter count beats it.
    if (r - l + 1 - mx > k) cnt[s.charCodeAt(l++) - 65]--;
  }
  return n - l;
}
