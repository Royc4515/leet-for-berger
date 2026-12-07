// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1800-1899/1899.Merge%20Triplets%20to%20Form%20Target%20Triplet/Solution.cpp
class Solution {
public:
    // O(n) time - merges only raise values, so a triplet above the target anywhere is useless,
    // and merging every other one is the best any sequence of merges can do.
    bool mergeTriplets(vector<vector<int>>& triplets, vector<int>& target) {
        int x = target[0], y = target[1], z = target[2];
        int d = 0, e = 0, f = 0;
        for (const auto& t : triplets) {
            int a = t[0], b = t[1], c = t[2];
            // Skip a triplet that overshoots: it would carry the overshoot into every merge.
            if (a <= x && b <= y && c <= z) {
                d = max(d, a);
                e = max(e, b);
                f = max(f, c);
            }
        }
        return d == x && e == y && f == z;
    }
};
