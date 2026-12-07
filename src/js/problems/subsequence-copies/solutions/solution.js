// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0115.Distinct%20Subsequences/Solution.ts
/**
 * O(m * n) time, O(n) space. ways[j] counts the picks of t's first j letters from the letters of s
 * seen so far; each letter of s is either skipped or used as the last letter of a pick.
 * @param {string} s
 * @param {string} t
 * @return {number}
 */
function numDistinct(s, t) {
  const MOD = 1000000007;
  const n = t.length;
  if (n > s.length) return 0;
  const ways = new Array(n + 1).fill(0);
  ways[0] = 1; // the empty prefix of t is picked one way: take nothing
  for (const c of s) {
    // Right to left, so ways[j - 1] still holds the count from before this letter of s:
    // sweeping left to right would let one letter be used twice.
    for (let j = n; j >= 1; j--) {
      // Reduce every step: unreduced counts lose precision past 2^53.
      if (t[j - 1] === c) ways[j] = (ways[j] + ways[j - 1]) % MOD;
    }
  }
  return ways[n];
}
