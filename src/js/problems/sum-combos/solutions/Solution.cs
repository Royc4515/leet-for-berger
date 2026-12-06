// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0039.Combination%20Sum/Solution.cs
public class Solution {
    private List<IList<int>> ans;
    private List<int> t;
    private int[] a;

    // Depth-first search over sorted values. Recursing with the same index lets a value repeat,
    // and never stepping back to a smaller value builds each multiset exactly once, in order.
    public IList<IList<int>> CombinationSum(int[] candidates, int target) {
        // Fresh state per call: the same object may be asked more than once.
        ans = new List<IList<int>>();
        t = new List<int>();
        a = (int[])candidates.Clone();
        Array.Sort(a);
        Dfs(0, target);
        return ans;
    }

    private void Dfs(int start, int left) {
        if (left == 0) {
            ans.Add(new List<int>(t));
            return;
        }
        // Sorted, so once one value overshoots, every later one does too.
        for (int i = start; i < a.Length && a[i] <= left; i++) {
            t.Add(a[i]);
            Dfs(i, left - a[i]);
            t.RemoveAt(t.Count - 1);
        }
    }
}
