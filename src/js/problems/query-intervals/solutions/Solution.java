// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1800-1899/1851.Minimum%20Interval%20to%20Include%20Each%20Query/Solution.java
import java.util.*;

class Solution {
    // O((n + q) log(n + q)) time - answer the queries from smallest to largest, keeping every
    // interval that has started in a min-heap keyed by size.
    public int[] minInterval(int[][] intervals, int[] queries) {
        int n = intervals.length, m = queries.length;
        // Sort a copy: the caller's array is not ours to reorder.
        int[][] byLeft = intervals.clone();
        // Integer.compare, not a[0] - b[0]: the habit that avoids overflow bugs.
        Arrays.sort(byLeft, (a, b) -> Integer.compare(a[0], b[0]));
        Integer[] order = new Integer[m];
        for (int j = 0; j < m; j++) order[j] = j;
        Arrays.sort(order, (a, b) -> Integer.compare(queries[a], queries[b]));
        int[] answer = new int[m];
        Arrays.fill(answer, -1);
        // Entries are {size, right}.
        PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
        int i = 0;
        for (int j : order) {
            int x = queries[j];
            while (i < n && byLeft[i][0] <= x) {
                // Both ends are inclusive, hence the + 1.
                heap.offer(new int[] {byLeft[i][1] - byLeft[i][0] + 1, byLeft[i][1]});
                i++;
            }
            // An interval that ended before x also ended before every later (larger) query.
            while (!heap.isEmpty() && heap.peek()[1] < x) heap.poll();
            if (!heap.isEmpty()) answer[j] = heap.peek()[0];
        }
        return answer;
    }
}
