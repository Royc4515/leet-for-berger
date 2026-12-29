// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0039.Combination%20Sum/Solution.cpp
class Solution {
public:
    // Depth-first search over sorted values. Recursing with the same index lets a value repeat,
    // and never stepping back to a smaller value builds each multiset exactly once, in order.
    vector<vector<int>> combinationSum(vector<int>& candidates, int target) {
        vector<int> a = candidates;
        sort(a.begin(), a.end());
        vector<vector<int>> ans;
        vector<int> t;
        function<void(int, int)> dfs = [&](int start, int left) -> void {
            if (left == 0) {
                ans.push_back(t);
                return;
            }
            // Sorted, so once one value overshoots, every later one does too.
            for (int i = start; i < (int)a.size() && a[i] <= left; i++) {
                t.push_back(a[i]);
                dfs(i, left - a[i]);
                t.pop_back();
            }
        };
        dfs(0, target);
        return ans;
    }
};
