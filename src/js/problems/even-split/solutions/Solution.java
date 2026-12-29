// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0416.Partition%20Equal%20Subset%20Sum/Solution.java
class Solution {
    // O(n * sum) time, O(sum) space. Each group must hold half the total, so an odd total fails
    // and the question becomes subset sum with target half.
    public boolean canPartition(int[] nums) {
        int total = 0;
        for (int x : nums) total += x;
        if (total % 2 != 0) return false;
        int half = total / 2;
        // reach[s] is true when some subset of the numbers seen so far sums to s.
        boolean[] reach = new boolean[half + 1];
        reach[0] = true;
        for (int x : nums) {
            // Downward, so reach[s - x] still means "without x" and x is used at most once.
            for (int s = half; s >= x; s--) {
                if (reach[s - x]) reach[s] = true;
            }
        }
        return reach[half];
    }
}
