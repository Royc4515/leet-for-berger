public class Solution {
    // O(n) time - merges only raise values, so a triplet above the target anywhere is useless,
    // and merging every other one is the best any sequence of merges can do.
    public bool MergeTriplets(int[][] triplets, int[] target) {
        int x = target[0], y = target[1], z = target[2];
        int d = 0, e = 0, f = 0;
        foreach (int[] t in triplets) {
            int a = t[0], b = t[1], c = t[2];
            // Skip a triplet that overshoots: it would carry the overshoot into every merge.
            if (a <= x && b <= y && c <= z) {
                d = Math.Max(d, a);
                e = Math.Max(e, b);
                f = Math.Max(f, c);
            }
        }
        return d == x && e == y && f == z;
    }
}
