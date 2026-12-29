// The minus numbers sum to neg = (total - target) / 2, so count subsets with that sum.
// O(n * sum) time, O(sum) space.
int findTargetSumWays(int* nums, int numsSize, int target) {
    const int MOD = 1000000007;
    int total = 0;
    for (int i = 0; i < numsSize; i++) total += nums[i];
    // Too far away, or an odd gap: no sign choice can land on target.
    if (abs(target) > total || (total - target) % 2 != 0) return 0;
    int neg = (total - target) / 2;
    int* ways = calloc(neg + 1, sizeof(int));
    ways[0] = 1;
    for (int i = 0; i < numsSize; i++) {
        // Downward so each number is used at most once; a zero doubles every entry.
        for (int s = neg; s >= nums[i]; s--) {
            // Both terms are below MOD, so the sum stays below 2^31 before reducing.
            ways[s] += ways[s - nums[i]];
            if (ways[s] >= MOD) ways[s] -= MOD;
        }
    }
    int answer = ways[neg];
    free(ways);
    return answer;
}
