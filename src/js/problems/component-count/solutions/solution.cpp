class Solution {
public:
    // O(n + E) in practice - union-find. Iterative find: a recursive DFS over a 10^5-node path
    // could overflow the stack.
    int countComponents(int n, vector<vector<int>>& edges) {
        vector<int> parent(n), size(n, 1);
        iota(parent.begin(), parent.end(), 0);
        auto find = [&](int x) {
            while (parent[x] != x) {
                // Path halving: point x at its grandparent so later finds take fewer steps.
                parent[x] = parent[parent[x]];
                x = parent[x];
            }
            return x;
        };
        int count = n;
        for (auto& e : edges) {
            int ra = find(e[0]), rb = find(e[1]);
            // Same component already: a cycle edge or a duplicate, so no merge.
            if (ra == rb) continue;
            // Union by size keeps every tree's height logarithmic.
            if (size[ra] < size[rb]) swap(ra, rb);
            parent[rb] = ra;
            size[ra] += size[rb];
            --count;
        }
        return count;
    }
};
