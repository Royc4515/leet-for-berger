// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0000-0099/0039.Combination%20Sum/Solution.java
import java.util.*;

class Solution {
    private List<List<Integer>> ans;
    private List<Integer> t;
    private int[] a;

    // Depth-first search over sorted values. Recursing with the same index lets a value repeat,
    // and never stepping back to a smaller value builds each multiset exactly once, in order.
    public List<List<Integer>> combinationSum(int[] candidates, int target) {
        // Fresh state per call: the same object may be asked more than once.
        ans = new ArrayList<>();
        t = new ArrayList<>();
        a = candidates.clone();
        Arrays.sort(a);
        dfs(0, target);
        return ans;
    }

    private void dfs(int start, int left) {
        if (left == 0) {
            ans.add(new ArrayList<>(t));
            return;
        }
        // Sorted, so once one value overshoots, every later one does too.
        for (int i = start; i < a.length && a[i] <= left; i++) {
            t.add(a[i]);
            dfs(i, left - a[i]);
            t.remove(t.size() - 1);
        }
    }
}
