public class Solution {
    // O((n + q) log(n + q)) time - answer the queries from smallest to largest, keeping every
    // interval that has started in a min-heap keyed by size.
    public int[] MinInterval(int[][] intervals, int[] queries) {
        int n = intervals.Length, m = queries.Length;
        // Sort a copy: the caller's array is not ours to reorder.
        int[][] byLeft = (int[][])intervals.Clone();
        Array.Sort(byLeft, (a, b) => a[0].CompareTo(b[0]));
        int[] order = new int[m];
        for (int j = 0; j < m; j++) order[j] = j;
        Array.Sort(order, (a, b) => queries[a].CompareTo(queries[b]));
        int[] answer = new int[m];
        Array.Fill(answer, -1);
        // Element is the right end, priority is the size.
        var heap = new PriorityQueue<int, int>();
        int i = 0;
        foreach (int j in order) {
            int x = queries[j];
            while (i < n && byLeft[i][0] <= x) {
                // Both ends are inclusive, hence the + 1.
                heap.Enqueue(byLeft[i][1], byLeft[i][1] - byLeft[i][0] + 1);
                i++;
            }
            // An interval that ended before x also ended before every later (larger) query.
            while (heap.TryPeek(out int right, out int size)) {
                if (right >= x) {
                    answer[j] = size;
                    break;
                }
                heap.Dequeue();
            }
        }
        return answer;
    }
}
