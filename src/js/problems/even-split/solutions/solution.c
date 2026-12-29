// O(n * sum) time, O(sum) space. Each group must hold half the total, so an odd total fails and
// the question becomes subset sum with target half.
bool canPartition(int* nums, int numsSize) {
    int total = 0;
    for (int i = 0; i < numsSize; i++) total += nums[i];
    if (total % 2 != 0) return false;
    int half = total / 2;
    // reach[s] is true when some subset of the numbers seen so far sums to s.
    bool* reach = calloc(half + 1, sizeof(bool));
    reach[0] = true;
    for (int i = 0; i < numsSize; i++) {
        int x = nums[i];
        // Downward, so reach[s - x] still means "without x" and x is used at most once.
        for (int s = half; s >= x; s--) {
            if (reach[s - x]) reach[s] = true;
        }
    }
    bool answer = reach[half];
    free(reach);
    return answer;
}
