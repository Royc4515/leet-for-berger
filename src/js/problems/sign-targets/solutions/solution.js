// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0494.Target%20Sum/Solution.ts
/**
 * The minus numbers sum to neg = (total - target) / 2, so count subsets with that sum.
 * O(n * sum) time, O(sum) space.
 * @param {number[]} nums
 * @param {number} target
 * @return {number}
 */
function findTargetSumWays(nums, target) {
  const MOD = 1000000007;
  const total = nums.reduce((a, b) => a + b, 0);
  // Too far away, or an odd gap: no sign choice can land on target.
  if (Math.abs(target) > total || (total - target) % 2 !== 0) return 0;
  const neg = (total - target) / 2;
  const ways = new Array(neg + 1).fill(0);
  ways[0] = 1;
  for (const x of nums) {
    // Downward so each number is used at most once; a zero doubles every entry (two signs).
    for (let s = neg; s >= x; s--) ways[s] = (ways[s] + ways[s - x]) % MOD;
  }
  return ways[neg];
}
