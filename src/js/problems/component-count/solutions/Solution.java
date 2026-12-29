class Solution {
    private int[] parent;
    private int[] size;

    // O(n + E) in practice - union-find. Iterative find: a recursive DFS over a 10^5-node path
    // could overflow the thread stack.
    public int countComponents(int n, int[][] edges) {
        parent = new int[n];
        size = new int[n];
        for (int i = 0; i < n; ++i) {
            parent[i] = i;
            size[i] = 1;
        }
        int count = n;
        for (int[] e : edges) {
            int ra = find(e[0]), rb = find(e[1]);
            // Same component already: a cycle edge or a duplicate, so no merge.
            if (ra == rb) continue;
            // Union by size keeps every tree's height logarithmic.
            if (size[ra] < size[rb]) {
                int t = ra;
                ra = rb;
                rb = t;
            }
            parent[rb] = ra;
            size[ra] += size[rb];
            --count;
        }
        return count;
    }

    private int find(int x) {
        while (parent[x] != x) {
            // Path halving: point x at its grandparent so later finds take fewer steps.
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }
}
