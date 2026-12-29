// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0100-0199/0131.Palindrome%20Partitioning/Solution.cs
public class Solution {
    private int n;
    private string s;
    private bool[,] f;
    private IList<IList<string>> ans;
    private IList<string> t;

    // O(2^n * n) time - a palindrome table answers each "is s[i..j] a palindrome" in O(1), then a
    // search tries the shortest next piece first, which emits the answers in the required order.
    public IList<IList<string>> Partition(string s) {
        // Fresh state per call: the same object may be asked more than once.
        n = s.Length;
        this.s = s;
        ans = new List<IList<string>>();
        t = new List<string>();
        f = new bool[n, n];
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < n; ++j) {
                f[i, j] = true;
            }
        }
        // Filled from the right so f[i + 1, j - 1] is ready before f[i, j] reads it.
        for (int i = n - 1; i >= 0; --i) {
            for (int j = i + 1; j < n; ++j) {
                f[i, j] = s[i] == s[j] && f[i + 1, j - 1];
            }
        }
        Dfs(0);
        return ans;
    }

    private void Dfs(int i) {
        if (i == n) {
            ans.Add(new List<string>(t));
            return;
        }
        for (int j = i; j < n; ++j) {
            if (f[i, j]) {
                t.Add(s.Substring(i, j + 1 - i));
                Dfs(j + 1);
                t.RemoveAt(t.Count - 1);
            }
        }
    }
}
