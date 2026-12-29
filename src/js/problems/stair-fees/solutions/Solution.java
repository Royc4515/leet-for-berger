// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0700-0799/0746.Min%20Cost%20Climbing%20Stairs/Solution.java
class Solution {
    // O(n) time, O(1) space - best(i) = min(best(i - 1) + cost[i - 1], best(i - 2) + cost[i - 2]).
    public int minCostClimbingStairs(int[] cost) {
        // Iterative rather than memoized recursion: 10^5 frames is too deep for a default stack.
        int prev = 0, cur = 0; // best(0) and best(1): starting on stair 0 or 1 is free
        for (int i = 2; i <= cost.length; i++) {
            // Totals stay under 10^5 * 999, about 10^8, inside an int.
            int next = Math.min(cur + cost[i - 1], prev + cost[i - 2]);
            prev = cur;
            cur = next;
        }
        return cur; // best(n), the position past the last stair
    }
}
