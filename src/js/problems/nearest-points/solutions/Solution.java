import java.util.*;

class Solution {
    // O(n log k) time - a max-heap holds the k best points so far; its root is the one to beat.
    public int[][] kClosest(int[][] points, int k) {
        // Squared distance, then x, then y: a strict order, so ties at the cut-off follow the rule.
        // Integer.compare rather than subtraction, the habit that avoids overflow bugs.
        Comparator<int[]> byRule = (a, b) -> {
            int c = Integer.compare(a[0] * a[0] + a[1] * a[1], b[0] * b[0] + b[1] * b[1]);
            if (c != 0) return c;
            if (a[0] != b[0]) return Integer.compare(a[0], b[0]);
            return Integer.compare(a[1], b[1]);
        };
        PriorityQueue<int[]> heap = new PriorityQueue<>(k, byRule.reversed());
        for (int[] p : points) {
            if (heap.size() < k) {
                heap.add(p);
            } else if (byRule.compare(p, heap.peek()) < 0) {
                // Only a point that ranks ahead of the worst kept one can enter the answer.
                heap.poll();
                heap.add(p);
            }
        }
        // The heap is in heap order, not answer order: one final sort of k points.
        int[][] out = heap.toArray(new int[0][]);
        Arrays.sort(out, byRule);
        return out;
    }
}
