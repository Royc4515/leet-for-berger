// O(n + E alpha(n)) time - a tree on n nodes has exactly n - 1 edges; with that count, it is
// a tree exactly when no edge closes a cycle, which union-find detects.
static int findRoot(int* p, int x) {
    // Iterative with path halving: a recursive find can go 10^5 deep before compressing.
    while (p[x] != x) {
        p[x] = p[p[x]];
        x = p[x];
    }
    return x;
}

bool validTree(int n, int** edges, int edgesSize, int* edgesColSize) {
    if (edgesSize != n - 1) return false;
    int* p = malloc(sizeof(int) * n);
    int* size = malloc(sizeof(int) * n);
    for (int i = 0; i < n; i++) {
        p[i] = i;
        size[i] = 1;
    }
    bool ok = true;
    for (int i = 0; i < edgesSize; i++) {
        int pa = findRoot(p, edges[i][0]), pb = findRoot(p, edges[i][1]);
        if (pa == pb) {
            ok = false;
            break;
        }
        // Union by size keeps every tree shallow.
        if (size[pa] < size[pb]) {
            int t = pa;
            pa = pb;
            pb = t;
        }
        p[pb] = pa;
        size[pa] += size[pb];
    }
    free(p);
    free(size);
    // n - 1 merges from n pieces leave exactly one: connected.
    return ok;
}
