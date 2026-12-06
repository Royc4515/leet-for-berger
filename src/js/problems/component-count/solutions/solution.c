// Path halving: point x at its grandparent on the way up so later finds take fewer steps.
static int findRoot(int* parent, int x) {
    while (parent[x] != x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
    }
    return x;
}

// O(n + E) in practice - union-find. Iterative find: a recursive DFS over a 10^5-node path
// could overflow the stack.
int countComponents(int n, int** edges, int edgesSize, int* edgesColSize) {
    int* parent = malloc(sizeof(int) * n);
    int* size = malloc(sizeof(int) * n);
    for (int i = 0; i < n; i++) {
        parent[i] = i;
        size[i] = 1;
    }
    int count = n;
    for (int k = 0; k < edgesSize; k++) {
        int ra = findRoot(parent, edges[k][0]);
        int rb = findRoot(parent, edges[k][1]);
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
        count--;
    }
    free(parent);
    free(size);
    return count;
}
