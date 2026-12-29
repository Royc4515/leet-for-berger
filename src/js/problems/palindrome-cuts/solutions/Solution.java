// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0131.Palindrome%20Partitioning/Solution.java
import java.util.*;

class Solution {
    private int n;
    private String s;
    private boolean[][] f;
    private List<String> t;
    private List<List<String>> ans;

    // O(2^n * n) time - a palindrome table answers each "is s[i..j] a palindrome" in O(1), then a
    // search tries the shortest next piece first, which emits the answers in the required order.
    public List<List<String>> partition(String s) {
        // Fresh state per call: the same object may be asked more than once.
        n = s.length();
        this.s = s;
        t = new ArrayList<>();
        ans = new ArrayList<>();
        f = new boolean[n][n];
        for (int i = 0; i < n; ++i) {
            Arrays.fill(f[i], true);
        }
        // Filled from the right so f[i + 1][j - 1] is ready before f[i][j] reads it.
        for (int i = n - 1; i >= 0; --i) {
            for (int j = i + 1; j < n; ++j) {
                f[i][j] = s.charAt(i) == s.charAt(j) && f[i + 1][j - 1];
            }
        }
        dfs(0);
        return ans;
    }

    private void dfs(int i) {
        if (i == n) {
            ans.add(new ArrayList<>(t));
            return;
        }
        for (int j = i; j < n; ++j) {
            if (f[i][j]) {
                t.add(s.substring(i, j + 1));
                dfs(j + 1);
                t.remove(t.size() - 1);
            }
        }
    }
}
