// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0131.Palindrome%20Partitioning/Solution.ts
// O(2^n * n) time - a palindrome table answers each "is s[i..j] a palindrome" in O(1), then a
// search tries the shortest next piece first, which emits the answers in the required order.
function partition(s: string): string[][] {
  const n = s.length;
  const f: boolean[][] = Array.from({ length: n }, () => Array(n).fill(true));
  // Filled from the right so f[i + 1][j - 1] is ready before f[i][j] reads it.
  for (let i = n - 1; i >= 0; --i) {
    for (let j = i + 1; j < n; ++j) {
      f[i][j] = s[i] === s[j] && f[i + 1][j - 1];
    }
  }
  const ans: string[][] = [];
  const t: string[] = [];
  const dfs = (i: number) => {
    if (i === n) {
      // A copy: t keeps changing as the search backtracks.
      ans.push(t.slice());
      return;
    }
    for (let j = i; j < n; ++j) {
      if (f[i][j]) {
        t.push(s.slice(i, j + 1));
        dfs(j + 1);
        t.pop();
      }
    }
  };
  dfs(0);
  return ans;
}
