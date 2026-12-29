// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0039.Combination%20Sum/Solution.ts
/**
 * Depth-first search over sorted values. Recursing with the same index lets a value repeat, and
 * never stepping back to a smaller value builds each multiset exactly once, in order.
 * @param {number[]} candidates
 * @param {number} target
 * @return {number[][]}
 */
function combinationSum(candidates, target) {
  // The default sort compares as strings, so a numeric comparator is required.
  const a = [...candidates].sort((x, y) => x - y);
  const ans = [];
  const t = [];
  const dfs = (start, left) => {
    if (left === 0) {
      ans.push(t.slice());
      return;
    }
    // Sorted, so once one value overshoots, every later one does too.
    for (let i = start; i < a.length && a[i] <= left; i++) {
      t.push(a[i]);
      dfs(i, left - a[i]);
      t.pop();
    }
  };
  dfs(0, target);
  return ans;
}
