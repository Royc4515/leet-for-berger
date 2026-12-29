/**
 * O(m * n) time, O(n) space: one DP row over pattern prefixes per letter of s.
 * @param {string} s
 * @param {string} p
 * @return {boolean}
 */
function isMatch(s, p) {
  const n = p.length;
  // prev[j]: the letters of s read so far match the first j pattern characters.
  let prev = new Array(n + 1).fill(false);
  prev[0] = true;
  // Before any letter, only "x*" pairs that take nothing can match.
  for (let j = 2; j <= n; j++) prev[j] = p[j - 1] === '*' && prev[j - 2];
  for (let i = 1; i <= s.length; i++) {
    const c = s[i - 1];
    const cur = new Array(n + 1).fill(false);
    for (let j = 1; j <= n; j++) {
      if (p[j - 1] === '*') {
        // Drop the pair, or let it take c and stay available for the letters before c.
        const e = p[j - 2];
        cur[j] = cur[j - 2] || ((e === '.' || e === c) && prev[j]);
      } else {
        cur[j] = (p[j - 1] === '.' || p[j - 1] === c) && prev[j - 1];
      }
    }
    prev = cur;
  }
  return prev[n];
}
