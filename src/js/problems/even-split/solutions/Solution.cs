public class Solution {
    // O(n * sum) time, O(sum) space. Each group must hold half the total, so an odd total fails
    // and the question becomes subset sum with target half.
    public bool CanPartition(int[] nums) {
        int total = 0;
        foreach (int x in nums) total += x;
        if (total % 2 != 0) return false;
        int half = total / 2;
        // reach[s] is true when some subset of the numbers seen so far sums to s.
        var reach = new bool[half + 1];
        reach[0] = true;
        foreach (int x in nums) {
            // Downward, so reach[s - x] still means "without x" and x is used at most once.
            for (int s = half; s >= x; s--) {
                if (reach[s - x]) reach[s] = true;
            }
        }
        return reach[half];
    }
}
