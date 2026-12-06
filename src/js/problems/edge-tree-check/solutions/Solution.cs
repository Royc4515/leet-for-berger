public class Solution {
    private int[] p;
    private int[] size;

    // O(n + E alpha(n)) time - a tree on n nodes has exactly n - 1 edges; with that count, it is
    // a tree exactly when no edge closes a cycle, which union-find detects.
    public bool ValidTree(int n, int[][] edges) {
        if (edges.Length != n - 1) {
            return false;
        }
        p = new int[n];
        size = new int[n];
        for (int i = 0; i < n; ++i) {
            p[i] = i;
            size[i] = 1;
        }
        foreach (var e in edges) {
            int pa = Find(e[0]), pb = Find(e[1]);
            if (pa == pb) {
                return false;
            }
            // Union by size keeps every tree shallow.
            if (size[pa] < size[pb]) {
                (pa, pb) = (pb, pa);
            }
            p[pb] = pa;
            size[pa] += size[pb];
        }
        // n - 1 merges from n pieces leave exactly one: connected.
        return true;
    }

    // Iterative with path halving: a recursive find can go 10^5 deep before compressing.
    private int Find(int x) {
        while (p[x] != x) {
            p[x] = p[p[x]];
            x = p[x];
        }
        return x;
    }
}
