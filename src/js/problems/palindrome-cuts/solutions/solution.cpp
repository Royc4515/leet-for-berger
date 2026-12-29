// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0131.Palindrome%20Partitioning/Solution.cpp
class Solution {
public:
    // O(2^n * n) time - a palindrome table answers each "is s[i..j] a palindrome" in O(1), then a
    // search tries the shortest next piece first, which emits the answers in the required order.
    vector<vector<string>> partition(string s) {
        int n = s.size();
        vector<vector<bool>> f(n, vector<bool>(n, true));
        // Filled from the right so f[i + 1][j - 1] is ready before f[i][j] reads it.
        for (int i = n - 1; i >= 0; --i) {
            for (int j = i + 1; j < n; ++j) {
                f[i][j] = s[i] == s[j] && f[i + 1][j - 1];
            }
        }
        vector<vector<string>> ans;
        vector<string> t;
        // std::function rather than a deducing-this lambda: the verifier compiles C++17.
        function<void(int)> dfs = [&](int i) -> void {
            if (i == n) {
                ans.push_back(t);
                return;
            }
            for (int j = i; j < n; ++j) {
                if (f[i][j]) {
                    t.push_back(s.substr(i, j - i + 1));
                    dfs(j + 1);
                    t.pop_back();
                }
            }
        };
        dfs(0);
        return ans;
    }
};
