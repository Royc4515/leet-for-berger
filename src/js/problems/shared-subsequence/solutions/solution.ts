// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1100-1199/1143.Longest%20Common%20Subsequence/Solution.ts
// O(m * n) time, O(min(m, n)) space: one DP row over the shorter string per letter of the longer.
function longestCommonSubsequence(text1: string, text2: string): number {
  if (text2.length > text1.length) [text1, text2] = [text2, text1];
  const n = text2.length;
  let prev: number[] = new Array(n + 1).fill(0);
  let cur: number[] = new Array(n + 1).fill(0);
  for (let i = 1; i <= text1.length; i++) {
    for (let j = 1; j <= n; j++) {
      // A matching last pair extends the diagonal; otherwise drop one last letter.
      cur[j] = text1[i - 1] === text2[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}
