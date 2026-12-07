public class Solution {
    // O(n log k) time - a max-heap holds the k best points so far; its root is the one to beat.
    public int[][] KClosest(int[][] points, int k) {
        // Squared distance, then x, then y: a strict order, so ties at the cut-off follow the rule.
        // CompareTo rather than subtraction, the habit that avoids overflow bugs.
        Comparison<int[]> byRule = (a, b) => {
            int c = (a[0] * a[0] + a[1] * a[1]).CompareTo(b[0] * b[0] + b[1] * b[1]);
            if (c != 0) return c;
            if (a[0] != b[0]) return a[0].CompareTo(b[0]);
            return a[1].CompareTo(b[1]);
        };
        // PriorityQueue is a min-heap: the reversed comparer puts the worst kept point at the root.
        var heap = new PriorityQueue<int[], int[]>(Comparer<int[]>.Create((a, b) => byRule(b, a)));
        foreach (int[] p in points) {
            if (heap.Count < k) {
                heap.Enqueue(p, p);
            } else if (byRule(p, heap.Peek()) < 0) {
                // Only a point that ranks ahead of the worst kept one can enter the answer.
                heap.Dequeue();
                heap.Enqueue(p, p);
            }
        }
        // The heap is in heap order, not answer order: one final sort of k points.
        var output = new int[heap.Count][];
        for (int i = 0; i < output.Length; i++) output[i] = heap.Dequeue();
        Array.Sort(output, byRule);
        return output;
    }
}
