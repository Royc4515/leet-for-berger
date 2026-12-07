// O(n) time, O(1) space - best(i) = min(best(i - 1) + cost[i - 1], best(i - 2) + cost[i - 2]).
int minCostClimbingStairs(int* cost, int costSize) {
    int prev = 0, cur = 0; // best(0) and best(1): starting on stair 0 or 1 is free
    for (int i = 2; i <= costSize; i++) {
        // Totals stay under 10^5 * 999, about 10^8, inside an int.
        int oneStep = cur + cost[i - 1];
        int twoSteps = prev + cost[i - 2];
        prev = cur;
        cur = oneStep < twoSteps ? oneStep : twoSteps;
    }
    return cur; // best(n), the position past the last stair
}
