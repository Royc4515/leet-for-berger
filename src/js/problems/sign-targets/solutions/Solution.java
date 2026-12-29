// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0494.Target%20Sum/Solution.java
class Solution {
    // The minus numbers sum to neg = (total - target) / 2, so count subsets with that sum.
    // O(n * sum) time, O(sum) space.
    public int findTargetSumWays(int[] nums, int target) {
        final int MOD = 1_000_000_007;
        int total = 0;
        for (int x : nums) total += x;
        // Too far away, or an odd gap: no sign choice can land on target.
        if (Math.abs(target) > total || (total - target) % 2 != 0) return 0;
        int neg = (total - target) / 2;
        int[] ways = new int[neg + 1];
        ways[0] = 1;
        for (int x : nums) {
            // Downward so each number is used at most once; a zero doubles every entry.
            for (int s = neg; s >= x; s--) {
                // Both terms are below MOD, so the sum stays below 2^31 before reducing.
                ways[s] += ways[s - x];
                if (ways[s] >= MOD) ways[s] -= MOD;
            }
        }
        return ways[neg];
    }
}
