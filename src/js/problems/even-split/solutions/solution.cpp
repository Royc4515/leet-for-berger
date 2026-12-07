// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0400-0499/0416.Partition%20Equal%20Subset%20Sum/Solution.cpp
class Solution {
public:
    // O(n * sum) time, O(sum) space. Each group must hold half the total, so an odd total fails
    // and the question becomes subset sum with target half.
    bool canPartition(vector<int>& nums) {
        int total = accumulate(nums.begin(), nums.end(), 0);
        if (total % 2 != 0) return false;
        int half = total / 2;
        // reach[s] is true when some subset of the numbers seen so far sums to s.
        vector<char> reach(half + 1, 0);
        reach[0] = 1;
        for (int x : nums) {
            // Downward, so reach[s - x] still means "without x" and x is used at most once.
            for (int s = half; s >= x; s--) {
                if (reach[s - x]) reach[s] = 1;
            }
        }
        return reach[half];
    }
};
