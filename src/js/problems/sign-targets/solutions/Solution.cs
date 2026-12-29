public class Solution {
    // The minus numbers sum to neg = (total - target) / 2, so count subsets with that sum.
    // O(n * sum) time, O(sum) space.
    public int FindTargetSumWays(int[] nums, int target) {
        const int Mod = 1_000_000_007;
        int total = 0;
        foreach (int x in nums) total += x;
        // Too far away, or an odd gap: no sign choice can land on target.
        if (System.Math.Abs(target) > total || (total - target) % 2 != 0) return 0;
        int neg = (total - target) / 2;
        var ways = new int[neg + 1];
        ways[0] = 1;
        foreach (int x in nums) {
            // Downward so each number is used at most once; a zero doubles every entry.
            for (int s = neg; s >= x; s--) {
                // Both terms are below Mod, so the sum stays below 2^31 before reducing.
                ways[s] += ways[s - x];
                if (ways[s] >= Mod) ways[s] -= Mod;
            }
        }
        return ways[neg];
    }
}
