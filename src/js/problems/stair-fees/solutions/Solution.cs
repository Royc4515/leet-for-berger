public class Solution {
    // O(n) time, O(1) space - best(i) = min(best(i - 1) + cost[i - 1], best(i - 2) + cost[i - 2]).
    public int MinCostClimbingStairs(int[] cost) {
        // Iterative rather than memoized recursion: 10^5 frames is too deep for a default stack.
        int prev = 0, cur = 0; // best(0) and best(1): starting on stair 0 or 1 is free
        for (int i = 2; i <= cost.Length; i++) {
            // Totals stay under 10^5 * 999, about 10^8, inside an int.
            (prev, cur) = (cur, Math.Min(cur + cost[i - 1], prev + cost[i - 2]));
        }
        return cur; // best(n), the position past the last stair
    }
}
