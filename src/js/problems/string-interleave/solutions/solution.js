/**
 * O(m * n) time, O(n) space. dp[j] says whether the first i letters of s1 and the first j of s2
 * weave into the first i + j letters of s3; row i only reads row i - 1, so one row is enough.
 * @param {string} s1
 * @param {string} s2
 * @param {string} s3
 * @return {boolean}
 */
function isInterleave(s1, s2, s3) {
  const m = s1.length;
  const n = s2.length;
  if (m + n !== s3.length) return false;
  const dp = new Array(n + 1).fill(false);
  dp[0] = true;
  for (let j = 1; j <= n; j++) dp[j] = dp[j - 1] && s2[j - 1] === s3[j - 1];
  for (let i = 1; i <= m; i++) {
    dp[0] = dp[0] && s1[i - 1] === s3[i - 1];
    for (let j = 1; j <= n; j++) {
      const c = s3[i + j - 1];
      // Before the update dp[j] still holds row i - 1 (last letter from s1); dp[j - 1] is
      // already row i (last letter from s2).
      dp[j] = (dp[j] && s1[i - 1] === c) || (dp[j - 1] && s2[j - 1] === c);
    }
  }
  return dp[n];
}
